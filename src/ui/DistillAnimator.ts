/**
 * DistillAnimator — spielt die Ereignisse der Destillation (Tauschen, Verschmelzen, Fallen …) als
 * Zeitleiste ab. Das Brett zeigt sofort den Endzustand; während der Animation werden seine Icons verdeckt
 * und stattdessen „Spielsteine“ (Overlay) bewegt, beginnend beim vorherigen Zustand. So sind alle Steine
 * an ihrem Platz, bevor ein Merge abläuft, und nichts taucht zu früh auf. Reine Darstellung.
 */
import type { DistillCell, DistillEvent } from '../board/index.js';
import { animateCell, reducedMotion } from './CellAnimator.js';
import { UI_TIMING } from './UiTiming.js';

interface Pos { r: number; c: number }

interface Token {
    el: HTMLElement;
    /** Ausgangslage (Pixel relativ zum Brett); Bewegung läuft über transform relativ dazu. */
    baseX: number;
    baseY: number;
    /** Aktuelle Verschiebung am Ende der zuletzt geplanten Animation. */
    x: number;
    y: number;
}

/** Klasse am Brett, solange das Overlay die echten Icons verdeckt. */
const VEIL_CLASS = 'board-grid--animating';
/** Puffer nach dem letzten Schritt, bevor das Overlay entfernt wird (ms). */
const END_PAD_MS = 60;

export class DistillAnimator {
    private tokens: HTMLElement[] = [];
    private endTimer = 0;

    constructor(
        private grid: HTMLElement,
        private cellAt: (r: number, c: number) => HTMLElement | undefined,
        private iconFor: (cell: NonNullable<DistillCell>) => Element,
    ) {}

    /** Bricht eine laufende Animation ab (Brett zeigt dann sofort den Endzustand). */
    cancel(): void {
        window.clearTimeout(this.endTimer);
        for (const el of this.tokens) el.remove();
        this.tokens = [];
        this.grid.classList.remove(VEIL_CLASS);
    }

    /** Spielt events ab, ausgehend vom Zustand prev (vor den Ereignissen). */
    play(prev: DistillCell[][], events: DistillEvent[]): void {
        this.cancel();
        if (reducedMotion() || events.length === 0) return;
        const n = prev.length;
        const first = this.cellAt(0, 0);
        if (!first || n === 0) return;
        const base = this.grid.getBoundingClientRect();
        const r0 = first.getBoundingClientRect();
        const r1 = n > 1 ? this.cellAt(1, 1)?.getBoundingClientRect() : undefined;
        const pitchY = r1 ? r1.top - r0.top : r0.height;
        const pitchX = r1 ? r1.left - r0.left : r0.width;
        const size = { w: r0.width, h: r0.height };
        const origin = { x: r0.left - base.left, y: r0.top - base.top };
        const posOf = (p: Pos) => ({ x: origin.x + p.c * pitchX, y: origin.y + p.r * pitchY });

        const map = new Map<string, Token>();
        const key = (p: Pos) => `${p.r},${p.c}`;
        const make = (cell: NonNullable<DistillCell>, p: Pos, visible: boolean): Token => {
            const at = posOf(p);
            const el = document.createElement('div');
            el.className = 'board-ghost board-token';
            el.style.left = `${at.x}px`;
            el.style.top = `${at.y}px`;
            el.style.width = `${size.w}px`;
            el.style.height = `${size.h}px`;
            if (!visible) el.style.opacity = '0';
            el.appendChild(this.iconFor(cell));
            this.grid.appendChild(el);
            this.tokens.push(el);
            return { el, baseX: at.x, baseY: at.y, x: 0, y: 0 };
        };
        const tf = (tk: Token, scale = 1) => `translate(${tk.x}px, ${tk.y}px) scale(${scale})`;
        const moveTo = (tk: Token, p: Pos, t: number, dur: number, easing: string) => {
            const from = tf(tk);
            const at = posOf(p);
            tk.x = at.x - tk.baseX;
            tk.y = at.y - tk.baseY;
            tk.el.animate([{ transform: from }, { transform: tf(tk) }], { duration: dur, delay: t, easing, fill: 'forwards' });
        };
        const show = (tk: Token, t: number, dur: number) => {
            tk.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, delay: t, fill: 'forwards', composite: 'replace' });
        };
        const hide = (tk: Token, t: number, dur: number) => {
            tk.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, delay: t, fill: 'forwards' });
        };

        // Ausgangszustand: jeder Stein als sichtbarer Spielstein an seinem Platz
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cell = prev[r]?.[c];
                if (cell) map.set(key({ r, c }), make(cell, { r, c }, true));
            }
        }
        this.grid.classList.add(VEIL_CLASS);

        const swapMs = UI_TIMING.swapMs;
        let t = 0;
        for (const ev of events) {
            switch (ev.kind) {
                case 'swap': {
                    const a = map.get(key(ev.a));
                    const b = map.get(key(ev.b));
                    map.delete(key(ev.a));
                    map.delete(key(ev.b));
                    if (a) { moveTo(a, ev.b, t, swapMs, 'ease-in-out'); map.set(key(ev.b), a); }
                    if (b) { moveTo(b, ev.a, t, swapMs, 'ease-in-out'); map.set(key(ev.a), b); }
                    t += swapMs;
                    break;
                }
                case 'set': {
                    const old = map.get(key(ev.at));
                    if (old) hide(old, t, UI_TIMING.fadeMs);
                    map.delete(key(ev.at));
                    if (ev.cell) {
                        const tk = make(ev.cell, ev.at, false);
                        show(tk, t, UI_TIMING.fadeMs);
                        map.set(key(ev.at), tk);
                    }
                    t += UI_TIMING.fadeMs;
                    break;
                }
                case 'clear': {
                    for (const tk of map.values()) hide(tk, t, UI_TIMING.fadeMs);
                    map.clear();
                    t += UI_TIMING.fadeMs;
                    break;
                }
                case 'merge': {
                    const m = ev.info;
                    const target = m.created[0];
                    const landed = t + UI_TIMING.mergeFlyMs;
                    const stays = (p: Pos) => m.kept.some(q => q.r === p.r && q.c === p.c);
                    const isCreated = (p: Pos) => m.created.some(q => q.r === p.r && q.c === p.c);
                    for (const p of m.group) {
                        if (stays(p)) continue;
                        const tk = map.get(key(p));
                        map.delete(key(p));
                        if (!tk) continue;
                        if (isCreated(p)) { hide(tk, landed, UI_TIMING.fadeMs); continue; }
                        // fliegt zum Zielfeld und verschwindet dort
                        const from = tf(tk);
                        const at = target ? posOf(target) : { x: tk.baseX + tk.x, y: tk.baseY + tk.y };
                        tk.x = at.x - tk.baseX;
                        tk.y = at.y - tk.baseY;
                        tk.el.classList.add('board-token--flying');
                        tk.el.animate([
                            { transform: from, opacity: 1 },
                            { transform: tf(tk, 0.55), opacity: 0 },
                        ], { duration: UI_TIMING.mergeFlyMs, delay: t, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'forwards' });
                    }
                    for (const p of m.created) {
                        const tk = make({ essence: m.essence, tier: m.fromTier + 1 }, p, false);
                        tk.el.animate([
                            { opacity: 0, transform: 'scale(0.4)' },
                            { opacity: 1, transform: 'scale(1.2)', offset: 0.6 },
                            { opacity: 1, transform: 'scale(1)' },
                        ], { duration: UI_TIMING.popMs, delay: landed, easing: 'ease-out', fill: 'forwards' });
                        map.set(key(p), tk);
                        const btn = this.cellAt(p.r, p.c);
                        if (btn) animateCell(btn, 'merge', landed);
                    }
                    for (const p of m.cleansed) {
                        const tk = map.get(key(p));
                        map.delete(key(p));
                        if (tk) hide(tk, landed, UI_TIMING.fadeMs);
                    }
                    t = landed + Math.max(UI_TIMING.popMs, UI_TIMING.mergeStepMs - UI_TIMING.mergeFlyMs);
                    break;
                }
                case 'fall': {
                    // alle Bewegungen eines Schritts gleichzeitig: erst alle Quellen einsammeln, dann neu setzen
                    const picked = ev.moves.map(mv => ({ mv, tk: mv.from.r >= 0 ? map.get(key(mv.from)) : undefined }));
                    for (const { mv } of picked) if (mv.from.r >= 0) map.delete(key(mv.from));
                    const maxRows = Math.max(0, ...ev.moves.map(mv => mv.to.r - mv.from.r));
                    const dur = UI_TIMING.fallMs + maxRows * UI_TIMING.fallRowMs;
                    let i = 0;
                    for (const { mv, tk: found } of picked) {
                        let tk = found;
                        const inPlace = mv.from.r === mv.to.r && mv.from.c === mv.to.c;
                        if (!tk) {
                            if (!mv.cell) continue;
                            tk = make(mv.cell, mv.from, false);
                            if (inPlace) {
                                // ohne Schwerkraft: an Ort und Stelle nacheinander einblenden
                                const d = t + Math.min(i++, UI_TIMING.dropStaggerMax) * UI_TIMING.dropStaggerMs;
                                tk.el.animate([
                                    { opacity: 0, transform: `translateY(${-0.4 * size.h}px)` },
                                    { opacity: 1, transform: 'translateY(0)' },
                                ], { duration: UI_TIMING.dropMs, delay: d, easing: 'cubic-bezier(.3, 1.4, .5, 1)', fill: 'forwards' });
                                map.set(key(mv.to), tk);
                                continue;
                            }
                            show(tk, t, Math.min(UI_TIMING.fadeMs, dur / 2));
                        }
                        if (!inPlace) moveTo(tk, mv.to, t, UI_TIMING.fallMs + (mv.to.r - mv.from.r) * UI_TIMING.fallRowMs, 'cubic-bezier(.45, 0, .8, .6)');
                        map.set(key(mv.to), tk);
                    }
                    t += maxRows > 0 ? dur : UI_TIMING.dropMs + Math.min(i, UI_TIMING.dropStaggerMax) * UI_TIMING.dropStaggerMs;
                    break;
                }
            }
        }
        this.endTimer = window.setTimeout(() => this.cancel(), t + END_PAD_MS);
    }
}
