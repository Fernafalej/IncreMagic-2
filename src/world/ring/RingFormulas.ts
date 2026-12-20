/**
 * RingFormulas — ALLE Formeln der Ringwelt (Owner: world-dev, Leitprinzip BOARD_SPEC §0).
 *
 * Regeln: benannte, reine Funktionen; Zahlen nur über param('ring.…') (RingBalance.ts).
 *
 * Übersicht (Startwerte in Klammern):
 *  ringCount()                 = round(ring.count), mind. 1                         (30)
 *  ringArea(r)                 = π · ((r+1)² − r²) = π · (2r + 1)
 *  inRiver(r)                  = ring.river.from ≤ r ≤ ring.river.to                (5..7)
 *  density(id, r)              = K_k(r) ≥ 0 je Profil:
 *                                  flat   → density
 *                                  linear → density + densitySlope · r
 *                                  river  → density + densityRiver · inRiver(r)
 *  capacity(id, r)             = K_k(r) · A(r)
 *  growthRate(id)              = G · (1/√p_k)^primeGrowth · growthMult_k            (0,05/√p)
 *  seedFraction(id)            = ε_k = max(0, ring.res.<id>.epsilon)                (0,01)
 *  dependencyFactor(w, fill)   = 1 − w + w · fill                                   (Holz: 0,5 + 0,5·Füllung Wasser)
 *  growthModifier(id, fillOf, world) = world · Π_needs dependencyFactor(w, fillOf(source))   = M_k(r)
 *  logisticStep(u, k, ε, h)    = exakte Lösung von du/dt = k·(u+ε)·(1−u) über h Sekunden (u = S/Cap)
 *                                 q = (u+ε)/(1−u) · e^((1+ε)·k·h);  u' = (q − ε)/(1 + q)
 *                                 → unbedingt stabil, auch für große Schritte (Offline)
 *  roundTripTime(r, v)         = 2 · (r + 0,5) / v + ring.harvestTime              (T(r), t_ernte = 2)
 *  harvestable(S, Cap, θ)      = max(0, S − θ · Cap)
 *  effectiveWorkforce(wf)      = { c · carryMult, v · speedMult, clamp(θ + thetaAdd, 0, thetaMax) }
 *  defaultWorkforce(n)         = { n, baseCarry, baseSpeed, baseTheta }
 *  substepPlan(dt)             = { steps = min(ceil(dt / maxStep), maxSteps), h = dt / steps }
 *  smoothRate(prev, inst, dt)  = prev + (inst − prev) · (1 − e^(−dt / ring.rateSmoothing))
 *
 * Ernte (verteilt in RingWorld, je Teilschritt h, Pool = N · h Golem-Sekunden, von innen nach außen):
 *  für r = 0..R−1: max = rest / T(r) · c;  ernte = min(harvestable, max);  S −= ernte;  rest −= ernte / c · T(r)
 */
import { param, isParamKey } from '../../board/Modifiers.js';
import type { Workforce } from '../../golems/workshop/GolemTypes.js';
import { getRingResource, resKey, type RingResField } from './RingResources.js';

/** Liest `ring.res.<id>.<field>`; unbekannte Ressource/Schlüssel → 0. */
export function resParam(id: string, field: RingResField): number {
    const key = resKey(id, field);
    return isParamKey(key) ? param(key) : 0;
}

// ── Geometrie und Dichte ────────────────────────────────────────────

export function ringCount(): number {
    return Math.max(1, Math.round(param('ring.count')));
}

export function ringArea(r: number): number {
    return Math.PI * (2 * r + 1);
}

export function inRiver(r: number): boolean {
    return r >= param('ring.river.from') && r <= param('ring.river.to');
}

export function density(id: string, r: number): number {
    const def = getRingResource(id);
    if (!def) return 0;
    const base = resParam(id, 'density');
    let k: number;
    switch (def.profile) {
        case 'flat':
            k = base;
            break;
        case 'linear':
            k = base + resParam(id, 'densitySlope') * r;
            break;
        case 'river':
            k = base + (inRiver(r) ? resParam(id, 'densityRiver') : 0);
            break;
    }
    return Math.max(0, k);
}

export function capacity(id: string, r: number): number {
    return density(id, r) * ringArea(r);
}

// ── Nachwuchs ───────────────────────────────────────────────────────

export function growthRate(id: string): number {
    const prime = resParam(id, 'prime');
    const primeFactor = prime > 0 ? Math.pow(1 / Math.sqrt(prime), param('ring.primeGrowth')) : 1;
    return Math.max(0, param('ring.growthBase') * primeFactor * resParam(id, 'growthMult'));
}

export function seedFraction(id: string): number {
    return Math.max(0, resParam(id, 'epsilon'));
}

export function dependencyFactor(weight: number, fill: number): number {
    return Math.max(0, 1 - weight + weight * fill);
}

/** M_k(r): `fillOf(source)` liefert S/Cap der Quell-Ressource im selben Ring, `world` = globaler Faktor (WorldMana). */
export function growthModifier(id: string, fillOf: (source: string) => number, world: number): number {
    let m = Math.max(0, world);
    for (const dep of getRingResource(id)?.needs ?? []) {
        m *= dependencyFactor(param(dep.weightKey), fillOf(dep.source));
    }
    return m;
}

/** Exakter logistischer Schritt mit Saat-Term, u = S/Cap ∈ [0, 1]. k = g·M. */
export function logisticStep(u: number, k: number, eps: number, h: number): number {
    const u0 = Math.min(1, Math.max(0, u));
    if (u0 >= 1 || k <= 0 || h <= 0) return u0;
    const q0 = (u0 + eps) / (1 - u0);
    if (q0 <= 0) return u0; // u = 0 und ε = 0: bleibt kahl
    const q = q0 * Math.exp((1 + eps) * k * h);
    if (!Number.isFinite(q)) return 1;
    return Math.min(1, Math.max(0, (q - eps) / (1 + q)));
}

// ── Golems ──────────────────────────────────────────────────────────

export function roundTripTime(r: number, speed: number): number {
    return (2 * (r + 0.5)) / Math.max(Number.MIN_VALUE, speed) + param('ring.harvestTime');
}

export function harvestable(stock: number, cap: number, theta: number): number {
    return Math.max(0, stock - theta * cap);
}

// ANNAHME(W-17): Workforce enthält absolute Werte (c, v, θ); golem-dev bildet sie aus ring.base* × GolemKindDef.stats
//                (Hilfe: defaultWorkforce). Die Ringwelt legt nur noch die welt-weiten Hebel (W-07) darüber.
export function effectiveWorkforce(wf: Workforce): Workforce {
    return {
        count: Math.max(0, wf.count),
        carry: Math.max(0, wf.carry * param('ring.carryMult')),
        speed: Math.max(0, wf.speed * param('ring.speedMult')),
        theta: Math.min(param('ring.thetaMax'), Math.max(0, wf.theta + param('ring.thetaAdd'))),
    };
}

export function defaultWorkforce(count: number): Workforce {
    return {
        count,
        carry: param('ring.baseCarry'),
        speed: param('ring.baseSpeed'),
        theta: param('ring.baseTheta'),
    };
}

// ── Zeit ────────────────────────────────────────────────────────────

export function substepPlan(dt: number): { steps: number; h: number } {
    if (!(dt > 0)) return { steps: 0, h: 0 };
    const maxStep = Math.max(Number.MIN_VALUE, param('ring.maxStep'));
    const maxSteps = Math.max(1, Math.round(param('ring.maxSteps')));
    const steps = Math.max(1, Math.min(Math.ceil(dt / maxStep), maxSteps));
    return { steps, h: dt / steps };
}

export function smoothRate(prev: number, inst: number, dt: number): number {
    const tau = param('ring.rateSmoothing');
    if (!(tau > 0)) return inst;
    return prev + (inst - prev) * (1 - Math.exp(-dt / tau));
}
