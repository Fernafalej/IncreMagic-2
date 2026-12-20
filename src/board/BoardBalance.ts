/**
 * BoardBalance — ALLE Zahlen des Essenzbretts, der Destillation und des Board-Taints.
 *
 * Leitprinzip (BOARD_SPEC §0): Jede Zahl steht genau hier. Andere Board-Module lesen
 * Werte ausschließlich über `param(key)` aus `Modifiers.ts` — so können Forschung und
 * Upgrades jeden Wert per `setModifier()` verändern, ohne Code anzufassen.
 *
 * Neue Essenzfarbe freischalten = Eintrag in `Essences.ts` + Gewicht `essence.weight.<id>` hier.
 *
 * Weitere Module bringen ihre Zahlen in eigenen Dateien mit (je ein Präfix) und werden unten
 * eingemischt — so bleibt EINE Parameter-Schicht (param/setModifier) für das ganze Spiel:
 *   rune.*      → src/runes/RuneBalance.ts
 *   research.*  → src/research/workshop/ResearchBalance.ts
 *   golem.*     → src/golems/workshop/GolemBalance.ts
 *   ring.*      → src/world/ring/RingBalance.ts
 */
import { RUNE_BALANCE } from '../runes/RuneBalance.js';
import { RESEARCH_BALANCE } from '../research/workshop/ResearchBalance.js';
import { GOLEM_BALANCE } from '../golems/workshop/GolemBalance.js';
import { RING_BALANCE } from '../world/ring/RingBalance.js';

const BOARD_DEFAULTS = {
    // ── Essenzbrett ──────────────────────────────────────────────
    'essence.size': 5,                   // Kantenlänge des Essenzbretts (Felder pro Zeile/Spalte)
    'essence.chainLength': 3,            // Anzahl markierter Felder, ab der eine Kette ausgewertet wird
    'essence.colorYield': 1,             // Ertrag (Essenzen) pro Farbfeld einer gültigen Kette
    // Bestätigt (Dennis, 2026-12-20): Äther wird nur gesammelt, wenn die Kette ganz aus Äther besteht.
    // In einer gemischten Kette nimmt Äther die fehlende Farbe an (Erde + Äther + Wasser → Erde, Feuer, Wasser).
    // ANNAHME(I-15): Bleibt kein Farbe mehr übrig (längere Ketten), zählt der Äther als die erste Farbe der Kette.
    'essence.aetherYield': 1,            // Ertrag pro Äther-Feld einer reinen Äther-Kette
    'essence.jokerFillsMissing': 1,      // 1 = Äther in gemischten Ketten wird zur fehlenden Farbe, 0 = zählt als Äther
    'essence.aetherCleansVoid': 1,
    // ANNAHME(I-11): Ruhe-Bonus — jede gültige Kette seit dem letzten Neu-Mischen erhöht den Ertrag der nächsten
    // um diesen Anteil (0.02 = +2 % je Kette), höchstens bis calmStreakMax Ketten (25 → +50 %). Neu mischen setzt zurück.
    'essence.calmStreakBonus': 0.02,
    'essence.calmStreakMax': 25,       // Reine Äther-Kette: so viele benachbarte Schwarz-Felder werden aufgelöst

    // Lange Ketten (Forschung „Lange Ketten“ erhöht chainLengthExtra)
    'essence.chainLengthExtra': 0,       // so viele Felder darf eine Kette über chainLength hinaus lang sein (0 = genau chainLength)
    // ANNAHME(F-08): Jedes Feld über chainLength hinaus erhöht den Ertrag der ganzen Kette um 50 %.
    'essence.longChainBonus': 0.5,       // Ertrags-Faktor = 1 + (Länge − chainLength) · longChainBonus

    // Kostenloses Neu-Mischen (Forschung „Ruhiges Mischen“ erhöht freeReshuffle)
    'essence.freeReshuffle': 0,          // ≥ 1 = Neu mischen ist alle freeReshuffleCooldown Sekunden einmal ohne Taint möglich
    'essence.freeReshuffleCooldown': 300, // Abklingzeit des kostenlosen Neu-Mischens in Sekunden (5 min, Konzept)

    // Spawn-Gewichte beim Neu-Würfeln (relativ; 0 = erscheint nie)
    'essence.weight.earth': 35,          // Grün / Blatt
    'essence.weight.water': 30,          // Blau / Tropfen
    'essence.weight.fire': 25,           // Rot / Flamme
    'essence.weight.aether': 10,         // Weiß / Stern (Joker)
    'essence.weight.cyan': 0,            // später freischaltbar
    'essence.weight.yellow': 0,          // später freischaltbar
    'essence.weight.pink': 0,            // später freischaltbar

    // ── Destillation (Merge) ─────────────────────────────────────
    'distill.size': 5,                   // Kantenlänge des Destillations-Bretts
    'distill.mergeCount': 3,             // so viele gleiche Steine (Essenz + Stufe) verschmelzen zu einem der Stufe +1
    'distill.minStoreTier': 2,           // Mindeststufe, ab der ein Stein ins Lager darf
    // ANNAHME(I-14): Höherwertige Steine abfüllen ist Forschung („Feines Abfüllen“): zu Beginn nur bis Stufe 2.
    'distill.maxStoreTier': 2,           // Höchststufe, die ins Lager darf (Forschung hebt sie an)
    // ANNAHME(I-13): „Kolben leeren“ verliert nichts: jeder Stein geht mit seinem vollen Essenz-Wert
    // (Stufe 1 = 1 Stein, Stufe 2 = 3 Steine …, je stoneCost Essenzen) in den Vorrat zurück. Schlacke verfällt.
    'distill.flushRefund': 1,            // Anteil des Essenz-Werts, der beim Leeren zurückkommt (0..1)
    'distill.allowAether': 0,            // 1 = Äther darf als Stein nachgefüllt werden, 0 = nein
    'distill.stoneCost': 1,              // Essenzen, die ein nachgefüllter Stein verbraucht
    'distill.refillWeightExponent': 1,   // Nachfüll-Gewicht = Menge ^ Exponent (1 = proportional zur Menge)
    'distill.maxCascadeSteps': 1000,     // Sicherheitsgrenze für Merge-/Nachfüll-Kaskaden pro Aktion
    // Spielmodus der Destillation: 0 = Tauschen (automatisch nachfüllen, Steine tauschen),
    // 1 = Platzieren (Vorschau-Stein aus dem Vorrat, Spieler legt ihn auf ein freies Feld → Schlangen bauen).
    // Bestätigt (Dennis, 2026-12-20): Tauschen bleibt Standard; Platzieren bleibt als Option erhalten.
    'distill.mode': 0,
    'distill.placeAllowSwap': 0,         // 1 = im Platzier-Modus darf zusätzlich getauscht werden
    // ANNAHME(I-12): Schwerkraft in der Destillation (Tausch-Modus): nach einem Merge fallen Steine nach unten,
    // Nachschub kommt von oben → Kombos/Kaskaden wie bei Match-3. 0 = Felder werden an Ort und Stelle gefüllt.
    // Schlacke fällt mit (sie ist ein normaler „Block“).
    'distill.gravity': 1,
    // ANNAHME(I-09): „Ins Lager“ hinterlässt Schlacke auf dem Feld (Abfüllen kostet Platz), 0 = aus.
    'distill.storeLeavesSlag': 1,
    // ANNAHME(I-10): ein Merge löst so viele orthogonal angrenzende Schlacke-Felder auf (0 = nie, nur Kolben leeren).
    'distill.mergeCleansSlag': 1,

    // Nachfüll-Vorliebe je Essenz (Faktor auf das Nachfüll-Gewicht; Forschung „Gezieltes Nachfüllen“ erhöht eine)
    'distill.refillPref.earth': 1,
    'distill.refillPref.water': 1,
    'distill.refillPref.fire': 1,
    'distill.refillPref.aether': 1,
    'distill.refillPref.cyan': 1,
    'distill.refillPref.yellow': 1,
    'distill.refillPref.pink': 1,

    // ── Taint: Essenzbrett ───────────────────────────────────────
    'taint.essence.resetBase': 1,            // Taint pro „Neu mischen“ (Grundwert)
    'taint.essence.resetPerValidChain': 0,   // zusätzlicher Taint pro noch möglicher gültiger Kette
    'taint.essence.resetPerVoidCell': 0,     // zusätzlicher Taint pro Schwarz-Feld beim Neu-Mischen
    'taint.essence.pMax': 0.30,              // maximale Schwarz-Chance (Sättigung)
    'taint.essence.tHalf': 20,               // Taint, bei dem die halbe maximale Schwarz-Chance erreicht ist

    // ── Taint: Destillation ──────────────────────────────────────
    'taint.distill.perWastedEssence': 0.1,   // Taint pro verschwendetem Essenz-Wert beim „Kolben leeren“
    'taint.distill.perSlagCell': 0,          // zusätzlicher Taint pro Schlacke-Feld beim „Kolben leeren“
    'taint.distill.pMax': 0.20,              // maximale Schlacke-Chance (Sättigung)
    'taint.distill.tHalf': 30,               // Taint, bei dem die halbe maximale Schlacke-Chance erreicht ist

    // ── Taint: Erkenntnis (Sichtbarkeit) ─────────────────────────
    // Taint wird IMMER gezählt und wirkt IMMER — dieser Wert steuert nur, wie viel der Spieler davon sieht.
    // 0 = unsichtbar, 1 = Ahnung (nur Gesamt, vage Hinweise), 2 = Zähler (alle Stufen, genaue Kosten),
    // 3 = Wirkung (zusätzlich Riss-/Schlacke-Chance). Forschung erhöht z. B. per {add: 1}.
    'taint.insight': 0,

    // ── Taint: Abbau (Forschung „Reinigung“) ─────────────────────
    'taint.purifyRate': 0,               // Taint-Abbau pro Sekunde auf der gewählten Stufe (0 = kein Abbau)

    // ── Taint: Anteil am Gesamt-Taint ────────────────────────────
    'taint.totalShare.essence': 1.0,     // Anteil des Essenzbrett-Taints, der in den Gesamt-Taint fließt
    'taint.totalShare.distill': 1.0,     // Anteil des Destillations-Taints
    'taint.totalShare.rune': 1.0,        // Anteil des Runen-Taints
};

const BALANCE_DEFAULTS = {
    ...BOARD_DEFAULTS,
    ...RUNE_BALANCE,
    ...RESEARCH_BALANCE,
    ...GOLEM_BALANCE,
    ...RING_BALANCE,
};

/** Flacher Parameter-Schlüssel, z. B. 'essence.size' oder 'essence.weight.fire'. */
export type ParamKey = keyof typeof BALANCE_DEFAULTS;

/** Grundwerte aller Parameter. Nur über `param(key)` lesen, nie direkt! */
export const BALANCE: Readonly<Record<ParamKey, number>> = BALANCE_DEFAULTS;
