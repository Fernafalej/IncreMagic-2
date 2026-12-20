/**
 * GolemTypes — VERTRAG der neuen Golems (Owner: golem-dev).
 * Golems entstehen nach „Golemkunst“ aus Runen. Aufgaben: untätig, Werkstatt (Essenzbrett spielen) oder Ringwelt (sammeln).
 * Änderungen hier → specs/PHASE2_CONTRACTS.md §3 und specs/GOLEM2_SPEC.md mitpflegen.
 */
import type { RuneCost } from '../../runes/RuneTypes.js';

export type GolemTask = 'idle' | 'essence' | 'world';

/**
 * Platz eines Golems für assign(): 'idle', 'essence' oder `world:<resourceId>` (Ringwelt, je Ressource).
 * Bau-Helfer: worldSlot(resourceId) aus GolemFormulas / index.ts.
 */
export type WorldSlot = `world:${string}`;
export type GolemSlot = 'idle' | 'essence' | WorldSlot;

export interface GolemKindDef {
    id: string;                 // Name: t(`golem.kind.${id}`)
    cost: RuneCost;
    /** Material aus der Welt je Golem (nur Einträge > 0; leer = keins). Bezahlt über setMaterialStore(). */
    material: Record<string, number>;
    /**
     * Werte im Ringwelt-Modell: speed/carry = Multiplikatoren auf ring.baseSpeed/ring.baseCarry,
     * care = Zuschlag auf ring.baseTheta (schonende Ernte), regrowth = Nachwuchs-Faktor je Golem (1 = neutral).
     */
    stats: { speed: number; carry: number; care: number; regrowth: number };
}

/** Arbeitskraft, die die Golems einer Ressource in der Ringwelt zur Verfügung stellen (absolute Werte, W-17). */
export interface Workforce {
    count: number;     // Anzahl Golems
    carry: number;     // c: Tragkraft pro Runde
    speed: number;     // v: Ringe pro Sekunde
    theta: number;     // Schonungsgrenze (0 = gierig)
}

/** Lager für Welt-Material (Lehm, Holz, Schilf) — wird von der Integration gesetzt. */
export interface GolemMaterialStore {
    get(id: string): number;
    add(id: string, n: number): void;
}

/** Spielstand (SaveManager-Feld `golems2`). */
export interface GolemSave {
    version: 1;
    /** Art → Anzahl je Platz. */
    golems: Record<string, { idle: number; essence: number; world: Record<string, number> }>;
    /** Fortschritt der Werkstatt-Golems in fälligen Ketten (0..maxPending). */
    progress: number;
    chainsPlayed: number;
}
