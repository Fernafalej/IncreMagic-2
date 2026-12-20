/**
 * DistillBoard — Destillation / Merge (BOARD_SPEC §4).
 *
 * - Leere Felder werden automatisch aus dem Essenz-Vorrat gefüllt (gewichtet nach Menge · refillPreference(id),
 *   jeder Stein kostet stoneCost() Essenzen). Statt Stein kann Schlacke entstehen.
 * - Zug: Stein wählen, dann orthogonal benachbartes Feld (Stein oder leer) → tauschen.
 * - Merge: zusammenhängende Gruppe gleicher Essenz + Stufe ≥ mergeCount()
 *   → floor(n / mergeCount) Steine der Stufe +1, Rest bleibt. Kaskaden bis stabil.
 * - Ins Lager: Stein mit Stufe ≥ minStoreTier(), hinterlässt Schlacke (storeLeavesSlag). Kolben leeren kostet Taint.
 * - Platzier-Modus (distillPlaceMode, Standard): kein automatisches Nachfüllen. Ein Vorschau-Stein („nächster“)
 *   wird aus dem Vorrat gezogen; Spieler legt ihn auf ein freies Feld, Merges entstehen dort (Schlangen bauen).
 *   Tauschen nur mit distill.placeAllowSwap. Ein Merge löst angrenzende Schlacke auf (mergeCleansSlagCount).
 * Brettgröße folgt param('distill.size') zur Laufzeit. Beim Verkleinern werden
 * wegfallende Steine mit ihrem Essenz-Wert in den Vorrat zurückgegeben (Schlacke verfällt).
 */
import { collectibleEssences, getEssence } from './Essences.js';
import {
    aetherAllowedInDistill, boardRandom, distillBoardSize, distillFlushTaint, distillPlaceMode, distillSwapAllowed,
    maxCascadeSteps, mergeCleansSlagCount, storeLeavesSlag,
    mergeCount, minStoreTier, pickWeighted, refillPreference, refillWeight, slagChance, stoneCost, tierValue,
} from './BoardFormulas.js';
import { essenceStore } from './EssenceStore.js';
import { taint } from './Taint.js';
import type { Pos } from './EssenceBoard.js';

export interface Stone {
    essence: string;
    tier: number;
}

export interface Slag {
    slag: true;
}

export type DistillCell = Stone | Slag | null;

export interface MergeInfo {
    essence: string;
    fromTier: number;
    /** Anzahl Steine der Gruppe. */
    groupSize: number;
    /** Anzahl erzeugter Steine der Stufe fromTier + 1. */
    produced: number;
    /** Positionen der neuen Steine. */
    created: Pos[];
    /** Alle Felder der verschmolzenen Gruppe (für die Animation: von hier fliegen die Steine zusammen). */
    group: Pos[];
}

export interface MoveResult {
    kind: 'selected' | 'deselected' | 'swapped' | 'placed' | 'invalid';
    from?: Pos;
    to?: Pos;
    merges: MergeInfo[];
}

export interface DistillBoardSave {
    grid: DistillCell[][];
    /** Platzier-Modus: gezogener, noch nicht gelegter Stein (Essenz schon aus dem Vorrat genommen). */
    next?: DistillCell;
}

/** Höchstens so viele Merges merkt sich das Brett für die Darstellung (falls die UI sie nicht abholt). */
const MERGE_LOG_MAX = 50;

const DIRS: Pos[] = [{ r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }];

export function isStone(cell: DistillCell): cell is Stone {
    return cell !== null && !('slag' in cell);
}

export function isSlag(cell: DistillCell): cell is Slag {
    return cell !== null && 'slag' in cell;
}

class DistillBoardImpl {
    private grid: DistillCell[][] = [];
    private selected: Pos | null = null;
    private next: DistillCell = null;
    /** Merges seit dem letzten Abholen (Spielerzug UND automatische Kaskaden) — nur für die Darstellung. */
    private mergeLog: MergeInfo[] = [];
    private busy = false;
    private listeners = new Set<() => void>();

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    /** Passt das Brett an param('distill.size') an. true, wenn sich die Größe geändert hat. */
    ensureSize(): boolean {
        const n = distillBoardSize();
        if (this.grid.length === n && this.grid.every(row => row.length === n)) return false;
        const next: DistillCell[][] = [];
        for (let r = 0; r < n; r++) {
            const row: DistillCell[] = [];
            for (let c = 0; c < n; c++) row.push(this.grid[r]?.[c] ?? null);
            next.push(row);
        }
        // Wegfallende Steine zurückerstatten
        this.grid.forEach((row, r) => row.forEach((cell, c) => {
            if ((r >= n || c >= n) && isStone(cell)) essenceStore.add(cell.essence, tierValue(cell.tier));
        }));
        this.grid = next;
        if (this.selected && (this.selected.r >= n || this.selected.c >= n)) this.selected = null;
        return true;
    }

    getSize(): number {
        this.ensureSize();
        return this.grid.length;
    }

    getGrid(): DistillCell[][] {
        this.ensureSize();
        return this.grid.map(row => row.map(cell => (cell ? { ...cell } : null)));
    }

    /** Platzier-Modus: nächster Stein (Vorschau) oder null, wenn der Vorrat leer ist. */
    getNext(): DistillCell {
        return this.next ? { ...this.next } : null;
    }

    /** Gibt die Merges seit dem letzten Aufruf zurück (in Reihenfolge) und leert die Liste. */
    takeMergeLog(): MergeInfo[] {
        const out = this.mergeLog;
        this.mergeLog = [];
        return out;
    }

    getSelected(): Pos | null {
        return this.selected ? { ...this.selected } : null;
    }

    /** Leere Felder aus dem Vorrat füllen, danach Merges/Kaskaden auflösen. Jeden Tick + nach jeder Aktion. */
    refill(): void {
        const resized = this.ensureSize();
        if (this.busy) return;
        this.busy = true;
        let changed = resized;
        try {
            if (distillPlaceMode()) {
                if (this.drawNext()) changed = true;
            } else if (this.fillEmpty()) {
                changed = true;
                this.resolve([]);
            }
        } finally {
            this.busy = false;
        }
        if (changed) this.emit();
    }

    /** Stein wählen bzw. mit Nachbarfeld tauschen. */
    select(r: number, c: number): MoveResult {
        this.ensureSize();
        if (!this.inBounds(r, c)) return { kind: 'invalid', merges: [] };
        const cell = this.grid[r][c];
        const sel = this.selected;

        // Platzier-Modus: leeres Feld antippen legt den Vorschau-Stein (eine Auswahl wird dabei aufgehoben)
        if (distillPlaceMode() && cell === null && (!sel || !distillSwapAllowed())) {
            if (!this.next) return { kind: 'invalid', merges: [] };
            this.grid[r][c] = this.next;
            this.next = null;
            this.selected = null;
            this.drawNext();
            const merges = this.runAction([{ r, c }]);
            return { kind: 'placed', to: { r, c }, merges };
        }

        if (!sel) {
            if (!isStone(cell)) return { kind: 'invalid', merges: [] };
            this.selected = { r, c };
            this.emit();
            return { kind: 'selected', to: { r, c }, merges: [] };
        }
        if (sel.r === r && sel.c === c) {
            this.selected = null;
            this.emit();
            return { kind: 'deselected', merges: [] };
        }
        const adjacent = Math.abs(sel.r - r) + Math.abs(sel.c - c) === 1;
        if (adjacent && distillSwapAllowed() && (cell === null || isStone(cell))) {
            this.grid[r][c] = this.grid[sel.r][sel.c];
            this.grid[sel.r][sel.c] = cell;
            this.selected = null;
            const merges = this.runAction([{ r, c }, sel]);
            return { kind: 'swapped', from: sel, to: { r, c }, merges };
        }
        if (isStone(cell)) {
            this.selected = { r, c };
            this.emit();
            return { kind: 'selected', to: { r, c }, merges: [] };
        }
        this.selected = null;
        this.emit();
        return { kind: 'deselected', merges: [] };
    }

    /** Stein ins Lager legen (Stufe ≥ minStoreTier). */
    store(r: number, c: number): boolean {
        this.ensureSize();
        if (!this.inBounds(r, c)) return false;
        const cell = this.grid[r][c];
        if (!isStone(cell) || cell.tier < minStoreTier()) return false;
        essenceStore.distillates.add(cell.essence, cell.tier, 1);
        this.grid[r][c] = storeLeavesSlag() ? { slag: true } : null;
        if (this.selected && this.selected.r === r && this.selected.c === c) this.selected = null;
        this.runAction([]);
        return true;
    }

    /** Kolben leeren: alles entfernen, Taint nach distillFlushTaint. Gibt den erzeugten Taint zurück. */
    flush(): number {
        this.ensureSize();
        let wastedValue = 0;
        let slagCells = 0;
        for (const row of this.grid) {
            for (const cell of row) {
                if (isStone(cell)) wastedValue += tierValue(cell.tier);
                else if (isSlag(cell)) slagCells++;
            }
        }
        const amount = distillFlushTaint({ wastedValue, slagCells });
        taint.add('distill', amount);
        for (const row of this.grid) row.fill(null);
        this.selected = null;
        this.runAction([]);
        return amount;
    }

    /** Gibt es noch einen sinnvollen Zug? Tauschen: ein Tausch, der mergt. Platzieren: ein freies Feld. */
    hasPossibleMerge(): boolean {
        this.ensureSize();
        if (distillPlaceMode() && !distillSwapAllowed()) return this.grid.some(row => row.some(c => c === null));
        const n = this.grid.length;
        const mc = mergeCount();
        if (this.findGroups().some(g => g.length >= mc)) return true;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (!isStone(this.grid[r][c])) continue;
                for (const d of DIRS) {
                    const nr = r + d.r;
                    const nc = c + d.c;
                    if (!this.inBounds(nr, nc)) continue;
                    const other = this.grid[nr][nc];
                    if (isSlag(other)) continue;
                    // Tausch simulieren
                    this.grid[nr][nc] = this.grid[r][c];
                    this.grid[r][c] = other;
                    const ok = this.groupAt({ r: nr, c: nc }).length >= mc
                        || (other !== null && this.groupAt({ r, c }).length >= mc);
                    this.grid[r][c] = this.grid[nr][nc];
                    this.grid[nr][nc] = other;
                    if (ok) return true;
                }
            }
        }
        return false;
    }

    serialize(): DistillBoardSave {
        return {
            grid: this.grid.map(row => row.map(cell => (cell ? { ...cell } : null))),
            next: this.next ? { ...this.next } : null,
        };
    }

    deserialize(data: Partial<DistillBoardSave> | undefined): void {
        this.grid = [];
        this.selected = null;
        this.mergeLog = [];
        this.next = sanitizeCell(data?.next);
        if (Array.isArray(data?.grid)) {
            this.grid = data.grid.map(row => (Array.isArray(row) ? row.map(sanitizeCell) : []));
        }
        this.ensureSize();
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }

    // ── Interna ─────────────────────────────────────────────────────

    /** Nach einer Spieler-Aktion: Merges + Nachfüllen auflösen, dann benachrichtigen. */
    private runAction(focus: Pos[]): MergeInfo[] {
        this.busy = true;
        let merges: MergeInfo[];
        try {
            merges = this.resolve(focus);
        } finally {
            this.busy = false;
        }
        this.emit();
        return merges;
    }

    /** Merges und Nachfüllen abwechselnd, bis das Brett stabil ist (Kaskaden). */
    private resolve(focus: Pos[]): MergeInfo[] {
        const merges: MergeInfo[] = [];
        const maxSteps = maxCascadeSteps();
        for (let step = 0; step < maxSteps; step++) {
            const group = this.pickMergeGroup(focus);
            if (group) {
                const info = this.mergeGroup(group, focus);
                merges.push(info);
                this.mergeLog.push(info);
                if (this.mergeLog.length > MERGE_LOG_MAX) this.mergeLog.shift();
                focus = info.created;
                continue;
            }
            if (!distillPlaceMode() && this.fillEmpty()) continue;
            break;
        }
        return merges;
    }

    /** Füllt leere Felder (zeilenweise). true, wenn mindestens ein Feld gefüllt wurde. */
    private fillEmpty(): boolean {
        let placed = false;
        const n = this.grid.length;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (this.grid[r][c] !== null) continue;
                const essence = this.pickRefillEssence();
                if (!essence) return placed;
                essenceStore.take(essence, stoneCost());
                this.grid[r][c] = boardRandom() < slagChance(taint.distill)
                    ? { slag: true }
                    : { essence, tier: 1 };
                placed = true;
            }
        }
        return placed;
    }

    /** Platzier-Modus: zieht den nächsten Stein aus dem Vorrat, falls keiner bereitliegt. true = gezogen. */
    private drawNext(): boolean {
        if (this.next) return false;
        const essence = this.pickRefillEssence();
        if (!essence) return false;
        essenceStore.take(essence, stoneCost());
        this.next = boardRandom() < slagChance(taint.distill) ? { slag: true } : { essence, tier: 1 };
        return true;
    }

    private pickRefillEssence(): string | null {
        const cost = stoneCost();
        const allowAether = aetherAllowedInDistill();
        const entries = collectibleEssences()
            .filter(e => allowAether || !e.joker)
            .map(e => ({ item: e.id, amount: essenceStore.get(e.id) }))
            .filter(e => e.amount >= cost && e.amount > 0)
            .map(e => ({ item: e.item, weight: refillWeight(e.amount) * refillPreference(e.item) }));
        return pickWeighted(entries);
    }

    /** Merge-fähige Gruppe; bevorzugt eine, die ein Fokusfeld enthält. */
    private pickMergeGroup(focus: Pos[]): Pos[] | null {
        const mc = mergeCount();
        const groups = this.findGroups().filter(g => g.length >= mc);
        if (groups.length === 0) return null;
        for (const f of focus) {
            const g = groups.find(gr => gr.some(p => p.r === f.r && p.c === f.c));
            if (g) return g;
        }
        return groups[0];
    }

    private mergeGroup(group: Pos[], focus: Pos[]): MergeInfo {
        const mc = mergeCount();
        const first = this.grid[group[0].r][group[0].c] as Stone;
        const produced = Math.floor(group.length / mc);
        const rest = group.length - produced * mc;
        const anchor = focus.find(f => group.some(p => p.r === f.r && p.c === f.c)) ?? group[0];
        const order = this.bfsOrder(anchor, group);
        const created: Pos[] = [];
        order.forEach((p, i) => {
            if (i < produced) {
                this.grid[p.r][p.c] = { essence: first.essence, tier: first.tier + 1 };
                created.push(p);
            } else if (i < produced + rest) {
                this.grid[p.r][p.c] = { essence: first.essence, tier: first.tier };
            } else {
                this.grid[p.r][p.c] = null;
            }
        });
        if (this.selected && group.some(p => p.r === this.selected!.r && p.c === this.selected!.c)) {
            this.selected = null;
        }
        this.cleanseSlagAround(group);
        return { essence: first.essence, fromTier: first.tier, groupSize: group.length, produced, created, group: [...group] };
    }

    /** Alle Gruppen gleicher Essenz + Stufe; jede Gruppe zeilenweise sortiert, Gruppen nach erstem Feld. */
    private findGroups(): Pos[][] {
        const n = this.grid.length;
        const done = new Set<number>();
        const groups: Pos[][] = [];
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (done.has(r * n + c) || !isStone(this.grid[r][c])) continue;
                const g = this.groupAt({ r, c });
                for (const p of g) done.add(p.r * n + p.c);
                groups.push(g);
            }
        }
        return groups;
    }

    /** Zusammenhängende Gruppe gleicher Essenz + Stufe um p (zeilenweise sortiert). */
    private groupAt(p: Pos): Pos[] {
        const start = this.grid[p.r]?.[p.c];
        if (!isStone(start)) return [];
        const seen = new Set<string>([`${p.r},${p.c}`]);
        const out: Pos[] = [p];
        const stack = [p];
        while (stack.length) {
            const q = stack.pop()!;
            for (const d of DIRS) {
                const r = q.r + d.r;
                const c = q.c + d.c;
                const k = `${r},${c}`;
                if (seen.has(k) || !this.inBounds(r, c)) continue;
                const cell = this.grid[r][c];
                if (isStone(cell) && cell.essence === start.essence && cell.tier === start.tier) {
                    seen.add(k);
                    out.push({ r, c });
                    stack.push({ r, c });
                }
            }
        }
        return out.sort((a, b) => a.r - b.r || a.c - b.c);
    }

    /** Gruppenfelder in Breitensuche-Reihenfolge ab anchor (neue Steine liegen beieinander). */
    private bfsOrder(anchor: Pos, group: Pos[]): Pos[] {
        const inGroup = new Set(group.map(p => `${p.r},${p.c}`));
        const seen = new Set<string>([`${anchor.r},${anchor.c}`]);
        const order: Pos[] = [];
        const queue = [anchor];
        while (queue.length) {
            const p = queue.shift()!;
            order.push(p);
            for (const d of DIRS) {
                const q = { r: p.r + d.r, c: p.c + d.c };
                const k = `${q.r},${q.c}`;
                if (inGroup.has(k) && !seen.has(k)) {
                    seen.add(k);
                    queue.push(q);
                }
            }
        }
        return order;
    }

    /** Löst bis zu mergeCleansSlagCount() an die Gruppe grenzende Schlacke-Felder auf (zeilenweise). */
    private cleanseSlagAround(group: Pos[]): void {
        let left = mergeCleansSlagCount();
        if (left <= 0) return;
        const found = new Map<string, Pos>();
        for (const p of group) {
            for (const d of DIRS) {
                const q = { r: p.r + d.r, c: p.c + d.c };
                if (this.inBounds(q.r, q.c) && isSlag(this.grid[q.r][q.c])) found.set(`${q.r},${q.c}`, q);
            }
        }
        for (const q of [...found.values()].sort((a, b) => a.r - b.r || a.c - b.c)) {
            if (left-- <= 0) break;
            this.grid[q.r][q.c] = null;
        }
    }

    private inBounds(r: number, c: number): boolean {
        return r >= 0 && c >= 0 && r < this.grid.length && c < (this.grid[r]?.length ?? 0);
    }
}

function sanitizeCell(raw: unknown): DistillCell {
    if (!raw || typeof raw !== 'object') return null;
    const o = raw as Record<string, unknown>;
    if (o.slag === true) return { slag: true };
    if (typeof o.essence === 'string' && getEssence(o.essence) && typeof o.tier === 'number' && o.tier >= 1) {
        return { essence: o.essence, tier: Math.floor(o.tier) };
    }
    return null;
}

export const distillBoard = new DistillBoardImpl();
