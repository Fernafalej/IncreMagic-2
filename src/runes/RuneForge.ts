/**
 * RuneForge — Runenschmiede (Owner: rune-dev, PHASE2_CONTRACTS §1).
 *
 * strategy()  folgt live param('rune.strategy') (0 = A Dreiklang, 1 = B Rezept-Verhältnis).
 * preview()   Regel der aktiven Variante + Bestandsprüfung im Destillat-Lager.
 * forge()     alles oder nichts: Destillate aus essenceStore.distillates entnehmen, Runen ins Lager,
 *             Taint → taint.add('rune', …) (wird immer gezählt, Sichtbarkeit regelt die UI).
 */
import { essenceStore, taint } from '../board/index.js';
import type { ForgeInput, ForgePreview, ForgeResult, RuneForgeStrategy, RuneKindDef } from './RuneTypes.js';
import { triadStrategy } from './TriadStrategy.js';
import { ratioStrategy } from './RatioStrategy.js';
import { runeStore } from './RuneStore.js';
import { normalizeInput, outputCount, strategyIndex } from './RuneFormulas.js';

/** Index = param('rune.strategy'). Neue Variante = hier anhängen. */
const STRATEGIES: readonly RuneForgeStrategy[] = [triadStrategy, ratioStrategy];

class RuneForgeImpl {
    strategy(): RuneForgeStrategy {
        return STRATEGIES[strategyIndex()];
    }

    kinds(): RuneKindDef[] {
        return this.strategy().kinds();
    }

    /** true, wenn alle Destillate der Eingabe im Lager liegen. */
    hasInput(input: ForgeInput): boolean {
        const norm = normalizeInput(input);
        if ('reasonKey' in norm) return false;
        return norm.entries.every(e => essenceStore.distillates.get(e.id, e.tier) >= e.count);
    }

    preview(input: ForgeInput): ForgePreview {
        const p = this.strategy().preview(input);
        if (p.ok && !this.hasInput(input)) return { ...p, ok: false, reasonKey: 'rune.reason.missing' };
        return p;
    }

    forge(input: ForgeInput): ForgeResult {
        const p = this.preview(input);
        if (!p.ok || p.kind === null) return { ...p, ok: false, produced: 0 };
        const norm = normalizeInput(input);
        if ('reasonKey' in norm) return { ...p, ok: false, reasonKey: norm.reasonKey, produced: 0 };

        for (const e of norm.entries) essenceStore.distillates.add(e.id, e.tier, -e.count);
        const produced = outputCount();
        runeStore.add(p.kind, p.tier, produced);
        if (p.taint > 0) taint.add('rune', p.taint);
        return { ...p, produced };
    }
}

export const runeForge = new RuneForgeImpl();

// Kosten-Abgleich im Runenlager folgt immer der aktiven Variante.
runeStore.setKindMatcher((runeKind, wanted) => runeForge.strategy().kindMatches(runeKind, wanted));
