/**
 * GolemTypes — VERTRAG der neuen Golems (Owner: golem-dev).
 * Golems entstehen nach „Golemkunst“ aus Runen. Aufgaben: Werkstatt (Essenzbrett spielen) oder Ringwelt (sammeln).
 */
import type { RuneCost } from '../../runes/RuneTypes.js';

export type GolemTask = 'idle' | 'essence' | 'world';

export interface GolemKindDef {
    id: string;                 // Name: t(`golem.kind.${id}`)
    cost: RuneCost;
    /** Werte im Ringwelt-Modell (Multiplikatoren auf die ring.*-Grundwerte). */
    stats: { speed: number; carry: number; care: number; regrowth: number };
}

/** Arbeitskraft, die die Golems einer Ressource in der Ringwelt zur Verfügung stellen. */
export interface Workforce {
    count: number;     // Anzahl Golems
    carry: number;     // c: Tragkraft pro Runde
    speed: number;     // v: Ringe pro Sekunde
    theta: number;     // Schonungsgrenze (0 = gierig)
}
