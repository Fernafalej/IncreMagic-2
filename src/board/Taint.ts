/**
 * Taint — Board-Taint pro Stufe + Gesamt (BOARD_SPEC §5).
 * Grundsatz: Taint steigt bei Verschwendung.
 * Getrennt von gameState.taint (Welt-Taint). Emittiert BOARD_TAINT über den EventBus.
 */
import { eventBus } from '../core/EventBus.js';
import { totalShare, type TaintStage } from './BoardFormulas.js';

export type { TaintStage };

export interface TaintSave {
    essence: number;
    distill: number;
    rune: number;
    total: number;
}

class TaintImpl {
    private values: TaintSave = { essence: 0, distill: 0, rune: 0, total: 0 };
    private listeners = new Set<() => void>();

    get essence(): number { return this.values.essence; }
    get distill(): number { return this.values.distill; }
    get rune(): number { return this.values.rune; }
    get total(): number { return this.values.total; }

    get(stage: TaintStage | 'total'): number {
        return this.values[stage];
    }

    /** Erhöht die Stufe um amount und den Gesamt-Taint um amount · totalShare(stage). */
    add(stage: TaintStage, amount: number): void {
        if (!(amount > 0)) return;
        this.values[stage] += amount;
        this.values.total += amount * totalShare(stage);
        eventBus.emit({ type: 'BOARD_TAINT', stage, value: this.values[stage] });
        this.emit();
    }

    /**
     * Baut Taint einer Stufe ab (Reinigung). Die Stufe fällt nie unter 0; der Gesamt-Taint sinkt um
     * den tatsächlich abgebauten Betrag · totalShare(stage) (nie unter 0). Gibt den abgebauten Betrag zurück.
     */
    reduce(stage: TaintStage, amount: number): number {
        if (!(amount > 0)) return 0;
        const removed = Math.min(amount, this.values[stage]);
        if (removed <= 0) return 0;
        this.values[stage] -= removed;
        this.values.total = Math.max(0, this.values.total - removed * totalShare(stage));
        eventBus.emit({ type: 'BOARD_TAINT', stage, value: this.values[stage] });
        this.emit();
        return removed;
    }

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    serialize(): TaintSave {
        return { ...this.values };
    }

    deserialize(data: Partial<TaintSave> | undefined): void {
        const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
        this.values = {
            essence: num(data?.essence),
            distill: num(data?.distill),
            rune: num(data?.rune),
            total: num(data?.total),
        };
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }
}

export const taint = new TaintImpl();
