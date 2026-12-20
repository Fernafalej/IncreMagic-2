/**
 * ResearchFormulas — alle Formeln der Werkstatt-Forschung (Owner: research-dev, PHASE2_CONTRACTS §0.2).
 * Benannte, reine Funktionen; Zahlen nur über param('research.…') bzw. Board-Formeln.
 *
 * Übersicht:
 *  researchCost(id)           = je Art a ∈ {any, body, drive, binding, growth} mit research.<id>.cost.<a> > 0:
 *                               { kind: a (any → beliebig), minTier: round(research.<id>.minTier), count: round(…) }
 *  isVisibleAt(minInsight)    = taintInsight() ≥ minInsight
 *  purifyAmount(dt)           = purifyRate() · dt          (purifyRate = taint.purifyRate, BoardFormulas)
 *  modValue(key)              = param(key)                 (Wirkungsstärke einer Forschung, z. B. research.sieve.weightMult)
 *  descVars(id, done)             = Zahlen für den Beschreibungstext (aus Balance abgeleitet, z. B. {minutes}, {mult})
 */
import { param, isParamKey, formulas } from '../../board/index.js';
import { RATIO_KIND_IDS } from '../../runes/index.js';
import type { RuneCost } from '../../runes/index.js';
import type { ParamKey } from '../../board/index.js';

/** Kosten-Schlüssel für „beliebige Art“. */
export const ANY_KIND = 'any';

/** Alle Kosten-Arten in Anzeige-Reihenfolge. */
export function costKinds(): string[] {
    return [ANY_KIND, ...RATIO_KIND_IDS];
}

/** Runenkosten einer Forschung aus research.<id>.cost.* und research.<id>.minTier. */
export function researchCost(id: string): RuneCost {
    const tierKey = `research.${id}.minTier`;
    const minTier = isParamKey(tierKey) ? Math.max(1, Math.round(param(tierKey))) : undefined;
    const cost: RuneCost = [];
    for (const kind of costKinds()) {
        const key = `research.${id}.cost.${kind}`;
        if (!isParamKey(key)) continue;
        const count = Math.round(param(key));
        if (count <= 0) continue;
        cost.push({ kind: kind === ANY_KIND ? undefined : kind, minTier, count });
    }
    return cost;
}

/** Sichtbar ab Erkenntnis-Stufe minInsight (BOARD_SPEC §5.1). */
export function isVisibleAt(minInsight: number | undefined): boolean {
    return formulas.taintInsight() >= (minInsight ?? 0);
}

/** Taint-Abbau der Reinigung in dt Sekunden. */
export function purifyAmount(dt: number): number {
    if (!(dt > 0)) return 0;
    return formulas.purifyRate() * dt;
}

/** Wirkungsstärke einer Forschung (Balance-Schlüssel research.*). */
export function modValue(key: ParamKey): number {
    return param(key);
}

const SECONDS_PER_MINUTE = 60;
const PERCENT = 100;

/** Rundet für Anzeige auf höchstens 2 Nachkommastellen. */
function nice(n: number): number {
    return Math.round(n * PERCENT) / PERCENT;
}

/** Platzhalter-Werte für t(`research.${id}.desc`, vars); done = schon erforscht. Unbekannte ID → {}. */
export function descVars(id: string, done = false): Record<string, number> {
    switch (id) {
        case 'calmMix': return { minutes: nice(formulas.freeReshuffleCooldown() / SECONDS_PER_MINUTE) };
        case 'sieve': return { mult: nice(param('research.sieve.weightMult')) };
        case 'longChains': return {
            // erforscht: aktuelle Länge; sonst die Länge nach dem Erforschen
            max: formulas.chainLengthMax() + (done ? 0 : Math.max(0, Math.round(param('research.longChains.extra')))),
            bonus: nice(param('essence.longChainBonus') * PERCENT),
        };
        case 'biggerFlask': return { add: nice(param('research.biggerFlask.sizeAdd')) };
        case 'targetedRefill': return { mult: nice(param('research.targetedRefill.prefMult')) };
        case 'purification': return { rate: nice(param('research.purification.rate') * SECONDS_PER_MINUTE) };
        case 'selectiveHarvest': return { percent: nice(param('research.selectiveHarvest.theta') * PERCENT) };
        default: return {};
    }
}
