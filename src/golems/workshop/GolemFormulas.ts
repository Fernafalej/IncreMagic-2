/**
 * GolemFormulas — ALLE Formeln der Werkstatt-Golems (Owner: golem-dev, PHASE2_CONTRACTS §0).
 * Parameter nur über param(key) (Zahlen in GolemBalance.ts). Formel ändern = nur hier.
 *
 * Übersicht (Startwerte in Klammern):
 *  essenceInterval()            = golem.essence.interval, mind. ε                 (10 s je Kette und Golem)
 *  chainsPerSecond(n)           = n / essenceInterval()                           (1 Golem → 0,1/s = 6/min)
 *  essenceProgress(p, dt, n)    = p + dt · chainsPerSecond(n)                     (fällige Ketten)
 *  maxChainsPerTick()           = floor(golem.essence.maxChainsPerTick)           (200)
 *  maxPending()                 = max(0, golem.essence.maxPending)                (1)
 *  costMinTier()                = max(1, round(golem.cost.minTier))               (1)
 *  kindCost(id, triad)          = A: [golem.triad.runes × beliebig]; B: je Runenart golem.kind.<id>.rune.<art>
 *  kindMaterial()               = { clay|wood|reed: golem.material.<m> } (nur > 0)  (leer)
 *  materialNeeded(gateOpen)     = golem.material.needsGate < 1 oder gateOpen
 *  kindStats(id)                = golem.kind.<id>.{speed, carry, care, regrowth}
 *  aggregateWorkforce(groups)   = { n = Σn_k,
 *                                   c = baseCarry · Σ n_k·carry_k / n          (arithm. Mittel),
 *                                   v = baseSpeed · n / Σ (n_k / speed_k)      (harmon. Mittel = gleiche Laufzeit),
 *                                   θ = baseTheta + Σ n_k·care_k / n }         (arithm. Mittel)
 *  regrowthFactor(groups)       = max(0, 1 + Σ n_k · (regrowth_k − 1))          (je Gärtner +5 %)
 *  worldSlot(id) / parseSlot(s) = 'world:<id>' ↔ { task, resourceId }
 */
import { param, isParamKey } from '../../board/index.js';
import { RATIO_KIND_IDS } from '../../runes/index.js';
import type { RuneCost } from '../../runes/index.js';
import type { GolemKindDef, GolemSlot, GolemTask, Workforce, WorldSlot } from './GolemTypes.js';

/** Material-IDs der Golem-Kosten (Schlüssel golem.material.<id>). */
export const GOLEM_MATERIALS: readonly string[] = ['clay', 'wood', 'reed'];

/** Liest einen dynamischen Schlüssel; fehlt er, gilt `fallback`. */
function dyn(key: string, fallback: number): number {
    return isParamKey(key) ? param(key) : fallback;
}

// ── Werkstatt ───────────────────────────────────────────────────────

export function essenceInterval(): number {
    return Math.max(Number.MIN_VALUE, param('golem.essence.interval'));
}

export function chainsPerSecond(golems: number): number {
    return Math.max(0, golems) / essenceInterval();
}

export function essenceProgress(progress: number, dt: number, golems: number): number {
    if (!(dt > 0)) return progress;
    return progress + dt * chainsPerSecond(golems);
}

export function maxChainsPerTick(): number {
    return Math.max(0, Math.floor(param('golem.essence.maxChainsPerTick')));
}

export function maxPending(): number {
    return Math.max(0, param('golem.essence.maxPending'));
}

// ── Kosten ──────────────────────────────────────────────────────────

export function costMinTier(): number {
    return Math.max(1, Math.round(param('golem.cost.minTier')));
}

export function kindCost(id: string, triad: boolean): RuneCost {
    const minTier = costMinTier();
    if (triad) {
        const count = Math.max(0, Math.round(param('golem.triad.runes')));
        return count > 0 ? [{ count, minTier }] : [];
    }
    const cost: RuneCost = [];
    for (const rune of RATIO_KIND_IDS) {
        const count = Math.max(0, Math.round(dyn(`golem.kind.${id}.rune.${rune}`, 0)));
        if (count > 0) cost.push({ kind: rune, count, minTier });
    }
    return cost;
}

export function kindMaterial(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const m of GOLEM_MATERIALS) {
        const n = Math.max(0, dyn(`golem.material.${m}`, 0));
        if (n > 0) out[m] = n;
    }
    return out;
}

export function materialNeeded(gateOpen: boolean): boolean {
    return param('golem.material.needsGate') < 1 || gateOpen;
}

export function kindStats(id: string): GolemKindDef['stats'] {
    return {
        speed: Math.max(0, dyn(`golem.kind.${id}.speed`, 1)),
        carry: Math.max(0, dyn(`golem.kind.${id}.carry`, 1)),
        care: dyn(`golem.kind.${id}.care`, 0),
        regrowth: dyn(`golem.kind.${id}.regrowth`, 1),
    };
}

// ── Ringwelt ────────────────────────────────────────────────────────

export interface GolemGroup {
    count: number;
    stats: GolemKindDef['stats'];
}

// ANNAHME(G-09): Gemischte Arten auf einer Ressource → eine Workforce: Tragkraft und Schonung arithmetisch gemittelt,
//               Tempo harmonisch gemittelt (gleiche Gesamt-Laufzeit). Die Ringwelt kennt nur gleiche Golems.
export function aggregateWorkforce(groups: GolemGroup[]): Workforce | null {
    let n = 0;
    let carry = 0;
    let care = 0;
    let slowness = 0;
    for (const g of groups) {
        if (!(g.count > 0)) continue;
        n += g.count;
        carry += g.count * g.stats.carry;
        care += g.count * g.stats.care;
        slowness += g.count / Math.max(Number.MIN_VALUE, g.stats.speed);
    }
    if (n <= 0) return null;
    return {
        count: n,
        carry: param('ring.baseCarry') * (carry / n),
        speed: param('ring.baseSpeed') * (n / slowness),
        theta: param('ring.baseTheta') + care / n,
    };
}

// ANNAHME(G-10): Nachwuchs wirkt additiv je Golem (1 + Σ n·(regrowth − 1)) als Modifikator auf ring.res.<id>.growthMult
//               (Quelle 'golem.regrowth'), da Workforce kein Nachwuchs-Feld hat.
export function regrowthFactor(groups: GolemGroup[]): number {
    let f = 1;
    for (const g of groups) if (g.count > 0) f += g.count * (g.stats.regrowth - 1);
    return Math.max(0, f);
}

// ── Plätze ──────────────────────────────────────────────────────────

export function worldSlot(resourceId: string): WorldSlot {
    return `world:${resourceId}`;
}

export function parseSlot(slot: GolemSlot): { task: GolemTask; resourceId?: string } | null {
    if (slot === 'idle' || slot === 'essence') return { task: slot };
    if (typeof slot === 'string' && slot.startsWith('world:') && slot.length > 'world:'.length) {
        return { task: 'world', resourceId: slot.slice('world:'.length) };
    }
    return null;
}
