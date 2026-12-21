/**
 * EssenceBoard — Essenzbrett nach den Regeln von „Don't Play Me“ (BOARD_SPEC §2).
 *
 * - Felder nacheinander markieren; jedes neue Feld grenzt orthogonal an ein markiertes.
 * - Ketten von chainLength() bis chainLengthMax() Feldern: gültig, wenn alle Nicht-Joker-Farben verschieden sind.
 *   Bei chainLengthMax() Feldern wird automatisch ausgewertet; dazwischen per confirmChain() (oder weiter markieren).
 *   Eine ungültige Markierung ab chainLength() Feldern wird sofort ausgewertet (kann nicht mehr gültig werden).
 *   Ohne Forschung ist chainLengthMax() = chainLength() → Verhalten wie bisher (Auswertung bei genau k Feldern).
 * - Gültig → Ertrag (· chainYieldFactor(Länge)) in den Vorrat, Felder neu würfeln. Ungültig → Markierung verwerfen.
 * - Reine Joker-Kette löst benachbarte Schwarz-Felder auf.
 * - Neu mischen kostet Taint (Formel essenceResetTaint) — außer das kostenlose Neu-Mischen ist bereit
 *   (freeReshuffleEnabled(), Abklingzeit freeReshuffleCooldown(), Zeit läuft über tick(dt) und wird gespeichert).
 * Brettgröße folgt param('essence.size') zur Laufzeit (erweitern/kürzen bei nächstem Zugriff).
 */
import { VOID_ID, isJoker, spawnableEssences } from './Essences.js';
import {
    aetherCleansVoidCount, blackChance, boardRandom, chainLength, chainLengthMax, calmStreakFactor, chainYieldFactor,
    essenceBoardSize, essenceResetTaint, freeReshuffleCooldown, freeReshuffleEnabled, pickWeighted,
    chainYieldIds, spawnWeight, yieldFor,
} from './BoardFormulas.js';
import { essenceStore } from './EssenceStore.js';
import { taint } from './Taint.js';

export interface Pos {
    r: number;
    c: number;
}

export interface ChainResult {
    valid: boolean;
    cells: Pos[];
    essences: string[];
    /** Ertrag pro Essenz (nur Einträge > 0). */
    yields: Record<string, number>;
    /** Durch reine Joker-Kette aufgelöste Schwarz-Felder. */
    cleansedVoid: Pos[];
    /** Ruhe-Bonus-Faktor, mit dem diese Kette gewertet wurde (1 = kein Bonus). */
    streakFactor: number;
}

export interface EssenceBoardSave {
    grid: string[][];
    /** Sekunden bis das kostenlose Neu-Mischen wieder bereit ist (fehlt in alten Spielständen → 0 = bereit). */
    freeReshuffleTimer?: number;
    /** Gültige Ketten seit dem letzten Neu-Mischen (Ruhe-Bonus). */
    calmStreak?: number;
}

const DIRS: Pos[] = [{ r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }];

/** Würfelt ein Feld: Schwarz mit blackChance(taint.essence), sonst gewichtet nach Spawn-Gewicht. */
export function rollCell(): string {
    if (boardRandom() < blackChance(taint.essence)) return VOID_ID;
    const picked = pickWeighted(spawnableEssences().map(e => ({ item: e.id, weight: spawnWeight(e.id) })));
    return picked ?? VOID_ID;
}

/** Gültig, wenn alle Nicht-Joker verschieden sind und kein Schwarz enthalten ist. */
export function isValidChain(essences: string[]): boolean {
    const seen = new Set<string>();
    for (const e of essences) {
        if (e === VOID_ID) return false;
        if (isJoker(e)) continue;
        if (seen.has(e)) return false;
        seen.add(e);
    }
    return true;
}

class EssenceBoardImpl {
    private grid: string[][] = [];
    private selection: Pos[] = [];
    /** Restzeit (s) bis zum nächsten kostenlosen Neu-Mischen; 0 = bereit. */
    // ANNAHME(F-14): Direkt nach dem Erforschen (und in alten Spielständen) ist das kostenlose Neu-Mischen sofort bereit.
    private freeTimer = 0;
    private calmStreak = 0;
    private listeners = new Set<() => void>();

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    /** Passt das Brett an param('essence.size') an. true, wenn sich die Größe geändert hat. */
    ensureSize(): boolean {
        const n = essenceBoardSize();
        if (this.grid.length === n && this.grid.every(row => row.length === n)) return false;
        const next: string[][] = [];
        for (let r = 0; r < n; r++) {
            const row: string[] = [];
            for (let c = 0; c < n; c++) row.push(this.grid[r]?.[c] ?? rollCell());
            next.push(row);
        }
        this.grid = next;
        this.selection = this.selection.filter(p => p.r < n && p.c < n);
        this.keepConnectedSelection();
        return true;
    }

    getSize(): number {
        this.ensureSize();
        return this.grid.length;
    }

    getGrid(): string[][] {
        this.ensureSize();
        return this.grid.map(row => [...row]);
    }

    getSelection(): Pos[] {
        return this.selection.map(p => ({ ...p }));
    }

    isSelected(r: number, c: number): boolean {
        return this.selection.some(p => p.r === r && p.c === c);
    }

    /** Markiert/entmarkiert ein Feld. Liefert ChainResult, sobald eine Kette ausgewertet wurde. */
    click(r: number, c: number): ChainResult | null {
        this.ensureSize();
        if (!this.inBounds(r, c)) return null;

        const idx = this.selection.findIndex(p => p.r === r && p.c === c);
        if (idx >= 0) {
            this.selection.splice(idx, 1);
            this.keepConnectedSelection();
            this.emit();
            return null;
        }
        if (this.grid[r][c] === VOID_ID) return null;

        // Nicht angrenzend → neue Markierung beginnen
        if (this.selection.length > 0 && !this.selection.some(p => Math.abs(p.r - r) + Math.abs(p.c - c) === 1)) {
            this.selection = [];
        }
        this.selection.push({ r, c });

        const len = this.selection.length;
        if (len < chainLength()) {
            this.emit();
            return null;
        }
        // ANNAHME(F-07): Zwischen chainLength und chainLengthMax wartet eine gültige Kette auf „Kette werten“
        // oder ein weiteres Feld; beim Maximum wird automatisch gewertet. Ungültig → sofort werten (verwerfen).
        if (len < chainLengthMax() && isValidChain(this.selection.map(p => this.grid[p.r][p.c]))) {
            this.emit();
            return null;
        }
        return this.resolveSelection();
    }

    /** Darf die aktuelle Markierung jetzt gewertet werden (mind. chainLength Felder)? */
    canConfirm(): boolean {
        return this.selection.length >= chainLength();
    }

    /** Wertet die aktuelle Markierung aus (für Ketten zwischen chainLength und chainLengthMax). null, wenn zu kurz. */
    confirmChain(): ChainResult | null {
        this.ensureSize();
        if (!this.canConfirm()) return null;
        return this.resolveSelection();
    }

    private resolveSelection(): ChainResult {
        const cells = this.selection;
        this.selection = [];
        const result = this.resolveChain(cells);
        this.emit();
        return result;
    }

    /**
     * Spielt eine Kette direkt, ohne die Markierung des Spielers zu berühren (für Werkstatt-Golems).
     * Erwartet chainLength() … chainLengthMax() zusammenhängende, nicht-schwarze Felder; sonst null (keine Änderung).
     */
    playChain(cells: Pos[]): ChainResult | null {
        this.ensureSize();
        if (cells.length < chainLength() || cells.length > chainLengthMax()) return null;
        if (cells.some(p => !this.inBounds(p.r, p.c) || this.grid[p.r][p.c] === VOID_ID)) return null;
        if (new Set(cells.map(p => `${p.r},${p.c}`)).size !== cells.length) return null;
        if (!this.isConnected(cells)) return null;
        // Markierung des Spielers bleibt, außer sie überschneidet sich mit der gespielten Kette
        if (this.selection.some(s => cells.some(p => p.r === s.r && p.c === s.c))) this.selection = [];
        const result = this.resolveChain(cells);
        this.emit();
        return result;
    }

    /** Erste gültige Kette in Lesereihenfolge (so spielt ein einfacher Werkstatt-Golem), sonst null. */
    findFirstValidChain(): Pos[] | null {
        this.ensureSize(); // vor dem Lesen der Größe (Brett wird beim ersten Zugriff angelegt)
        let found: Pos[] | null = null;
        const n = this.grid.length;
        this.enumerateChains(1, cells => {
            found = cells.map(i => ({ r: Math.floor(i / n), c: i % n }));
        });
        return found;
    }

    /** Wertet eine Kette aus: gültig → Ertrag + neu würfeln. Ruft emit() NICHT auf. */
    private resolveChain(cells: Pos[]): ChainResult {
        const essences = cells.map(p => this.grid[p.r][p.c]);
        const result: ChainResult = { valid: isValidChain(essences), cells, essences, yields: {}, cleansedVoid: [], streakFactor: 1 };

        if (result.valid) {
            result.streakFactor = calmStreakFactor(this.calmStreak);
            this.calmStreak++;
            const factor = chainYieldFactor(cells.length) * result.streakFactor;
            for (const e of chainYieldIds(essences)) {
                const y = yieldFor(e) * factor;
                if (y > 0) result.yields[e] = (result.yields[e] ?? 0) + y;
            }
            // Reine Joker-Kette: benachbarte Schwarz-Felder bestimmen (vor dem Neu-Würfeln)
            if (essences.every(e => isJoker(e))) {
                result.cleansedVoid = this.voidNeighbours(cells).slice(0, aetherCleansVoidCount());
            }
            for (const p of cells) this.grid[p.r][p.c] = rollCell();
            for (const p of result.cleansedVoid) this.grid[p.r][p.c] = rollCell();
            for (const [id, n] of Object.entries(result.yields)) essenceStore.add(id, n);
        }
        return result;
    }

    /**
     * Ganzes Brett neu würfeln. Kostet Taint; gibt den erzeugten Taint zurück.
     * Ist das kostenlose Neu-Mischen bereit, wird es automatisch genutzt (0 Taint, Abklingzeit startet).
     */
    // ANNAHME(F-06): „Neu mischen“ nutzt automatisch die kostenlose Ladung, wenn sie bereit ist (kein eigener Knopf).
    reshuffle(): number {
        this.ensureSize();
        const n = this.grid.length;
        let amount = 0;
        if (this.isFreeReshuffleReady()) {
            this.freeTimer = freeReshuffleCooldown();
        } else {
            let voidCells = 0;
            for (const row of this.grid) for (const e of row) if (e === VOID_ID) voidCells++;
            amount = essenceResetTaint({ cells: n * n, voidCells, validChainsLeft: this.countValidChains() });
            taint.add('essence', amount);
        }
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) this.grid[r][c] = rollCell();
        this.selection = [];
        this.calmStreak = 0; // ANNAHME(I-11): jedes Neu-Mischen (auch das kostenlose) beendet die Ruhe-Serie
        this.emit();
        return amount;
    }

    /** Gültige Ketten seit dem letzten Neu-Mischen (auch von Golems gespielte). */
    getCalmStreak(): number {
        return this.calmStreak;
    }

    /** Ist das nächste Neu-Mischen kostenlos (freigeschaltet und Abklingzeit abgelaufen)? */
    isFreeReshuffleReady(): boolean {
        return freeReshuffleEnabled() && this.freeTimer <= 0;
    }

    /** Restzeit in Sekunden bis zum nächsten kostenlosen Neu-Mischen (0 = bereit). */
    freeReshuffleRemaining(): number {
        return Math.max(0, this.freeTimer);
    }

    /** Zeit vergeht (Sekunden): Abklingzeit des kostenlosen Neu-Mischens. Benachrichtigt bei jeder neuen Sekunde. */
    tick(dt: number): void {
        if (!(dt > 0) || this.freeTimer <= 0) return;
        const before = Math.ceil(this.freeTimer);
        this.freeTimer = Math.max(0, this.freeTimer - dt);
        if (Math.ceil(this.freeTimer) !== before) this.emit();
    }

    hasValidChain(): boolean {
        return this.countValidChains(1) > 0;
    }

    /**
     * Zählt alle verschiedenen gültigen Ketten (zusammenhängende Feldmengen der Länge chainLength()).
     * Ungültige Teilmengen werden früh abgeschnitten (doppelte Farbe bleibt doppelt).
     */
    countValidChains(limit: number = Infinity): number {
        return this.enumerateChains(limit);
    }

    /** Durchläuft gültige Ketten (als Zell-Indizes r·n+c); onFound für jede neue. Gibt die Anzahl zurück. */
    private enumerateChains(limit: number, onFound?: (cells: number[]) => void): number {
        this.ensureSize();
        const n = this.grid.length;
        const k = chainLength();
        const seen = new Set<string>();
        let count = 0;

        const grow = (cells: number[], colors: Set<string>): void => {
            if (count >= limit) return;
            if (cells.length === k) {
                const key = [...cells].sort((a, b) => a - b).join(',');
                if (!seen.has(key)) {
                    seen.add(key);
                    count++;
                    onFound?.(cells);
                }
                return;
            }
            const start = cells[0];
            for (const cell of cells) {
                const r = Math.floor(cell / n);
                const c = cell % n;
                for (const d of DIRS) {
                    const nr = r + d.r;
                    const nc = c + d.c;
                    if (!this.inBounds(nr, nc)) continue;
                    const nb = nr * n + nc;
                    if (nb <= start || cells.includes(nb)) continue; // Anker = kleinstes Feld
                    const e = this.grid[nr][nc];
                    if (e === VOID_ID) continue;
                    const joker = isJoker(e);
                    if (!joker && colors.has(e)) continue;
                    const nextColors = joker ? colors : new Set(colors).add(e);
                    grow([...cells, nb], nextColors);
                    if (count >= limit) return;
                }
            }
        };

        for (let r = 0; r < n && count < limit; r++) {
            for (let c = 0; c < n && count < limit; c++) {
                const e = this.grid[r][c];
                if (e === VOID_ID) continue;
                grow([r * n + c], isJoker(e) ? new Set() : new Set([e]));
            }
        }
        return count;
    }

    serialize(): EssenceBoardSave {
        return { grid: this.grid.map(row => [...row]), freeReshuffleTimer: this.freeTimer, calmStreak: this.calmStreak };
    }

    /** Lädt ein Brett. Unbekannte Werte werden neu gewürfelt; Größe wird an param angepasst. */
    deserialize(data: Partial<EssenceBoardSave> | undefined): void {
        this.grid = [];
        this.selection = [];
        const timer = data?.freeReshuffleTimer;
        this.freeTimer = typeof timer === 'number' && Number.isFinite(timer) && timer > 0 ? timer : 0;
        const streak = data?.calmStreak;
        this.calmStreak = typeof streak === 'number' && Number.isFinite(streak) && streak > 0 ? Math.floor(streak) : 0;
        if (Array.isArray(data?.grid)) {
            this.grid = data.grid.map(row => (Array.isArray(row) ? row.map(e => (typeof e === 'string' ? e : rollCell())) : []));
        }
        this.ensureSize();
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }

    // ── Hilfen ──────────────────────────────────────────────────────

    private inBounds(r: number, c: number): boolean {
        return r >= 0 && c >= 0 && r < this.grid.length && c < (this.grid[r]?.length ?? 0);
    }

    /** true, wenn die Felder orthogonal zusammenhängen. */
    private isConnected(cells: Pos[]): boolean {
        if (cells.length === 0) return false;
        const key = (p: Pos) => `${p.r},${p.c}`;
        const all = new Map(cells.map(p => [key(p), p]));
        const seen = new Set([key(cells[0])]);
        const stack = [cells[0]];
        while (stack.length) {
            const p = stack.pop()!;
            for (const d of DIRS) {
                const k = `${p.r + d.r},${p.c + d.c}`;
                if (all.has(k) && !seen.has(k)) {
                    seen.add(k);
                    stack.push(all.get(k)!);
                }
            }
        }
        return seen.size === cells.length;
    }

    /** Hält nur die zusammenhängende Gruppe um das älteste markierte Feld. */
    private keepConnectedSelection(): void {
        if (this.selection.length === 0) return;
        const keep = new Set<string>();
        const key = (p: Pos) => `${p.r},${p.c}`;
        const all = new Map(this.selection.map(p => [key(p), p]));
        const stack = [this.selection[0]];
        keep.add(key(this.selection[0]));
        while (stack.length) {
            const p = stack.pop()!;
            for (const d of DIRS) {
                const k = `${p.r + d.r},${p.c + d.c}`;
                if (all.has(k) && !keep.has(k)) {
                    keep.add(k);
                    stack.push(all.get(k)!);
                }
            }
        }
        this.selection = this.selection.filter(p => keep.has(key(p)));
    }

    /** Schwarz-Felder orthogonal neben den Kettenfeldern, ohne Duplikate, zeilenweise sortiert. */
    private voidNeighbours(cells: Pos[]): Pos[] {
        const found = new Map<string, Pos>();
        for (const p of cells) {
            for (const d of DIRS) {
                const r = p.r + d.r;
                const c = p.c + d.c;
                if (this.inBounds(r, c) && this.grid[r][c] === VOID_ID) found.set(`${r},${c}`, { r, c });
            }
        }
        return [...found.values()].sort((a, b) => a.r - b.r || a.c - b.c);
    }
}

export const essenceBoard = new EssenceBoardImpl();
