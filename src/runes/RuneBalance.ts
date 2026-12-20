/**
 * RuneBalance — alle Zahlen der Runenschmiede (Owner: rune-dev).
 * Wird in BoardBalance.ts eingemischt; lesen nur über param('rune.…').
 * Schlüssel immer mit Präfix 'rune.'.
 */
export const RUNE_BALANCE = {
    // Welche Schmiede-Variante aktiv ist: 0 = A Dreiklang, 1 = B Rezept-Verhältnis.
    // ANNAHME(R-01): B als Standard (Empfehlung aus dem Konzept, von Dennis noch nicht entschieden).
    'rune.strategy': 1,
};
