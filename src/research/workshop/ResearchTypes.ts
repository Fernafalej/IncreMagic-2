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

/** Bereich einer Forschung (nur für Gruppierung/Anzeige). */
export type ResearchArea = 'essence' | 'distill' | 'taint' | 'unlock' | 'world';

/**
 * Art einer Spieler-Wahl, die zu einer Forschung gehört (wird im Forschungs-Zustand gespeichert).
 *  spawnEssence  — eine Essenzfarbe des Essenzbretts (Sieb)
 *  refillEssence — eine Essenz der Destillation (Gezieltes Nachfüllen)
 *  taintStage    — eine Taint-Stufe essence/distill/rune (Reinigung)
 */
export type ResearchChoiceKind = 'spawnEssence' | 'refillEssence' | 'taintStage';

export interface ResearchChoiceDef {
    kind: ResearchChoiceKind;
    /** Parameter-Schlüssel mit Platzhalter `{choice}`, z. B. 'essence.weight.{choice}'. Ohne → nur gespeichert. */
    keyTemplate?: string;
    /** Modifikator auf den aufgelösten Schlüssel (Quelle `research.${id}`). */
    mod?: Modifier;
}

export interface ResearchDef {
    id: string;                 // Name/Text: t(`research.${id}.name`), t(`research.${id}.desc`)
    cost: RuneCost;
    requires: string[];         // andere Forschungs-IDs
    /** Erst sichtbar ab dieser Taint-Erkenntnis (formulas.taintInsight()). Standard 0. */
    minInsight?: number;
    /** Wirkung als Parameter-Modifikatoren; Quelle ist automatisch `research.${id}`. */
    modifiers: { key: ParamKey; mod: Modifier }[];
    flags?: ResearchFlag[];
    /** Bereich (Anzeige-Gruppe). */
    area?: ResearchArea;
    /** Optionale Spieler-Wahl (z. B. Farbe beim Sieb); Wirkung erst, wenn gewählt. */
    choice?: ResearchChoiceDef;
}

/** Spielstand der Werkstatt-Forschung (SaveManager-Feld `research2`). */
export interface WorkshopResearchSave {
    done: string[];
    /** Forschungs-ID → gewählte Option. */
    choices: Record<string, string>;
}
