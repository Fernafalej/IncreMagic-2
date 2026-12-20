/**
 * RingResources — DATEN der Ringwelt-Ressourcen (Owner: world-dev). Keine Zahlen: die stehen in RingBalance.ts.
 *
 * Je Ressource:
 *  - id          wie im Altbestand (earth, water, wood, stone, reed); Name über t(`ring.res.<id>`)
 *  - profile     Typ des Dichteprofils K(r) (Formel: RingFormulas.density):
 *                  'flat'    K = density
 *                  'linear'  K = density + densitySlope · r
 *                  'river'   K = density + densityRiver · [r im Fluss]
 *  - needs       Abhängigkeiten „bedingt durch anderes“: Nachwuchs-Modifikator M hängt vom Füllstand
 *                einer anderen Ressource im SELBEN Ring ab (Gewicht = param(weightKey)).
 *
 * Neue Ressource = Eintrag hier + Schlüsselsatz `ring.res.<id>.*` in RingBalance.ts + Texte in world.*.json.
 */
import type { RingResourceDef } from './RingTypes.js';

// ANNAHME(W-01): Erste Ressourcenmenge = earth, water, wood, stone, reed (Altbestand-IDs; clay/paper sind Produktion).
export const RING_RESOURCES: readonly RingResourceDef[] = [
    { id: 'earth', profile: 'flat', needs: [] },
    // ANNAHME(W-10): Wasser hat einen Fluss in den Ringen ring.river.from..to (5–7), sonst wenig Grundwasser.
    { id: 'water', profile: 'river', needs: [] },
    // ANNAHME(W-11): Holz wächst überall, Nachwuchs halbiert sich ohne Wasser (M = 0,5 + 0,5 · Füllung Wasser).
    { id: 'wood', profile: 'flat', needs: [{ source: 'water', weightKey: 'ring.res.wood.needs.water' }] },
    // ANNAHME(W-12): Stein nimmt linear nach außen zu und wächst fast nicht nach.
    { id: 'stone', profile: 'linear', needs: [] },
    // ANNAHME(W-13): Schilf hat Kapazität nur im Fluss und wächst nur, so weit dort Wasser steht (M = Füllung Wasser).
    { id: 'reed', profile: 'river', needs: [{ source: 'water', weightKey: 'ring.res.reed.needs.water' }] },
];

const BY_ID = new Map(RING_RESOURCES.map((d) => [d.id, d]));

export function getRingResource(id: string): RingResourceDef | undefined {
    return BY_ID.get(id);
}

export function ringResourceIds(): string[] {
    return RING_RESOURCES.map((d) => d.id);
}

/** Feld eines Ressourcen-Parameters → Schlüssel `ring.res.<id>.<field>`. */
export type RingResField = 'prime' | 'growthMult' | 'epsilon' | 'density' | 'densitySlope' | 'densityRiver';

export function resKey(id: string, field: RingResField): string {
    return `ring.res.${id}.${field}`;
}
