/**
 * EssenceIcons — Inline-SVG-Icons für Essenzen, Steine und Schlacke (BOARD_SPEC §8).
 *
 * renderEssenceIcon(id, tier?, size?) → SVGSVGElement
 *  - Farbe + Form passen zusammen (Blatt grün, Tropfen blau, Flamme rot, Stern weiß, Riss schwarz,
 *    Schlacke grau-braun; Cyan/Gelb/Pink als einfache Platzhalter-Formen).
 *  - Jede Form hat in der Mitte Platz für ein Zahlenfeld (heller bzw. auf hellen Formen dunkler Kreis).
 *    Das Zahlenfeld + Zahl erscheint nur, wenn `tier` übergeben wird.
 */
import { getEssence, type EssenceShape } from '../board/index.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Schlacke ist keine Essenz, daher eigene Darstellung. */
export const SLAG_ID = 'slag';
const SLAG_COLOR = '#7a6a58';
const FALLBACK_COLOR = '#8b6a30';

interface ShapeSpec {
    /** SVG-Pfad im 100×100-Raster. */
    path: string;
    /** Mittelpunkt des Zahlenfelds. */
    cx: number;
    cy: number;
    /** Radius des Zahlenfelds. */
    r: number;
}

/** Stern mit großem Innenradius, damit die Zahl Platz hat. */
function starPath(cx: number, cy: number, outer: number, inner: number, points: number): string {
    const pts: string[] = [];
    for (let i = 0; i < points * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = -Math.PI / 2 + (i * Math.PI) / points;
        pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
    }
    return `M${pts.join(' L')} Z`;
}

const SHAPES: Record<EssenceShape | 'slag', ShapeSpec> = {
    // Blatt: spitz oben und unten, leicht geneigt wirkt es durch die Mittelrippe
    leaf: {
        path: 'M50 4 C78 18 92 42 84 66 C78 84 62 94 50 96 C38 94 22 84 16 66 C8 42 22 18 50 4 Z',
        cx: 50, cy: 54, r: 20,
    },
    // Tropfen: Spitze oben, runder Bauch unten
    drop: {
        path: 'M50 4 C60 22 86 44 86 64 A36 32 0 0 1 14 64 C14 44 40 22 50 4 Z',
        cx: 50, cy: 64, r: 20,
    },
    // Flamme: drei Zungen oben, runder Fuß
    flame: {
        path: 'M50 2 C56 18 66 22 70 34 C74 26 74 20 72 14 C86 28 92 48 88 66 C84 86 68 96 50 96 '
            + 'C32 96 16 86 12 66 C8 48 16 34 26 24 C26 32 28 38 32 42 C34 26 42 16 50 2 Z',
        cx: 50, cy: 66, r: 20,
    },
    // Stern (Joker)
    star: { path: starPath(50, 54, 48, 28, 5), cx: 50, cy: 56, r: 19 },
    // Riss: gezackte, dunkle Spalte
    rift: {
        path: 'M44 2 L58 18 L50 30 L66 44 L56 56 L70 74 L54 98 L46 82 L32 70 L42 56 L28 40 L40 26 L32 12 Z',
        cx: 50, cy: 52, r: 14,
    },
    // Platzhalter
    hexagon: { path: 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z', cx: 50, cy: 50, r: 22 },
    diamond: { path: 'M50 2 L94 50 L50 98 L6 50 Z', cx: 50, cy: 50, r: 21 },
    circle: { path: 'M50 6 A44 44 0 1 1 49.9 6 Z', cx: 50, cy: 50, r: 23 },
    // Schlacke: unregelmäßiger Klumpen
    slag: {
        path: 'M30 14 L56 8 L78 18 L92 42 L86 70 L68 90 L38 92 L14 76 L8 48 L16 26 Z',
        cx: 50, cy: 52, r: 20,
    },
};

/** Relative Helligkeit (0..1) einer Hex-Farbe. */
function luminance(hex: string): number {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m) return 0.5;
    const n = parseInt(m[1], 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
}

export function renderEssenceIcon(id: string, tier?: number, size: number = 32): SVGSVGElement {
    const def = getEssence(id);
    const shapeId: EssenceShape | 'slag' = id === SLAG_ID ? 'slag' : (def?.shape ?? 'circle');
    const color = id === SLAG_ID ? SLAG_COLOR : (def?.color ?? FALLBACK_COLOR);
    const shape = SHAPES[shapeId];
    const light = luminance(color) > 0.6;

    const svg = el('svg', { viewBox: '0 0 100 100', width: size, height: size, class: `essence-icon essence-icon--${id}` });
    svg.setAttribute('aria-hidden', 'true');

    // Form
    svg.appendChild(el('path', {
        d: shape.path,
        fill: color,
        stroke: light ? 'rgba(60, 45, 20, 0.55)' : 'rgba(0, 0, 0, 0.45)',
        'stroke-width': 3,
        'stroke-linejoin': 'round',
    }));

    // Detail je Form (dezent, unter dem Zahlenfeld)
    if (shapeId === 'leaf') {
        svg.appendChild(el('path', { d: 'M50 10 L50 92', stroke: 'rgba(20, 50, 15, 0.45)', 'stroke-width': 3, fill: 'none' }));
    } else if (shapeId === 'rift') {
        svg.appendChild(el('path', {
            d: 'M46 10 L54 20 L48 32 L60 44 L52 56 L62 72 L52 88',
            stroke: 'rgba(176, 96, 210, 0.85)', 'stroke-width': 3, fill: 'none',
        }));
    } else if (shapeId === 'slag') {
        svg.appendChild(el('circle', { cx: 32, cy: 34, r: 4, fill: 'rgba(40, 30, 20, 0.45)' }));
        svg.appendChild(el('circle', { cx: 70, cy: 70, r: 5, fill: 'rgba(40, 30, 20, 0.45)' }));
    } else {
        // Glanzlicht
        svg.appendChild(el('ellipse', {
            cx: shape.cx - shape.r * 0.9, cy: shape.cy - shape.r * 1.3, rx: 6, ry: 4,
            fill: light ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.28)',
        }));
    }

    // Zahlenfeld nur mit Stufe
    if (tier !== undefined) {
        svg.appendChild(el('circle', {
            cx: shape.cx, cy: shape.cy, r: shape.r,
            fill: light ? 'rgba(42, 31, 14, 0.88)' : 'rgba(250, 244, 228, 0.92)',
            stroke: 'rgba(0, 0, 0, 0.25)', 'stroke-width': 1.5,
        }));
        const label = String(tier);
        const fontSize = label.length >= 3 ? shape.r * 0.95 : label.length === 2 ? shape.r * 1.2 : shape.r * 1.5;
        const text = el('text', {
            x: shape.cx,
            y: shape.cy,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'font-family': 'monospace',
            'font-weight': 'bold',
            'font-size': fontSize.toFixed(1),
            fill: light ? '#f2e6c8' : '#2a1f0e',
        });
        text.textContent = label;
        svg.appendChild(text);
    }
    return svg;
}
