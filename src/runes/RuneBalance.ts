/**
 * RuneBalance — alle Zahlen der Runenschmiede (Owner: rune-dev).
 * Wird in BoardBalance.ts eingemischt; lesen nur über param('rune.…').
 * Schlüssel immer mit Präfix 'rune.'. Formeln dazu: RuneFormulas.ts.
 *
 * Werte von Destillaten werden in Essenzen gemessen: tierValue(n) = mergeCount^(n−1) (BoardFormulas).
 */
export const RUNE_BALANCE = {
    // Welche Schmiede-Variante aktiv ist: 0 = A Dreiklang, 1 = B Rezept-Verhältnis.
    // ANNAHME(R-01): B als Standard (Empfehlung aus dem Konzept, von Dennis noch nicht entschieden).
    'rune.strategy': 1,

    // ── Allgemein ────────────────────────────────────────────────
    // ANNAHME(R-02): Ein Schmiedevorgang ergibt genau 1 Rune (keine Stapel-Schmiede).
    'rune.output.count': 1,              // Runen pro Schmiedevorgang

    // ── A Dreiklang ──────────────────────────────────────────────
    // ANNAHME(R-03): Je Rune genau 1 Destillat pro Grundessenz (Erde, Wasser, Feuer).
    'rune.triad.perEssence': 1,          // Destillate je Grundessenz pro Rune
    // ANNAHME(R-04): Stufen-Differenz wird in Essenz-Wert gemessen: Σ (tierValue(Stufe) − tierValue(niedrigste)),
    // Taint = Differenz · dieser Faktor (gleicher Faktor wie taint.distill.perWastedEssence).
    'rune.triad.taintPerWastedValue': 0.1,

    // ── B Rezept-Verhältnis ──────────────────────────────────────
    // ANNAHME(R-05): Eine Rune der Stufe n ist so viel wert wie 3 Destillate der Stufe n
    // (Wert = distillatesPerRune · tierValue(n)) — gleiche Menge wie beim Dreiklang.
    'rune.ratio.distillatesPerRune': 3,
    // ANNAHME(R-06): Unter dieser Güte (Anteil der Mischung, der zum Verhältnis passt) entsteht keine Rune.
    'rune.ratio.minQuality': 0.5,
    // ANNAHME(R-07): Taint pro Essenz-Wert, der nicht zum Verhältnis passt (Unausgewogenheit).
    'rune.ratio.taintPerOffValue': 0.1,
    // ANNAHME(R-08): Auch passender Überschuss über den Runenwert hinaus ist Verschwendung → Taint pro Essenz-Wert.
    'rune.ratio.taintPerExcessValue': 0.1,

    // ── B: Wunschverhältnisse Erde : Wasser : Feuer je Runenart (Arten-Liste in RuneKinds.ts) ──
    // ANNAHME(R-09): Vier Arten mit diesen Verhältnissen (nur Körper 2:1:0 stammt aus dem Konzept).
    'rune.kind.body.earth': 2,           // Körper — später Träger
    'rune.kind.body.water': 1,
    'rune.kind.body.fire': 0,
    'rune.kind.drive.earth': 0,          // Antrieb — später Läufer
    'rune.kind.drive.water': 1,
    'rune.kind.drive.fire': 2,
    'rune.kind.binding.earth': 1,        // Bindung — später Hüter
    'rune.kind.binding.water': 1,
    'rune.kind.binding.fire': 1,
    'rune.kind.growth.earth': 1,         // Wachstum — später Gärtner
    'rune.kind.growth.water': 2,
    'rune.kind.growth.fire': 0,
};
