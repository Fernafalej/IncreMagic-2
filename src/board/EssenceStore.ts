/**
 * EssenceStore — Essenz-Vorrat + Destillat-Lager (BOARD_SPEC §3).
 * Getrennt von gameState.resources (Welt-Ressourcen bleiben unberührt).
 */

export interface DistillateEntry {
    id: string;
    tier: number;
    count: number;
}

export interface EssenceStoreSave {
    essences: Record<string, number>;
    distillates: DistillateEntry[];
}

class DistillateStore {
    private items = new Map<string, DistillateEntry>();

    constructor(private readonly changed: () => void) {}

    get(id: string, tier: number): number {
        return this.items.get(`${id}:${tier}`)?.count ?? 0;
    }

    add(id: string, tier: number, n: number): void {
        if (n === 0) return;
        const key = `${id}:${tier}`;
        const entry = this.items.get(key) ?? { id, tier, count: 0 };
        entry.count = Math.max(0, entry.count + n);
        if (entry.count === 0) this.items.delete(key);
        else this.items.set(key, entry);
        this.changed();
    }

    /** Alle Destillate, sortiert nach Essenz, dann Stufe. */
    all(): DistillateEntry[] {
        return [...this.items.values()]
            .map(e => ({ ...e }))
            .sort((a, b) => a.id.localeCompare(b.id) || a.tier - b.tier);
    }

    clear(): void {
        this.items.clear();
    }
}

class EssenceStoreImpl {
    private essences: Record<string, number> = {};
    private listeners = new Set<() => void>();
    readonly distillates = new DistillateStore(() => this.emit());

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    get(id: string): number {
        return this.essences[id] ?? 0;
    }

    add(id: string, n: number): void {
        if (n === 0) return;
        this.essences[id] = Math.max(0, this.get(id) + n);
        this.emit();
    }

    /** Entnimmt n Essenzen; false (und keine Änderung), wenn nicht genug vorhanden. */
    take(id: string, n: number): boolean {
        if (this.get(id) < n) return false;
        if (n === 0) return true;
        this.essences[id] = this.get(id) - n;
        this.emit();
        return true;
    }

    all(): Record<string, number> {
        return { ...this.essences };
    }

    serialize(): EssenceStoreSave {
        return { essences: this.all(), distillates: this.distillates.all() };
    }

    deserialize(data: Partial<EssenceStoreSave> | undefined): void {
        this.essences = {};
        this.distillates.clear();
        if (data?.essences) {
            for (const [id, n] of Object.entries(data.essences)) {
                if (typeof n === 'number' && isFinite(n) && n >= 0) this.essences[id] = n;
            }
        }
        if (Array.isArray(data?.distillates)) {
            for (const d of data.distillates) {
                if (d && typeof d.id === 'string' && typeof d.tier === 'number' && typeof d.count === 'number') {
                    this.distillates.add(d.id, d.tier, d.count);
                }
            }
        }
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }
}

export const essenceStore = new EssenceStoreImpl();
