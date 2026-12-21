/**
 * UiTiming — alle Zeiten der Brett-Animationen an einer Stelle (reine Darstellung, keine Spielwerte).
 * Bei „prefers-reduced-motion“ schaltet das CSS die Animationen ab.
 */
export const UI_TIMING = {
    /** Dauer: neuer Stein fällt in ein freies Feld (ms). */
    dropMs: 320,
    /** Abstand zwischen zwei nachfallenden Steinen, damit das Auffüllen nacheinander sichtbar ist (ms). */
    dropStaggerMs: 90,
    /** Höchstens so viele Stufen gestaffelt; danach fallen die restlichen gleichzeitig. */
    dropStaggerMax: 12,
    /** Dauer: Verschmelzen (neuer Stein höherer Stufe leuchtet auf) (ms). */
    mergeMs: 650,
    /** Flug der verschmelzenden Steine zum Zielfeld (ms). */
    mergeFlyMs: 420,
    /** Abstand zwischen zwei Merges einer Kaskade (ms) — jede Stufe einzeln sichtbar. */
    mergeStepMs: 700,
    /** Dauer: zwei Steine tauschen die Plätze (ms). */
    swapMs: 200,
    /** Dauer: Ein-/Ausblenden eines Steins (ms). */
    fadeMs: 180,
    /** Dauer: neuer Stein nach dem Verschmelzen „ploppt“ auf (ms). */
    popMs: 320,
    /** Grunddauer: Steine fallen nach unten (Schwerkraft) (ms). */
    fallMs: 240,
    /** Zusätzliche Falldauer je Reihe (ms). */
    fallRowMs: 70,
    /** Verzögerung nach dem letzten Merge, bevor nachgefüllt wird (ms). */
    refillAfterMergeMs: 380,
};
