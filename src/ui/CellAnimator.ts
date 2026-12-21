/**
 * CellAnimator — spielt kurze CSS-Animationen auf Brett-Feldern ab (Fallen, Verschmelzen).
 * Reine Darstellung; die Spiellogik läuft unabhängig davon sofort weiter.
 */
import { UI_TIMING } from './UiTiming.js';

export type CellAnimation = 'drop' | 'merge';

const CLASS: Record<CellAnimation, string> = {
    drop: 'board-cell--anim-drop',
    merge: 'board-cell--anim-merge',
};

/** Startet eine Animation (auch erneut, wenn sie gerade läuft). */
export function animateCell(el: HTMLElement, kind: CellAnimation, delayMs = 0): void {
    for (const cls of Object.values(CLASS)) el.classList.remove(cls);
    void el.offsetWidth; // Reflow, damit die Animation neu startet
    el.style.setProperty('--anim-delay', `${Math.max(0, delayMs)}ms`);
    el.style.setProperty('--anim-drop', `${UI_TIMING.dropMs}ms`);
    el.style.setProperty('--anim-merge', `${UI_TIMING.mergeMs}ms`);
    el.classList.add(CLASS[kind]);
    el.addEventListener('animationend', function done(e) {
        // erst entfernen, wenn die Animation dieses Typs fertig ist (Icon-Animationen blubbern hoch)
        if (e.target !== el && kind === 'merge') return;
        el.classList.remove(CLASS[kind]);
        el.removeEventListener('animationend', done);
    });
}

/** Verzögerung für den i-ten nachfallenden Stein einer Welle. */
export function dropDelay(i: number, baseMs = 0): number {
    return baseMs + Math.min(i, UI_TIMING.dropStaggerMax) * UI_TIMING.dropStaggerMs;
}

/** true, wenn der Nutzer reduzierte Bewegung eingestellt hat. */
export function reducedMotion(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
