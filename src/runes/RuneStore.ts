/**
 * RuneStore — Runenlager (Owner: rune-dev, PHASE2_CONTRACTS §1).
 *
 * get(kind, tier) / add(kind, tier, n) / all()
 * canAfford(cost) / pay(cost): alles oder nichts; nimmt je Eintrag zuerst die niedrigste passende Stufe.
 * Welche Art zu einer gewünschten Art passt, entscheidet die aktive Schmiede-Variante (setKindMatcher,
 * verdrahtet in RuneForge.ts) — unter A passt jede Art.
 */
import type { RuneCost, RuneEntry } from './RuneTypes.js';

export type KindMatcher = (runeKind: string, wantedKind: string | undefined) => boolean;

const exactMatcher: KindMatcher = (runeKind, wanted) => wanted === undefined || runeKind === wanted;

class RuneStoreImpl {
    private items = new Map<string, RuneEntry>();
    private listeners = new Set<() => void>();
    private matcher: KindMatcher = exactMatcher;

    setKindMatcher(fn: KindMatcher): void {
        this.matcher = fn;
    }

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    get(kind: string, tier: number): number {
        return this.items.get(`${kind}:${tier}`)?.count ?? 0;
    }

    /** n darf negativ sein; Bestand fällt nie unter 0. */
    add(kind: string, tier: number, n: number): void {
        if (!n || !Number.isFinite(n)) return;
        this.addSilent(kind, tier, n);
        this.emit();
    }

    private addSilent(kind: string, tier: number, n: number): void {
        const key = `${kind}:${tier}`;
        const entry = this.items.get(key) ?? { kind, tier, count: 0 };
        entry.count = Math.max(0, entry.count + n);
        if (entry.count === 0) this.items.delete(key);
        else this.items.set(key, entry);
    }

    /** Alle Stapel, sortiert nach Art, dann Stufe. */
    all(): RuneEntry[] {
        return [...this.items.values()]
            .map(e => ({ ...e }))
            .sort((a, b) => a.kind.localeCompare(b.kind) || a.tier - b.tier);
    }

    /** Gesamtzahl Runen (optional nur einer Art). */
    total(kind?: string): number {
        let n = 0;
        for (const e of this.items.values()) if (kind === undefined || e.kind === kind) n += e.count;
        return n;
    }

    /**
     * Plant die Entnahme ohne etwas zu ändern. null = nicht bezahlbar.
     * Reihenfolge: Einträge mit Art vor beliebigen, höhere Mindeststufe zuerst; je Eintrag niedrigste Stufe zuerst.
     */
    // ANNAHME(R-16): Gierige Zuteilung (Art-Einträge zuerst, dann höhere Mindeststufe) statt optimaler Suche.
    private plan(cost: RuneCost): RuneEntry[] | null {
        const left = new Map<string, RuneEntry>();
        for (const [k, e] of this.items) left.set(k, { ...e });
        const order = [...cost].sort((a, b) =>
            Number(b.kind !== undefined) - Number(a.kind !== undefined) || (b.minTier ?? 1) - (a.minTier ?? 1));
        const taken: RuneEntry[] = [];
        for (const want of order) {
            let need = want.count;
            if (!(need >= 0) || !Number.isFinite(need)) return null;
            const candidates = [...left.values()]
                .filter(e => e.count > 0 && e.tier >= (want.minTier ?? 1) && this.matcher(e.kind, want.kind))
                .sort((a, b) => a.tier - b.tier || Number(b.kind === want.kind) - Number(a.kind === want.kind));
            for (const c of candidates) {
                if (need <= 0) break;
                const n = Math.min(need, c.count);
                c.count -= n;
                need -= n;
                taken.push({ kind: c.kind, tier: c.tier, count: n });
            }
            if (need > 0) return null;
        }
        return taken;
    }

    canAfford(cost: RuneCost): boolean {
        return this.plan(cost) !== null;
    }

    /** Alles oder nichts. */
    pay(cost: RuneCost): boolean {
        const taken = this.plan(cost);
        if (!taken) return false;
        if (taken.length === 0) return true;
        for (const t of taken) this.addSilent(t.kind, t.tier, -t.count);
        this.emit();
        return true;
    }

    serialize(): RuneEntry[] {
        return this.all();
    }

    deserialize(data: unknown): void {
        this.items.clear();
        if (Array.isArray(data)) {
            for (const d of data as Partial<RuneEntry>[]) {
                if (d && typeof d.kind === 'string' && typeof d.tier === 'number' && typeof d.count === 'number'
                    && Number.isFinite(d.count) && d.count > 0) {
                    this.addSilent(d.kind, d.tier, d.count);
                }
            }
        }
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }
}

export const runeStore = new RuneStoreImpl();
