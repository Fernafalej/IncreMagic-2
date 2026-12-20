/**
 * TriadStrategy — Variante A „Dreiklang“ (Owner: rune-dev).
 *
 * Je triadPerEssence() Destillate Erde, Wasser, Feuer (je Essenz genau eine Stufe) → outputCount() Runen
 * der Art 'plain' auf der niedrigsten Stufe. Stufen-Differenz = Verschwendung → Taint 'rune'.
 * Unter A passt bei Kosten jede Art (kindMatches → true). Formeln: RuneFormulas.ts.
 */
import type { ForgeInput, ForgePreview, RuneForgeStrategy, RuneKindDef } from './RuneTypes.js';
import { BASE_ESSENCES, TRIAD_KIND_ID } from './RuneKinds.js';
import * as f from './RuneFormulas.js';

function fail(reasonKey: string): ForgePreview {
    return { ok: false, kind: null, tier: 0, quality: 0, taint: 0, reasonKey };
}

export const triadStrategy: RuneForgeStrategy = {
    id: 'triad',

    kinds(): RuneKindDef[] {
        return [{ id: TRIAD_KIND_ID }];
    },

    preview(input: ForgeInput): ForgePreview {
        const norm = f.normalizeInput(input);
        if ('reasonKey' in norm) return fail(norm.reasonKey);
        const need = f.triadPerEssence();
        const tiers: number[] = [];
        for (const essence of BASE_ESSENCES) {
            const entries = norm.entries.filter(e => e.id === essence);
            // ANNAHME(R-11): Je Essenz nur eine Stufe und genau die nötige Anzahl — sonst keine Rune (kein Teil-Verbrauch).
            if (entries.length !== 1 || entries[0].count !== need) return fail('rune.reason.triadShape');
            tiers.push(entries[0].tier);
        }
        return {
            ok: true,
            kind: TRIAD_KIND_ID,
            tier: f.triadTier(tiers),
            quality: f.triadQuality(tiers),
            taint: f.triadTaint(tiers),
        };
    },

    kindMatches(): boolean {
        return true;
    },
};
