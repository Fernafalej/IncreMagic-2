/**
 * RuneKinds — Daten der Runenarten (Owner: rune-dev).
 *
 * Neue Art (Variante B) = ID hier eintragen + Verhältnis `rune.kind.<id>.<essenz>` in RuneBalance.ts
 * + Namen `rune.kind.<id>` in src/i18n/modules/runes.*.json (+ optional Form in src/ui/RuneIcons.ts).
 * Die Verhältnisse selbst sind Zahlen und stehen in RuneBalance.ts (änderbar per setModifier).
 */
import type { BaseEssence } from './RuneTypes.js';

/** Grundessenzen in fester Reihenfolge (Anzeige, Verhältnisse). */
export const BASE_ESSENCES: readonly BaseEssence[] = ['earth', 'water', 'fire'];

export function isBaseEssence(id: string): id is BaseEssence {
    return (BASE_ESSENCES as readonly string[]).includes(id);
}

/** Die einzige Art unter Variante A (Dreiklang). */
// ANNAHME(R-10): Unter A heißen alle Runen 'plain' (eigene Art-ID, damit Runen beim Umschalten erhalten bleiben).
export const TRIAD_KIND_ID = 'plain';

/**
 * Arten unter Variante B, Reihenfolge = Vorrang bei Gleichstand der Güte.
 * Spätere Golem-Arten (nur Idee): body → Träger, drive → Läufer, binding → Hüter, growth → Gärtner.
 */
export const RATIO_KIND_IDS: readonly string[] = ['body', 'drive', 'binding', 'growth'];
