/**
 * SwapDragInput — „Wischen“ in der Destillation: Stein gedrückt halten und in eine Richtung ziehen
 * tauscht ihn mit dem Nachbarfeld in dieser Richtung (wie bei Match-3-Spielen). Antippen geht weiter.
 * Reine Eingabe-Schicht: kennt nur die Zellen (data-r / data-c) und meldet über Callbacks.
 */

export interface SwapDragHandlers {
    /** Darf von diesem Feld aus gewischt werden? */
    canStart(r: number, c: number): boolean;
    /** Wisch-Zug: Feld from mit dem orthogonalen Nachbarn to tauschen. */
    swap(from: { r: number; c: number }, to: { r: number; c: number }): void;
}

/** Ab diesem Anteil einer Zellbreite gilt die Bewegung als Wischen. */
const SWIPE_THRESHOLD = 0.45;
/** So lange nach einem Wischen wird ein nachlaufender Klick ignoriert (ms). */
const CLICK_GUARD_MS = 400;

export class SwapDragInput {
    private start: { r: number; c: number; x: number; y: number; size: number } | null = null;
    private pointerId = -1;
    private swipedAt = -Infinity;

    constructor(private grid: HTMLElement, private handlers: SwapDragHandlers) {
        grid.style.touchAction = 'none'; // Wischen auf dem Brett scrollt die Seite nicht
        grid.addEventListener('pointerdown', e => this.onDown(e));
        grid.addEventListener('pointermove', e => this.onMove(e));
        grid.addEventListener('pointerup', e => this.onEnd(e));
        grid.addEventListener('pointercancel', e => this.onEnd(e));
    }

    /** true, wenn ein Klick gerade zu einem Wischen gehört und ignoriert werden soll. */
    swallowClick(): boolean {
        return performance.now() - this.swipedAt < CLICK_GUARD_MS;
    }

    private onDown(e: PointerEvent): void {
        if (e.button !== 0) return;
        const el = (e.target as Element | null)?.closest<HTMLElement>('[data-r]');
        if (!el || !this.grid.contains(el)) return;
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        if (!this.handlers.canStart(r, c)) return;
        const rect = el.getBoundingClientRect();
        this.start = { r, c, x: e.clientX, y: e.clientY, size: Math.max(1, rect.width) };
        this.pointerId = e.pointerId;
    }

    private onMove(e: PointerEvent): void {
        const s = this.start;
        if (!s || e.pointerId !== this.pointerId) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < s.size * SWIPE_THRESHOLD) return;
        const to = Math.abs(dx) >= Math.abs(dy)
            ? { r: s.r, c: s.c + Math.sign(dx) }
            : { r: s.r + Math.sign(dy), c: s.c };
        this.start = null;
        this.swipedAt = performance.now();
        this.handlers.swap({ r: s.r, c: s.c }, to);
    }

    private onEnd(e: PointerEvent): void {
        if (e.pointerId !== this.pointerId) return;
        this.start = null;
    }
}
