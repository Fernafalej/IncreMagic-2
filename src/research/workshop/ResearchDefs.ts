/**
 * ResearchDefs — Daten der Werkstatt-Forschungen (Owner: research-dev).
 *
 * Neue Forschung = Eintrag in buildDefs() + Kosten/Stärken in ResearchBalance.ts
 * + Texte research.<id>.name / .desc in src/i18n/modules/research.{de,en}.json.
 * Zahlen stehen NICHT hier: Kosten über researchCost(id), Stärken über modValue('research.<id>.…').
 * Die Liste wird bei jedem Aufruf neu gebaut, damit Änderungen an research.*-Parametern sofort gelten.
 */
import { spawnableEssences, collectibleEssences } from '../../board/index.js';
import type { TaintStage } from '../../board/index.js';
import type { ResearchChoiceKind, ResearchDef } from './ResearchTypes.js';
import { modValue, researchCost } from './ResearchFormulas.js';

/** Reihenfolge der Forschungen (Anzeige). */
export const RESEARCH_IDS = [
    'calmMix', 'sieve', 'longChains',
    'biggerFlask', 'targetedRefill', 'fineStore',
    'insight1', 'insight2', 'insight3', 'purification',
    'golemcraft', 'gate', 'selectiveHarvest',
] as const;

/** Erkenntnis-Stufen (BOARD_SPEC §5.1), ab denen Taint-Inhalte gezeigt werden dürfen. */
const INSIGHT_HINT = 1;     // „Ahnung“: das Wort Taint ist bekannt
const INSIGHT_COUNTER = 2;  // „Zähler“: Stufen sind sichtbar

/** Taint-Stufen, die gereinigt werden können. */
const TAINT_STAGES: TaintStage[] = ['essence', 'distill', 'rune'];

export function buildDefs(): ResearchDef[] {
    return [
        // ── Essenzbrett ──────────────────────────────────────────
        {
            id: 'calmMix', area: 'essence', cost: researchCost('calmMix'), requires: [],
            modifiers: [{ key: 'essence.freeReshuffle', mod: { add: modValue('research.calmMix.freeReshuffle') } }],
        },
        {
            // ANNAHME(F-03): Sieb, Lange Ketten und Gezieltes Nachfüllen bauen aufeinander auf (Baum geraten).
            id: 'sieve', area: 'essence', cost: researchCost('sieve'), requires: ['calmMix'], modifiers: [],
            choice: { kind: 'spawnEssence', keyTemplate: 'essence.weight.{choice}', mod: { mult: modValue('research.sieve.weightMult') } },
        },
        {
            id: 'longChains', area: 'essence', cost: researchCost('longChains'), requires: ['calmMix'],
            modifiers: [{ key: 'essence.chainLengthExtra', mod: { add: modValue('research.longChains.extra') } }],
        },
        // ── Destillation ─────────────────────────────────────────
        {
            id: 'biggerFlask', area: 'distill', cost: researchCost('biggerFlask'), requires: [],
            modifiers: [{ key: 'distill.size', mod: { add: modValue('research.biggerFlask.sizeAdd') } }],
        },
        {
            id: 'targetedRefill', area: 'distill', cost: researchCost('targetedRefill'), requires: ['biggerFlask'], modifiers: [],
            choice: { kind: 'refillEssence', keyTemplate: 'distill.refillPref.{choice}', mod: { mult: modValue('research.targetedRefill.prefMult') } },
        },
        {
            // ANNAHME(I-14): Höherwertige Steine (ab Stufe 3) abfüllen ist eine Forschung, nicht von Anfang an möglich.
            id: 'fineStore', area: 'distill', cost: researchCost('fineStore'), requires: [],
            modifiers: [{ key: 'distill.maxStoreTier', mod: { add: modValue('research.fineStore.tierAdd') } }],
        },
        // ── Taint (Erkenntnis + Reinigung) ───────────────────────
        {
            // ANNAHME(F-11): Erkenntnis I heißt unverfänglich „Unreinheit spüren“ und ist von Anfang an sichtbar.
            id: 'insight1', area: 'taint', cost: researchCost('insight1'), requires: [],
            modifiers: [{ key: 'taint.insight', mod: { add: modValue('research.insight1.add') } }],
        },
        {
            // ANNAHME(F-15): Namen „Taint zählen“ / „Taint verstehen“ für Erkenntnis II/III (erst ab Erkenntnis 1/2 sichtbar).
            id: 'insight2', area: 'taint', cost: researchCost('insight2'), requires: ['insight1'], minInsight: INSIGHT_HINT,
            modifiers: [{ key: 'taint.insight', mod: { add: modValue('research.insight2.add') } }],
        },
        {
            id: 'insight3', area: 'taint', cost: researchCost('insight3'), requires: ['insight2'], minInsight: INSIGHT_COUNTER,
            modifiers: [{ key: 'taint.insight', mod: { add: modValue('research.insight3.add') } }],
        },
        {
            // ANNAHME(F-09): Reinigung erst ab Erkenntnis 2 sichtbar (Spieler muss die Stufen sehen, um eine zu wählen).
            id: 'purification', area: 'taint', cost: researchCost('purification'), requires: ['insight2'],
            minInsight: INSIGHT_COUNTER,
            modifiers: [{ key: 'taint.purifyRate', mod: { add: modValue('research.purification.rate') } }],
            choice: { kind: 'taintStage' },
        },
        // ── Freischaltungen ──────────────────────────────────────
        {
            // ANNAHME(F-12): Golemkunst hat keine Voraussetzung — Spieler kann sofort in Golems gehen.
            id: 'golemcraft', area: 'unlock', cost: researchCost('golemcraft'), requires: [], modifiers: [], flags: ['golems'],
        },
        {
            id: 'gate', area: 'unlock', cost: researchCost('gate'), requires: ['golemcraft'], modifiers: [], flags: ['gate'],
        },
        {
            id: 'selectiveHarvest', area: 'world', cost: researchCost('selectiveHarvest'), requires: ['gate'],
            modifiers: [{ key: 'ring.thetaAdd', mod: { add: modValue('research.selectiveHarvest.theta') } }],
        },
    ];
}

/** Wählbare Optionen einer Spieler-Wahl. */
// ANNAHME(F-04): Sieb und Gezieltes Nachfüllen bieten nur echte Farben (kein Äther-Joker).
export function choiceOptions(kind: ResearchChoiceKind): string[] {
    switch (kind) {
        case 'spawnEssence': return spawnableEssences().filter(e => !e.joker && e.collectible).map(e => e.id);
        case 'refillEssence': return collectibleEssences().filter(e => !e.joker).map(e => e.id);
        case 'taintStage': return [...TAINT_STAGES];
    }
}
