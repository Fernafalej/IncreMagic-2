/**
 * RuneFormulas — ALLE Formeln der Runenschmiede (Owner: rune-dev, Leitprinzip BOARD_SPEC §0).
 *
 * Regeln: benannte, reine Funktionen; Zahlen nur über param('rune.…') (Werte in RuneBalance.ts).
 *
 * Übersicht (Startwerte in Klammern):
 *  strategyIndex()            = round(rune.strategy), begrenzt auf 0..1        (1 = B)
 *  outputCount()              = max(1, round(rune.output.count))               (1)
 *  distillateValue(tier)      = tierValue(tier) aus BoardFormulas = mergeCount^(tier−1)   (Stufe 2 = 3)
 *  inputValue(input)          = Σ count · distillateValue(tier)
 *  — A Dreiklang —
 *  triadPerEssence()          = max(1, round(rune.triad.perEssence))           (1)
 *  triadTier(tiers)           = min(tiers)
 *  triadWastedValue(tiers)    = perEssence · Σ (value(tier_i) − value(min))
 *  triadQuality(tiers)        = 1 − wasted / total                              (1 bei gleichen Stufen)
 *  triadTaint(tiers)          = wasted · rune.triad.taintPerWastedValue        (·0.1)
 *  — B Rezept-Verhältnis —
 *  kindRatio(kind)            = { earth, water, fire } aus rune.kind.<kind>.<essenz>
 *  ratioQuality(mix, ratio)   = Σ_e min(mix_e/Σmix, ratio_e/Σratio)            (1 = genau getroffen; 1 − Totalvariation)
 *  ratioMinQuality()          = rune.ratio.minQuality                           (0.5)
 *  runeValue(tier)            = rune.ratio.distillatesPerRune · value(tier)     (Stufe n = 3 · 3^(n−1))
 *  ratioTier(matchedValue)    = größtes n ≥ 1 mit runeValue(n) ≤ matchedValue, sonst 0
 *  ratioTaint(off, excess)    = off · taintPerOffValue + excess · taintPerExcessValue   (·0.1, ·0.1)
 *      off    = total − matched   (Unausgewogenheit)
 *      excess = matched − runeValue(tier)  (Überschuss)
 */
import { param, isParamKey, formulas as boardFormulas } from '../board/index.js';
import type { BaseEssence, ForgeInput } from './RuneTypes.js';
import { BASE_ESSENCES } from './RuneKinds.js';

const STRATEGY_COUNT = 2; // A, B — Anzahl Varianten, keine Balance-Zahl
/** Rechen-Toleranz gegen Gleitkomma-Rundung (keine Balance-Zahl). */
const EPS = 1e-9;

// ── Allgemein ───────────────────────────────────────────────────────

/** 0 = A Dreiklang, 1 = B Rezept-Verhältnis. */
export function strategyIndex(): number {
    const v = Math.round(param('rune.strategy'));
    if (!Number.isFinite(v)) return 0;
    return Math.min(STRATEGY_COUNT - 1, Math.max(0, v));
}

export function outputCount(): number {
    return Math.max(1, Math.round(param('rune.output.count')));
}

/** Wert eines Destillats in Essenzen. */
export function distillateValue(tier: number): number {
    return boardFormulas.tierValue(tier);
}

export function inputValue(input: ForgeInput): number {
    let sum = 0;
    for (const e of input) sum += e.count * distillateValue(e.tier);
    return sum;
}

// ── A Dreiklang ─────────────────────────────────────────────────────

export function triadPerEssence(): number {
    return Math.max(1, Math.round(param('rune.triad.perEssence')));
}

export function triadTier(tiers: number[]): number {
    return Math.min(...tiers);
}

export function triadWastedValue(tiers: number[]): number {
    const base = distillateValue(triadTier(tiers));
    let wasted = 0;
    for (const tier of tiers) wasted += distillateValue(tier) - base;
    return wasted * triadPerEssence();
}

export function triadQuality(tiers: number[]): number {
    let total = 0;
    for (const tier of tiers) total += distillateValue(tier) * triadPerEssence();
    if (total <= 0) return 0;
    return 1 - triadWastedValue(tiers) / total;
}

export function triadTaint(tiers: number[]): number {
    return triadWastedValue(tiers) * param('rune.triad.taintPerWastedValue');
}

// ── B Rezept-Verhältnis ─────────────────────────────────────────────

/** Wunschverhältnis einer Art (fehlender Parameter → 0). */
export function kindRatio(kind: string): Record<BaseEssence, number> {
    const out = {} as Record<BaseEssence, number>;
    for (const e of BASE_ESSENCES) {
        const key = `rune.kind.${kind}.${e}`;
        out[e] = isParamKey(key) ? Math.max(0, param(key)) : 0;
    }
    return out;
}

/**
 * Anteil der Mischung, der zum Verhältnis passt (0..1).
 * ANNAHME(R-14): Güte = 1 − Totalvariation zwischen Mischung (in Essenz-Wert, nicht Stückzahl) und Verhältnis.
 */
export function ratioQuality(mix: Record<BaseEssence, number>, ratio: Record<BaseEssence, number>): number {
    let mixSum = 0;
    let ratioSum = 0;
    for (const e of BASE_ESSENCES) {
        mixSum += mix[e];
        ratioSum += ratio[e];
    }
    if (mixSum <= 0 || ratioSum <= 0) return 0;
    let q = 0;
    for (const e of BASE_ESSENCES) q += Math.min(mix[e] / mixSum, ratio[e] / ratioSum);
    return Math.min(1, q);
}

export function ratioMinQuality(): number {
    return param('rune.ratio.minQuality');
}

/** Wert einer Rune der Stufe tier in Essenzen. */
export function runeValue(tier: number): number {
    return Math.max(0, param('rune.ratio.distillatesPerRune')) * distillateValue(tier);
}

/** Höchste Runen-Stufe, die der passende Wert trägt; 0 = zu wenig. */
export function ratioTier(matchedValue: number): number {
    if (!Number.isFinite(matchedValue) || runeValue(1) <= 0 || matchedValue + EPS < runeValue(1)) return 0;
    let tier = 1;
    while (runeValue(tier + 1) <= matchedValue + EPS && runeValue(tier + 1) > runeValue(tier)) tier++;
    return tier;
}

export function ratioTaint(offValue: number, excessValue: number): number {
    const off = offValue > EPS ? offValue : 0;
    const excess = excessValue > EPS ? excessValue : 0;
    return off * param('rune.ratio.taintPerOffValue') + excess * param('rune.ratio.taintPerExcessValue');
}

// ── Eingabe (gemeinsame Prüfung beider Varianten) ────────────────────

/**
 * Fasst gleiche Destillate (id + Stufe) zusammen und prüft die Eingabe.
 * Liefert entweder die zusammengefasste Liste oder einen i18n-Grund.
 */
export function normalizeInput(input: ForgeInput): { entries: ForgeInput } | { reasonKey: string } {
    const map = new Map<string, { id: string; tier: number; count: number }>();
    for (const e of input) {
        if (!(e.count > 0)) continue;
        if (!Number.isInteger(e.count) || !Number.isInteger(e.tier) || e.tier < 1) return { reasonKey: 'rune.reason.invalid' };
        if (!(BASE_ESSENCES as readonly string[]).includes(e.id)) return { reasonKey: 'rune.reason.badEssence' };
        const key = `${e.id}:${e.tier}`;
        const entry = map.get(key) ?? { id: e.id, tier: e.tier, count: 0 };
        entry.count += e.count;
        map.set(key, entry);
    }
    if (map.size === 0) return { reasonKey: 'rune.reason.empty' };
    return { entries: [...map.values()] };
}
