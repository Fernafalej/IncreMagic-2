/**
 * GolemKinds — DATEN der Golem-Arten (Owner: golem-dev). Keine Zahlen: die stehen in GolemBalance.ts.
 *
 * Welche Arten baubar sind, folgt live der Runen-Variante (runeForge.strategy()/kinds()):
 *   A 'triad' (eine Runenart)  → nur Lehmgolem, Kosten golem.triad.runes beliebige Runen.
 *   B 'ratio' (Runenarten)     → alle Arten, deren Rezept nur Runenarten aus runeForge.kinds() braucht.
 * Rezept-Anzahlen: golem.kind.<golem>.rune.<runenart>; Werte: golem.kind.<golem>.{speed,carry,care,regrowth}.
 *
 * Neue Art = ID hier eintragen + Schlüsselsatz golem.kind.<id>.* in GolemBalance.ts + Name golem.kind.<id>
 * in src/i18n/modules/golems.*.json.
 */
import { runeForge } from '../../runes/index.js';
import type { GolemKindDef } from './GolemTypes.js';
import { kindCost, kindMaterial, kindStats } from './GolemFormulas.js';

/** Alle bekannten Arten (Reihenfolge = Anzeige). Lehmgolem zuerst: gibt es in beiden Varianten. */
// ANNAHME(G-01): Fünf Arten — Lehmgolem (ausgewogen), Läufer (Tempo v), Träger (Tragkraft c),
//               Hüter (schonende Ernte θ), Gärtner (Nachwuchs). Zuordnung Runenart → Art laut Rezepten in GolemBalance.
export const GOLEM_KIND_IDS: readonly string[] = ['clay', 'runner', 'carrier', 'warden', 'gardener'];

/** Einzige Art unter Variante A. */
export const BASIC_GOLEM_KIND = 'clay';

export function isGolemKind(id: string): boolean {
    return GOLEM_KIND_IDS.includes(id);
}

/** Vollständige Beschreibung einer Art unter der aktiven Runen-Variante (auch für Arten, die gerade nicht baubar sind). */
export function golemKindDef(id: string): GolemKindDef {
    return { id, cost: kindCost(id, runeForge.strategy().id === 'triad'), material: kindMaterial(), stats: kindStats(id) };
}

/** Unter der aktiven Runen-Variante baubare Arten. */
export function availableGolemKinds(): GolemKindDef[] {
    if (runeForge.strategy().id === 'triad') return [golemKindDef(BASIC_GOLEM_KIND)];
    const runeKinds = new Set(runeForge.kinds().map(k => k.id));
    return GOLEM_KIND_IDS
        .map(golemKindDef)
        .filter(def => def.cost.length > 0 && def.cost.every(c => c.kind === undefined || runeKinds.has(c.kind)));
}
