/**
 * ResearchTypes — VERTRAG der Werkstatt-Forschung (Owner: research-dev).
 * Getrennt vom alten ResearchTree (scribe-automation); diese Forschung kostet Runen.
 */
import type { ParamKey } from '../../board/BoardBalance.js';
import type { Modifier } from '../../board/Modifiers.js';
import type { RuneCost } from '../../runes/RuneTypes.js';

/** Freischalt-Flags, die andere Module abfragen (workshopResearch.hasFlag). */
export type ResearchFlag =
    | 'golems'        // „Golemkunst“: Golems können gebaut werden
    | 'gate'          // „Pforte“: Golems können in die Ringwelt
    | string;

export interface ResearchDef {
    id: string;                 // Name/Text: t(`research.${id}.name`), t(`research.${id}.desc`)
    cost: RuneCost;
    requires: string[];         // andere Forschungs-IDs
    /** Erst sichtbar ab dieser Taint-Erkenntnis (formulas.taintInsight()). Standard 0. */
    minInsight?: number;
    /** Wirkung als Parameter-Modifikatoren; Quelle ist automatisch `research.${id}`. */
    modifiers: { key: ParamKey; mod: Modifier }[];
    flags?: ResearchFlag[];
}
