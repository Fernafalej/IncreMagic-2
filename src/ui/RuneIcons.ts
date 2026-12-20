/**
 * RuneIcons — Inline-SVG-Icons für Runen (analog EssenceIcons).
 *
 * renderRuneIcon(kind, tier?, size?) → SVGSVGElement
 *  - Runenstein mit Form je Art und Glüh-Farbe (Türkis/Amber, MASTER §6); unbekannte Art → runder Stein.
 *  - Mitte frei für die Stufen-Zahl (nur wenn `tier` übergeben wird).
 * Neue Art = Eintrag in KIND_STYLES (sonst Fallback).
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

interface RuneStyle {
    /** Umriss des Steins im 100×100-Raster. */
    path: string;
    /** Glüh-/Ritzfarbe. */
    glow: string;
    /** Steinfarbe. */
    stone: string;
    /** Ritzlinien (dekorativ, um das Zahlenfeld herum). */
    carve: string;
}

const FALLBACK: RuneStyle = {
    path: 'M50 6 C78 6 94 24 94 50 C94 78 76 94 50 94 C24 94 6 78 6 50 C6 24 22 6 50 6 Z',
    glow: '#e0a040',
    stone: '#5b4a36',
    carve: 'M50 12 L50 28 M50 72 L50 88 M12 50 L28 50 M72 50 L88 50',
};

// ANNAHME(R-12): Formen/Farben der Runen-Icons je Art (Dreiklang-Rune rund/amber; Körper Block, Antrieb Dreieck,
// Bindung Sechseck, Wachstum Raute).
const KIND_STYLES: Record<string, RuneStyle> = {
    plain: FALLBACK,
    body: {
        path: 'M14 10 L86 10 Q92 10 92 16 L92 84 Q92 90 86 90 L14 90 Q8 90 8 84 L8 16 Q8 10 14 10 Z',
        glow: '#d08a3a',
        stone: '#5e4a32',
        carve: 'M18 20 L34 20 M66 20 L82 20 M18 80 L34 80 M66 80 L82 80',
    },
    drive: {
        path: 'M50 4 L96 88 Q98 94 92 94 L8 94 Q2 94 4 88 Z',
        glow: '#4ecdc4',
        stone: '#4a4636',
        carve: 'M50 16 L50 34 M22 86 L36 78 M78 86 L64 78',
    },
    binding: {
        path: 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z',
        glow: '#8fd8c0',
        stone: '#4f4a3a',
        carve: 'M50 10 L50 26 M50 74 L50 90 M16 32 L30 40 M84 68 L70 60 M84 32 L70 40 M16 68 L30 60',
    },
    growth: {
        path: 'M50 2 L94 50 L50 98 L6 50 Z',
        glow: '#a8c860',
        stone: '#4c4a30',
        carve: 'M50 10 L50 28 M50 72 L50 90 M14 50 L28 50 M72 50 L86 50',
    },
};

const NUMBER_R = 21;
const CENTER = 50;
const DRIVE_CENTER_Y = 62; // Dreieck: Schwerpunkt tiefer

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
}

export function renderRuneIcon(kind: string, tier?: number, size: number = 32): SVGSVGElement {
    const style = KIND_STYLES[kind] ?? FALLBACK;
    const cy = kind === 'drive' ? DRIVE_CENTER_Y : CENTER;

    const svg = el('svg', { viewBox: '0 0 100 100', width: size, height: size, class: `rune-icon rune-icon--${kind}` });
    svg.setAttribute('aria-hidden', 'true');

    svg.appendChild(el('path', {
        d: style.path,
        fill: style.stone,
        stroke: style.glow,
        'stroke-width': 4,
        'stroke-linejoin': 'round',
    }));
    svg.appendChild(el('path', {
        d: style.carve,
        stroke: style.glow,
        'stroke-width': 4,
        'stroke-linecap': 'round',
        fill: 'none',
        opacity: 0.85,
    }));

    if (tier !== undefined) {
        svg.appendChild(el('circle', {
            cx: CENTER, cy, r: NUMBER_R,
            fill: 'rgba(250, 244, 228, 0.92)',
            stroke: style.glow, 'stroke-width': 2,
        }));
        const label = String(tier);
        const fontSize = label.length >= 3 ? NUMBER_R * 0.95 : label.length === 2 ? NUMBER_R * 1.2 : NUMBER_R * 1.5;
        const text = el('text', {
            x: CENTER, y: cy,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'font-family': 'monospace',
            'font-weight': 'bold',
            'font-size': fontSize.toFixed(1),
            fill: '#2a1f0e',
        });
        text.textContent = label;
        svg.appendChild(text);
    }
    return svg;
}
