/**
 * RingWorldView — Ansicht der Ringwelt (PHASE2_CONTRACTS §4).
 *
 *   new RingWorldView(container)
 *
 * SVG mit konzentrischen Ringen der gewählten Ressource: Farbintensität = S/Cap, gestrichelter Marker
 * am äußeren Rand des äußersten Arbeitsrings. Darunter Kennzahlen (Ertrag/s, äußerster Ring, Golems, Bestand)
 * und ein Umschalter je Ressource. Liest nur src/world/ring/index.ts, aktualisiert sich über ringWorld.onChange
 * (gebündelt auf einen Frame). Alle Texte über t(); Farben in styles/ring-world.css.
 */
import { ringWorld } from '../world/ring/index.js';
import { t, onLanguageChange } from '../i18n/index.js';
import './styles/ring-world.css';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_PADDING = 0.6;      // Rand um den äußersten Ring (in Ring-Breiten)
const RING_STROKE = 0.92;      // Strichbreite eines Rings (1 = lückenlos)
const MIN_OPACITY = 0.06;      // auch ein leerer Ring bleibt schwach sichtbar
const TOWER_RADIUS = 0.35;
const RATE_DECIMALS = 2;
const AMOUNT_DECIMALS = 1;
const PERCENT = 100;

// ANNAHME(W-16): Darstellung = ein Ressourcen-Ring-Bild auf einmal (Umschalter), Füllung als Deckkraft, Arbeitsgrenze gestrichelt.

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    return node;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, className: string): SVGElementTagNameMap[K] {
    const node = document.createElementNS(SVG_NS, tag);
    node.setAttribute('class', className);
    return node;
}

export class RingWorldView {
    private selected: string;
    private svgRoot!: SVGSVGElement;
    private ringLayer!: SVGGElement;
    private marker!: SVGCircleElement;
    private ringNodes: { circle: SVGCircleElement; title: SVGTitleElement }[] = [];
    private towerTitle!: SVGTitleElement;
    private switcher!: HTMLDivElement;
    private metrics!: { rate: HTMLElement; outer: HTMLElement; golems: HTMLElement; stock: HTMLElement };
    private heading!: HTMLElement;
    private frame: number | null = null;
    private unsubscribe: (() => void)[] = [];

    constructor(private container: HTMLElement) {
        this.selected = ringWorld.resourceIds()[0] ?? '';
        this.build();
        this.update();
        this.unsubscribe.push(ringWorld.onChange(() => this.scheduleUpdate()));
        this.unsubscribe.push(onLanguageChange(() => {
            this.buildSwitcher();
            this.update();
        }));
    }

    /** Wählt die angezeigte Ressource. */
    select(resourceId: string): void {
        if (!ringWorld.resourceIds().includes(resourceId)) return;
        this.selected = resourceId;
        this.buildSwitcher();
        this.update();
    }

    /** Meldet die View ab (z. B. beim Tab-Wechsel). */
    dispose(): void {
        for (const off of this.unsubscribe) off();
        this.unsubscribe = [];
        if (this.frame !== null && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.frame);
        this.container.innerHTML = '';
    }

    // ── Aufbau ──────────────────────────────────────────────────────

    private build(): void {
        this.container.innerHTML = '';
        this.container.classList.add('ring-world');

        this.heading = el('h3', 'ring-world__title');
        this.switcher = el('div', 'ring-world__switcher');
        this.switcher.setAttribute('role', 'tablist');

        this.svgRoot = svg('svg', 'ring-world__svg');
        this.ringLayer = svg('g', 'ring-world__rings');
        this.marker = svg('circle', 'ring-world__marker');
        const tower = svg('circle', 'ring-world__tower');
        tower.setAttribute('r', String(TOWER_RADIUS));
        this.towerTitle = svg('title', '');
        tower.append(this.towerTitle);
        this.svgRoot.append(this.ringLayer, this.marker, tower);

        const box = el('div', 'ring-world__metrics');
        this.metrics = {
            rate: el('div', 'ring-world__metric'),
            outer: el('div', 'ring-world__metric'),
            golems: el('div', 'ring-world__metric'),
            stock: el('div', 'ring-world__metric'),
        };
        box.append(this.metrics.rate, this.metrics.outer, this.metrics.golems, this.metrics.stock);

        this.container.append(this.heading, this.switcher, this.svgRoot, box);
        this.buildSwitcher();
    }

    private buildSwitcher(): void {
        this.switcher.innerHTML = '';
        this.switcher.setAttribute('aria-label', t('ring.view.switcher'));
        for (const id of ringWorld.resourceIds()) {
            const btn = el('button', `ring-world__switch ring-world--${id}`);
            btn.type = 'button';
            btn.textContent = t(`ring.res.${id}`);
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', String(id === this.selected));
            if (id === this.selected) btn.classList.add('is-active');
            btn.addEventListener('click', () => this.select(id));
            this.switcher.append(btn);
        }
    }

    /** Legt so viele Ring-Kreise an, wie die Welt Ringe hat (Ringanzahl kann sich per Forschung ändern). */
    private ensureRings(count: number): void {
        if (this.ringNodes.length === count) return;
        this.ringLayer.innerHTML = '';
        this.ringNodes = [];
        for (let r = 0; r < count; r++) {
            const circle = svg('circle', 'ring-world__ring');
            circle.setAttribute('r', String(r + 0.5));
            circle.setAttribute('stroke-width', String(RING_STROKE));
            const title = svg('title', '');
            circle.append(title);
            this.ringLayer.append(circle);
            this.ringNodes.push({ circle, title });
        }
        const extent = count + VIEW_PADDING;
        this.svgRoot.setAttribute('viewBox', `${-extent} ${-extent} ${2 * extent} ${2 * extent}`);
    }

    // ── Aktualisierung ──────────────────────────────────────────────

    private scheduleUpdate(): void {
        if (typeof requestAnimationFrame === 'undefined') {
            this.update();
            return;
        }
        if (this.frame !== null) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = null;
            this.update();
        });
    }

    private update(): void {
        const id = this.selected;
        const rings = ringWorld.rings(id);
        const stats = ringWorld.stats(id);
        const wf = ringWorld.workforce(id);

        this.heading.textContent = t('ring.view.title');
        this.towerTitle.textContent = t('ring.view.tower');
        this.svgRoot.setAttribute('class', `ring-world__svg ring-world--${id}`);
        this.ensureRings(rings.length);

        rings.forEach((ring, i) => {
            const node = this.ringNodes[i];
            const fill = ring.cap > 0 ? ring.stock / ring.cap : 0;
            node.circle.style.strokeOpacity = String(MIN_OPACITY + (1 - MIN_OPACITY) * fill);
            node.circle.classList.toggle('is-barren', ring.cap <= 0);
            node.title.textContent = ring.cap > 0
                ? t('ring.view.ringTooltip', {
                    r: ring.r,
                    stock: ring.stock.toFixed(AMOUNT_DECIMALS),
                    cap: ring.cap.toFixed(AMOUNT_DECIMALS),
                })
                : t('ring.view.ringEmpty', { r: ring.r });
        });

        const outer = stats.outermostRing;
        this.marker.setAttribute('r', String(Math.max(0, outer + 1)));
        this.marker.style.display = outer >= 0 ? '' : 'none';

        this.metrics.rate.textContent = t('ring.view.rate', { rate: stats.ratePerSecond.toFixed(RATE_DECIMALS) });
        this.metrics.outer.textContent = outer >= 0
            ? t('ring.view.outermost', { ring: outer })
            : t('ring.view.outermostNone');
        this.metrics.golems.textContent = t('ring.view.golems', { count: wf?.count ?? 0 });
        const percent = stats.totalCap > 0 ? (stats.totalStock / stats.totalCap) * PERCENT : 0;
        this.metrics.stock.textContent = t('ring.view.stock', { percent: percent.toFixed(AMOUNT_DECIMALS) });
    }
}
