/**
 * BoardState — bündelt Speichern/Laden/Zurücksetzen von Vorrat, beiden Brettern und Taint (BOARD_SPEC §7)
 * und bietet der UI eine gemeinsame Änderungs-Benachrichtigung.
 *
 * Verdrahtung: Änderung am Essenzbrett → Destillation nachfüllen (neue Essenzen landen sofort).
 * onChange-Callbacks werden gebündelt (einmal pro Mikrotask) aufgerufen.
 */
import { essenceStore, type EssenceStoreSave } from './EssenceStore.js';
import { essenceBoard, type EssenceBoardSave } from './EssenceBoard.js';
import { distillBoard, type DistillBoardSave } from './DistillBoard.js';
import { taint, type TaintSave } from './Taint.js';
import { onModifiersChanged } from './Modifiers.js';

export interface BoardSaveData {
    version: number;
    store: EssenceStoreSave;
    essenceBoard: EssenceBoardSave;
    distillBoard: DistillBoardSave;
    taint: TaintSave;
}

const BOARD_SAVE_VERSION = 1;

class BoardStateImpl {
    private listeners = new Set<() => void>();
    private pending = false;
    private loading = false;

    constructor() {
        essenceBoard.onChange(() => {
            if (!this.loading) distillBoard.refill();
            this.notify();
        });
        distillBoard.onChange(() => this.notify());
        essenceStore.onChange(() => this.notify());
        taint.onChange(() => this.notify());
        // Upgrades (z. B. Brettgröße) sofort sichtbar machen
        onModifiersChanged(() => {
            essenceBoard.ensureSize();
            distillBoard.refill();
            this.notify();
        });
    }

    /** UI-Abo: wird nach jeder Zustandsänderung aufgerufen. Gibt Abmelde-Funktion zurück. */
    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private notify(): void {
        if (this.pending) return;
        this.pending = true;
        queueMicrotask(() => {
            this.pending = false;
            for (const cb of this.listeners) cb();
        });
    }

    /** Ein Spiel-Tick: Destillation aus dem Vorrat nachfüllen. */
    tick(): void {
        distillBoard.refill();
    }

    serialize(): BoardSaveData {
        return {
            version: BOARD_SAVE_VERSION,
            store: essenceStore.serialize(),
            essenceBoard: essenceBoard.serialize(),
            distillBoard: distillBoard.serialize(),
            taint: taint.serialize(),
        };
    }

    /** Lädt einen Board-Spielstand; fehlende Teile werden auf Startwerte gesetzt. */
    deserialize(data: Partial<BoardSaveData> | undefined | null): void {
        this.loading = true;
        try {
            // Taint zuerst: neu gewürfelte Felder beachten den geladenen Taint
            taint.deserialize(data?.taint);
            essenceStore.deserialize(data?.store);
            essenceBoard.deserialize(data?.essenceBoard);
            distillBoard.deserialize(data?.distillBoard);
        } finally {
            this.loading = false;
        }
        this.notify();
    }

    reset(): void {
        this.deserialize(undefined);
    }
}

export const boardState = new BoardStateImpl();
