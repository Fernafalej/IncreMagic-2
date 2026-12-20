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
    'essence.aetherYield': 0,            // Ertrag pro Äther-Feld (Joker) einer gültigen Kette
    'essence.aetherCleansVoid': 1,       // Reine Äther-Kette: so viele benachbarte Schwarz-Felder werden aufgelöst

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
    'distill.allowAether': 0,            // 1 = Äther darf als Stein nachgefüllt werden, 0 = nein
    'distill.stoneCost': 1,              // Essenzen, die ein nachgefüllter Stein verbraucht
    'distill.refillWeightExponent': 1,   // Nachfüll-Gewicht = Menge ^ Exponent (1 = proportional zur Menge)
    'distill.maxCascadeSteps': 1000,     // Sicherheitsgrenze für Merge-/Nachfüll-Kaskaden pro Aktion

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
