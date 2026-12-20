/**
 * ChainDragInput — „Wischen und Ziehen“ über das Essenzbrett (wie im ersten IncreMagic).
 *
 * Gedrückt halten und über Felder ziehen markiert sie nacheinander; zurück auf das vorletzte Feld
 * nimmt das letzte wieder heraus. Loslassen wertet eine längere Kette aus (Forschung „Lange Ketten“),
 * eine Kette mit Mindestlänge wird wie bisher sofort gewertet. Antippen einzelner Felder geht weiter.
 * Reine Eingabe-Schicht: kennt nur die Zellen (data-r / data-c) und meldet über Callbacks.
 */

export interface ChainDragHandlers {
    /** Feld neu markieren (oder Markierung beginnen). */
    add(r: number, c: number): void;
    /** Letztes markiertes Feld wieder entfernen (Zurückziehen). */
    removeLast(): void;
    /** Aktuelle Markierung in Reihenfolge. */
    selection(): { r: number; c: number }[];
    /** Loslassen nach einer Ziehbewegung über mehrere Felder. */
    release(): void;
}

/** Anteil der halben Zellbreite um die Mitte, der als Treffer zählt (verhindert Diagonal-Sprünge an Ecken). */
const HIT_RADIUS = 0.8;

export class ChainDragInput {
    private dragging = false;
    private moved = false;
    private finished = false;
    private pointerId = -1;

    constructor(private grid: HTMLElement, private handlers: ChainDragHandlers) {
        grid.style.touchAction = 'none'; // Wischen auf dem Brett scrollt die Seite nicht
        grid.addEventListener('pointerdown', e => this.onDown(e));
        grid.addEventListener('pointermove', e => this.onMove(e));
        grid.addEventListener('pointerup', e => this.onEnd(e));
        grid.addEventListener('pointercancel', e => this.onEnd(e));
    }

    private cellAt(x: number, y: number, strict: boolean): { r: number; c: number } | null {
        const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-r]');
        if (!el || !this.grid.contains(el)) return null;
        if (strict) {
            const rect = el.getBoundingClientRect();
            const dx = Math.abs(x - (rect.left + rect.width / 2)) / (rect.width / 2);
            const dy = Math.abs(y - (rect.top + rect.height / 2)) / (rect.height / 2);
            if (dx > HIT_RADIUS || dy > HIT_RADIUS) return null;
        }
        return { r: Number(el.dataset.r), c: Number(el.dataset.c) };
    }

    private onDown(e: PointerEvent): void {
        if (e.button !== 0) return;
        const cell = this.cellAt(e.clientX, e.clientY, false);
        if (!cell) return;
        e.preventDefault();
        this.dragging = true;
        this.moved = false;
        this.finished = false;
        this.pointerId = e.pointerId;
        this.grid.setPointerCapture(e.pointerId);
        this.handlers.add(cell.r, cell.c);
    }

    private onMove(e: PointerEvent): void {
        if (!this.dragging || this.finished || e.pointerId !== this.pointerId) return;
        const cell = this.cellAt(e.clientX, e.clientY, true);
        if (!cell) return;
        const sel = this.handlers.selection();
        const last = sel[sel.length - 1];
        if (last && last.r === cell.r && last.c === cell.c) return;
        const prev = sel[sel.length - 2];
        if (prev && prev.r === cell.r && prev.c === cell.c) {
            this.handlers.removeLast();
            this.moved = true;
            return;
        }
        if (sel.some(p => p.r === cell.r && p.c === cell.c)) return;
        // Beim Ziehen nur an das zuletzt markierte Feld anschließen (eine Linie, kein Springen)
        if (last && Math.abs(last.r - cell.r) + Math.abs(last.c - cell.c) !== 1) return;
        this.moved = true;
        this.handlers.add(cell.r, cell.c);
        // Kette wurde dabei schon gewertet (Markierung leer) → dieser Zug ist fertig, keine neue Kette beginnen
        if (this.handlers.selection().length === 0) this.finished = true;
    }

    private onEnd(e: PointerEvent): void {
        if (!this.dragging || e.pointerId !== this.pointerId) return;
        this.dragging = false;
        if (this.grid.hasPointerCapture(e.pointerId)) this.grid.releasePointerCapture(e.pointerId);
        if (this.moved && !this.finished && e.type === 'pointerup') this.handlers.release();
    }
}
