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

/**
 * Lässt eine Kopie von icon vom Feld from zum Feld to fliegen (über layer, das position: relative hat)
 * und entfernt sie danach. Für „diese Steine verschmelzen hier“.
 */
export function flyGhost(layer: HTMLElement, from: HTMLElement, to: HTMLElement, icon: Element, delayMs: number): void {
    if (reducedMotion()) return;
    const base = layer.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'board-ghost';
    ghost.style.left = `${a.left - base.left}px`;
    ghost.style.top = `${a.top - base.top}px`;
    ghost.style.width = `${a.width}px`;
    ghost.style.height = `${a.height}px`;
    ghost.appendChild(icon);
    layer.appendChild(ghost);
    const dx = b.left - a.left;
    const dy = b.top - a.top;
    const anim = ghost.animate([
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.55)`, opacity: 0.25 },
    ], { duration: UI_TIMING.mergeFlyMs, delay: delayMs, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'both' });
    anim.onfinish = () => ghost.remove();
    anim.oncancel = () => ghost.remove();
}

/**
 * Lässt das Icon eines Feldes um rows Reihen (Abstand pitchPx) von oben hineinfallen.
 * Bis zum Start bleibt es an seiner alten Stelle stehen; fromOutside = kommt von oberhalb des Bretts (blendet ein).
 */
export function fallCell(el: HTMLElement, rows: number, pitchPx: number, delayMs: number, durationMs: number, fromOutside: boolean): void {
    if (reducedMotion()) return;
    const icon = el.firstElementChild as HTMLElement | null;
    if (!icon || typeof icon.animate !== 'function') return;
    const dy = -rows * pitchPx;
    icon.getAnimations?.().forEach(a => a.cancel());
    icon.animate([
        { transform: `translateY(${dy}px)`, opacity: fromOutside ? 0 : 1 },
        { transform: `translateY(${dy * 0.7}px)`, opacity: 1, offset: 0.3 },
        { transform: 'translateY(0)', opacity: 1 },
    ], { duration: durationMs, delay: Math.max(0, delayMs), easing: 'cubic-bezier(.45, 0, .8, .6)', fill: 'both' });
}
