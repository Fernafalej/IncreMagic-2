/**
 * RatioStrategy — Variante B „Rezept-Verhältnis“ (Owner: rune-dev).
 *
 * Destillate in der Waagschale ergeben eine Mischung (Essenz-Wert je Grundessenz).
 * Die Art mit der höchsten Güte (Nähe zum Wunschverhältnis) gewinnt; Güte < ratioMinQuality() → keine Rune.
 * Stufe aus dem passenden Wert (ratioTier); Unausgewogenheit und Überschuss → Taint 'rune'.
 * Formeln: RuneFormulas.ts, Verhältnisse: RuneBalance.ts, Arten: RuneKinds.ts.
 */
import type { BaseEssence, ForgeInput, ForgePreview, RuneForgeStrategy, RuneKindDef } from './RuneTypes.js';
import { BASE_ESSENCES, RATIO_KIND_IDS } from './RuneKinds.js';
import * as f from './RuneFormulas.js';

function fail(reasonKey: string, kind: string | null = null, quality = 0): ForgePreview {
    return { ok: false, kind, tier: 0, quality, taint: 0, reasonKey };
}

/** Essenz-Wert je Grundessenz. */
function mixOf(input: ForgeInput): Record<BaseEssence, number> {
    const mix = {} as Record<BaseEssence, number>;
    for (const e of BASE_ESSENCES) mix[e] = 0;
    for (const e of input) mix[e.id as BaseEssence] += e.count * f.distillateValue(e.tier);
    return mix;
}

export const ratioStrategy: RuneForgeStrategy = {
    id: 'ratio',

    kinds(): RuneKindDef[] {
        return RATIO_KIND_IDS.map(id => ({ id, ratio: f.kindRatio(id) }));
    },

    preview(input: ForgeInput): ForgePreview {
        const norm = f.normalizeInput(input);
        if ('reasonKey' in norm) return fail(norm.reasonKey);
        const mix = mixOf(norm.entries);

        // ANNAHME(R-15): Es gewinnt die Art mit der höchsten Güte; bei Gleichstand die zuerst gelistete (RuneKinds.ts).
        let bestKind: string | null = null;
        let bestQuality = -1;
        for (const kind of RATIO_KIND_IDS) {
            const q = f.ratioQuality(mix, f.kindRatio(kind));
            if (q > bestQuality) {
                bestQuality = q;
                bestKind = kind;
            }
        }
        if (bestKind === null || bestQuality < f.ratioMinQuality()) return fail('rune.reason.tooFar', bestKind, Math.max(0, bestQuality));

        const total = f.inputValue(norm.entries);
        const matched = total * bestQuality;
        const tier = f.ratioTier(matched);
        if (tier < 1) return fail('rune.reason.tooLittle', bestKind, bestQuality);

        return {
            ok: true,
            kind: bestKind,
            tier,
            quality: bestQuality,
            taint: f.ratioTaint(total - matched, matched - f.runeValue(tier)),
        };
    },

    kindMatches(runeKind: string, wantedKind: string | undefined): boolean {
        return wantedKind === undefined || runeKind === wantedKind;
    },
};
