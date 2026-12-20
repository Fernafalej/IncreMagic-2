/**
 * RuneState — bündelt Zustand der Runen (Owner: rune-dev): serialize/deserialize/reset/onChange.
 * Gespeichert wird nur das Runenlager; die aktive Variante ist ein Parameter (Modifikatoren werden nicht gespeichert).
 * onChange feuert bei Änderungen im Runenlager und wenn die aktive Schmiede-Variante wechselt.
 */
import { onModifiersChanged } from '../board/index.js';
import type { RuneSave } from './RuneTypes.js';
import { runeStore } from './RuneStore.js';
import { runeForge } from './RuneForge.js';

class RuneStateImpl {
    private listeners = new Set<() => void>();
    private lastStrategy = runeForge.strategy().id;

    constructor() {
        runeStore.onChange(() => this.emit());
        onModifiersChanged(() => {
            const id = runeForge.strategy().id;
            if (id === this.lastStrategy) return;
            this.lastStrategy = id;
            this.emit();
        });
    }

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    serialize(): RuneSave {
        return { store: runeStore.serialize() };
    }

    deserialize(data: Partial<RuneSave> | undefined): void {
        runeStore.deserialize(data?.store);
    }

    reset(): void {
        runeStore.reset();
    }
}

export const runeState = new RuneStateImpl();
