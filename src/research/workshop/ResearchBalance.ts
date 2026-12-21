/**
 * ResearchBalance — alle Zahlen der Werkstatt-Forschung (Owner: research-dev).
 * Wird in BoardBalance.ts eingemischt; lesen nur über param('research.…').
 * Schlüssel immer mit Präfix 'research.' (Kosten, Wirkungsstärken).
 *
 * Kosten je Forschung <id>:
 *   research.<id>.cost.any       Runen beliebiger Art
 *   research.<id>.cost.<art>     Runen einer Art (body, drive, binding, growth; unter Variante A zahlt jede Rune)
 *   research.<id>.minTier        Mindeststufe aller Kosten-Runen dieser Forschung
 * Fehlende oder 0-Einträge kosten nichts. Neue Kosten-Art = Schlüssel hier (Arten aus RuneKinds.ts).
 * Abklingzeiten/Raten der Board-Mechaniken stehen als essence.*, distill.*, taint.* in BoardBalance.ts;
 * hier steht nur, wie stark eine Forschung sie verändert.
 */
// ANNAHME(F-01): Alle Kosten unten sind geraten (kleine Zahlen Stufe-1-Runen, damit die ersten Runen sofort wirken).
// ANNAHME(F-02): Zuordnung der Runenarten zu Forschungen (Körper → Kolben/Golem, Antrieb → Nachfüllen/Pforte,
// Bindung → Ketten/Erkenntnis/Reinigung, Wachstum → Sieb/Ernte) ist geraten.
export const RESEARCH_BALANCE = {
    // ── Ruhiges Mischen (Essenzbrett) ────────────────────────────
    'research.calmMix.cost.any': 2,
    'research.calmMix.minTier': 1,
    'research.calmMix.freeReshuffle': 1,          // + auf essence.freeReshuffle (≥ 1 = kostenloses Neu-Mischen an)

    // ── Sieb (Essenzbrett) ───────────────────────────────────────
    'research.sieve.cost.growth': 2,
    'research.sieve.minTier': 1,
    // ANNAHME(F-04): Sieb verdoppelt das Spawn-Gewicht der gewählten Farbe (statt freier Schieberegler).
    'research.sieve.weightMult': 2,               // × auf essence.weight.<gewählte Farbe>

    // ── Lange Ketten (Essenzbrett) ───────────────────────────────
    'research.longChains.cost.binding': 3,
    'research.longChains.minTier': 1,
    'research.longChains.extra': 1,               // + auf essence.chainLengthExtra (Ketten bis 3 + 1 = 4)

    // ── Größerer Kolben (Destillation) ───────────────────────────
    'research.biggerFlask.cost.body': 3,
    'research.biggerFlask.minTier': 1,
    'research.biggerFlask.sizeAdd': 1,            // + auf distill.size (eine Reihe und Spalte mehr)

    // ── Gezieltes Nachfüllen (Destillation) ──────────────────────
    'research.targetedRefill.cost.drive': 2,
    'research.targetedRefill.minTier': 1,
    // ANNAHME(F-05): Die gewählte Essenz wird mit dreifachem Gewicht nachgelegt.
    'research.targetedRefill.prefMult': 3,        // × auf distill.refillPref.<gewählte Essenz>

    // ── Feines Abfüllen (Destillation) ───────────────────────────
    // ANNAHME(I-14): Kosten geraten; die Forschung hebt die Lager-Höchststufe so weit an, dass jede Stufe abgefüllt werden darf.
    'research.fineStore.cost.body': 2,
    'research.fineStore.cost.binding': 1,
    'research.fineStore.minTier': 1,
    'research.fineStore.tierAdd': 98,             // + auf distill.maxStoreTier (2 + 98 = praktisch unbegrenzt)

    // ── Reinigung (Taint) ────────────────────────────────────────
    'research.purification.cost.binding': 2,
    'research.purification.cost.growth': 2,
    'research.purification.minTier': 1,
    // ANNAHME(F-10): Abbau 0,01 Taint/s (36 je Stunde) auf der gewählten Stufe; Runen nur einmalig beim Erforschen.
    'research.purification.rate': 0.01,           // + auf taint.purifyRate

    // ── Erkenntnis I–III (Taint-Sichtbarkeit, BOARD_SPEC §5.1) ───
    'research.insight1.cost.any': 1,
    'research.insight1.minTier': 1,
    'research.insight1.add': 1,                   // + auf taint.insight
    'research.insight2.cost.binding': 2,
    'research.insight2.minTier': 1,
    'research.insight2.add': 1,
    'research.insight3.cost.binding': 3,
    'research.insight3.minTier': 1,
    'research.insight3.add': 1,

    // ── Golemkunst (Freischaltung, Flag 'golems') ────────────────
    'research.golemcraft.cost.body': 2,
    'research.golemcraft.cost.drive': 1,
    'research.golemcraft.minTier': 1,

    // ── Pforte (Freischaltung, Flag 'gate') ──────────────────────
    'research.gate.cost.drive': 2,
    'research.gate.cost.binding': 2,
    'research.gate.minTier': 1,

    // ── Selektive Ernte (Ringwelt) ───────────────────────────────
    'research.selectiveHarvest.cost.growth': 3,
    'research.selectiveHarvest.minTier': 1,
    'research.selectiveHarvest.theta': 0.5,       // + auf ring.thetaAdd (Schonungsgrenze θ, Konzept-Beispiel)
};
