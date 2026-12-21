/**
 * BoardFormulas — ALLE Formeln von Essenzbrett, Destillation und Board-Taint (BOARD_SPEC §0).
 *
 * Regeln:
 *  - Jede Formel ist eine benannte Funktion. Parameter nur über `param(key)` (nie BALANCE direkt).
 *  - Formel ändern = nur hier die Funktion anpassen. Zahlen ändern = BoardBalance.ts.
 *
 * Übersicht (Startwerte in Klammern):
 *  essenceBoardSize()        = round(essence.size)                      (5)
 *  distillBoardSize()        = round(distill.size)                      (5)
 *  chainLength()             = round(essence.chainLength)               (3)
 *  chainLengthMax()          = chainLength + max(0, round(essence.chainLengthExtra))   (3; „Lange Ketten“ → 4)
 *  calmStreakFactor(n)       = 1 + min(n, essence.calmStreakMax) · essence.calmStreakBonus   (n = 10 → 1.2)
 *  chainYieldFactor(len)     = 1 + max(0, len − chainLength) · essence.longChainBonus  (Länge 4 → 1.5)
 *  freeReshuffleEnabled()    = essence.freeReshuffle ≥ 1                (nein; „Ruhiges Mischen“ → ja)
 *  freeReshuffleCooldown()   = max(0, essence.freeReshuffleCooldown)    (300 s)
 *  mergeCount()              = round(distill.mergeCount), mind. 2        (3)
 *  minStoreTier()            = round(distill.minStoreTier)              (2)
 *  maxStoreTier()            = round(distill.maxStoreTier)              (2; Forschung „Feines Abfüllen“ → alle)
 *  canStoreTier(tier)        = minStoreTier ≤ tier ≤ maxStoreTier
 *  flushRefund(tier)         = tierValue(tier) · stoneCost · clamp(distill.flushRefund, 0, 1)   (Essenzen zurück)
 *  aetherAllowedInDistill()  = distill.allowAether ≥ 1                  (nein)
 *  aetherCleansVoidCount()   = floor(essence.aetherCleansVoid)          (1)
 *  yieldFor(id)              = aetherYield für Joker, sonst colorYield  (1 / 1)
 *  chainYieldIds(chain)      = reine Joker-Kette → unverändert; sonst Joker → fehlende Farben (jokerFillsMissing)
 *  spawnWeight(id)           = essence.weight.<id>                      (35/30/25/10)
 *  saturating(T, pMax, tH)   = pMax · T / (T + tH)       — gemeinsame Sättigungsform
 *  blackChance(T)            = saturating(T, taint.essence.pMax, taint.essence.tHalf)   (0.30 / 20)
 *  slagChance(T)             = saturating(T, taint.distill.pMax, taint.distill.tHalf)   (0.20 / 30)
 *  essenceResetTaint(ctx)    = resetBase + resetPerValidChain · validChainsLeft
 *                              + resetPerVoidCell · voidCells           (1 + 0 + 0)
 *  distillFlushTaint(ctx)    = wastedValue · perWastedEssence + slagCells · perSlagCell   (·0.1, ·0)
 *  totalShare(stage)         = taint.totalShare.<stage>                 (1.0)
 *  taintInsight()            = floor(taint.insight), begrenzt auf 0..3  (0 = Taint unsichtbar)
 *  refillWeight(amount)      = amount ^ distill.refillWeightExponent    (amount)
 *  refillPreference(id)      = max(0, distill.refillPref.<id>)          (1; „Gezieltes Nachfüllen“ → ·Faktor)
 *  purifyRate()              = max(0, taint.purifyRate)                 (0 /s; „Reinigung“ → > 0)
 *  stoneCost()               = distill.stoneCost                        (1)
 *  tierValue(tier)           = mergeCount ^ (tier − 1)                  (Stufe 2 = 3 Essenzen)
 *  maxCascadeSteps()         = round(distill.maxCascadeSteps)
 *  distillPlaceMode()        = distill.mode ≥ 1                         (ja: Platzieren)
 *  distillSwapAllowed()      = !placeMode || distill.placeAllowSwap ≥ 1 (nein im Platzier-Modus)
 *  distillGravity()          = distill.gravity ≥ 1 und nicht Platzier-Modus  (ja)
 *  storeLeavesSlag()         = distill.storeLeavesSlag ≥ 1              (ja)
 *  mergeCleansSlagCount()    = floor(distill.mergeCleansSlag)           (1)
 *
 * Zufall: alle Zufallsentscheidungen laufen über `boardRandom()`; für Tests per `setBoardRng()` ersetzbar.
 */
import { param, isParamKey } from './Modifiers.js';
import { collectibleEssences, getEssence } from './Essences.js';

// ── Zufall (injizierbar) ────────────────────────────────────────────

export type Rng = () => number;
let rng: Rng = Math.random;

/** Ersetzt die Zufallsquelle (z. B. Seed-PRNG in Tests). Ohne Argument → Math.random. */
export function setBoardRng(fn?: Rng): void {
    rng = fn ?? Math.random;
}

/** Zufallszahl in [0, 1). */
export function boardRandom(): number {
    return rng();
}

/** Gewichtete Auswahl; Einträge mit Gewicht ≤ 0 werden ignoriert. null, wenn nichts wählbar. */
export function pickWeighted<T>(entries: { item: T; weight: number }[]): T | null {
    let sum = 0;
    for (const e of entries) if (e.weight > 0) sum += e.weight;
    if (sum <= 0) return null;
    let roll = boardRandom() * sum;
    let last: T | null = null;
    for (const e of entries) {
        if (e.weight <= 0) continue;
        last = e.item;
        roll -= e.weight;
        if (roll < 0) return e.item;
    }
    return last; // Rundungsfehler-Absicherung
}

// ── Größen und Zähler ───────────────────────────────────────────────

export function essenceBoardSize(): number {
    return Math.max(1, Math.round(param('essence.size')));
}

export function distillBoardSize(): number {
    return Math.max(1, Math.round(param('distill.size')));
}

export function chainLength(): number {
    return Math.max(1, Math.round(param('essence.chainLength')));
}

/** Längste erlaubte Kette (≥ chainLength). */
export function chainLengthMax(): number {
    return chainLength() + Math.max(0, Math.round(param('essence.chainLengthExtra')));
}

/** Ertrags-Faktor einer gültigen Kette der Länge len (Bonus für lange Ketten). */
export function chainYieldFactor(len: number): number {
    return 1 + Math.max(0, len - chainLength()) * param('essence.longChainBonus');
}

/** Ist kostenloses Neu-Mischen freigeschaltet? */
export function freeReshuffleEnabled(): boolean {
    return param('essence.freeReshuffle') >= 1;
}

/** Abklingzeit des kostenlosen Neu-Mischens in Sekunden. */
export function freeReshuffleCooldown(): number {
    return Math.max(0, param('essence.freeReshuffleCooldown'));
}

/** Mindestens 2, sonst würde jeder Stein endlos mit sich selbst verschmelzen. */
export function mergeCount(): number {
    return Math.max(2, Math.round(param('distill.mergeCount')));
}

export function minStoreTier(): number {
    return Math.round(param('distill.minStoreTier'));
}

export function maxStoreTier(): number {
    return Math.round(param('distill.maxStoreTier'));
}

/** Darf ein Stein dieser Stufe ins Lager? */
export function canStoreTier(tier: number): boolean {
    return tier >= minStoreTier() && tier <= maxStoreTier();
}

/** Essenzen, die „Kolben leeren“ für einen Stein dieser Stufe in den Vorrat zurückgibt. */
export function flushRefund(tier: number): number {
    const share = Math.min(1, Math.max(0, param('distill.flushRefund')));
    return tierValue(tier) * stoneCost() * share;
}

export function aetherAllowedInDistill(): boolean {
    return param('distill.allowAether') >= 1;
}

export function aetherCleansVoidCount(): number {
    return Math.max(0, Math.floor(param('essence.aetherCleansVoid')));
}

/** Platzier-Modus: Spieler legt einen Vorschau-Stein auf ein freies Feld (statt automatisch nachfüllen). */
export function distillPlaceMode(): boolean {
    return param('distill.mode') >= 1;
}

export function distillSwapAllowed(): boolean {
    return !distillPlaceMode() || param('distill.placeAllowSwap') >= 1;
}

/** Schwerkraft: Steine fallen nach unten, Nachschub von oben (nur im Tausch-Modus). */
export function distillGravity(): boolean {
    return !distillPlaceMode() && param('distill.gravity') >= 1;
}

export function storeLeavesSlag(): boolean {
    return param('distill.storeLeavesSlag') >= 1;
}

export function mergeCleansSlagCount(): number {
    return Math.max(0, Math.floor(param('distill.mergeCleansSlag')));
}

export function maxCascadeSteps(): number {
    return Math.max(1, Math.round(param('distill.maxCascadeSteps')));
}

// ── Essenzbrett ─────────────────────────────────────────────────────

/** Ertrag eines Feldes einer gültigen Kette. */
export function yieldFor(essenceId: string): number {
    const def = getEssence(essenceId);
    if (!def || !def.collectible) return 0;
    return def.joker ? param('essence.aetherYield') : param('essence.colorYield');
}

/**
 * Als welche Essenz zählt jedes Feld einer gültigen Kette? Reine Joker-Kette bleibt Äther.
 * Sonst nimmt jeder Joker der Reihe nach eine Farbe an, die in der Kette fehlt (Farben = freigeschaltet,
 * sammelbar, kein Joker, Spawn-Gewicht > 0). Fehlt keine mehr, zählt er als erste Farbe der Kette.
 */
export function chainYieldIds(chain: string[]): string[] {
    if (chain.every(e => getEssence(e)?.joker)) return [...chain];
    if (param('essence.jokerFillsMissing') < 1) return [...chain];
    const present = new Set(chain.filter(e => !getEssence(e)?.joker));
    const missing = collectibleEssences()
        .filter(e => !e.joker && !present.has(e.id) && spawnWeight(e.id) > 0)
        .map(e => e.id);
    const fallback = chain.find(e => !getEssence(e)?.joker) ?? chain[0];
    return chain.map(e => (getEssence(e)?.joker ? (missing.shift() ?? fallback) : e));
}

/** Spawn-Gewicht einer Essenz beim Neu-Würfeln (0, wenn kein Parameter existiert). */
export function spawnWeight(essenceId: string): number {
    const key = `essence.weight.${essenceId}`;
    return isParamKey(key) ? Math.max(0, param(key)) : 0;
}

/** Ruhe-Bonus: Ertragsfaktor nach n gültigen Ketten ohne Neu-Mischen. */
export function calmStreakFactor(streak: number): number {
    const n = Math.max(0, Math.min(streak, param('essence.calmStreakMax')));
    return 1 + n * param('essence.calmStreakBonus');
}

/** Gemeinsame Sättigungsform für Taint-Wirkungen: 0 bei T=0, nähert sich pMax. */
export function saturating(t: number, pMax: number, tHalf: number): number {
    if (t <= 0) return 0;
    const denom = t + tHalf;
    if (denom <= 0) return pMax;
    return pMax * t / denom;
}

/** Wahrscheinlichkeit, dass ein neu gewürfeltes Feld Schwarz (void) wird. */
export function blackChance(taintEssence: number): number {
    return saturating(taintEssence, param('taint.essence.pMax'), param('taint.essence.tHalf'));
}

/** Wahrscheinlichkeit, dass statt eines Steins Schlacke entsteht. */
export function slagChance(taintDistill: number): number {
    return saturating(taintDistill, param('taint.distill.pMax'), param('taint.distill.tHalf'));
}

export interface EssenceResetCtx {
    cells: number;
    voidCells: number;
    validChainsLeft: number;
}

/** Taint für „Neu mischen“ des Essenzbretts. */
export function essenceResetTaint(ctx: EssenceResetCtx): number {
    return param('taint.essence.resetBase')
        + param('taint.essence.resetPerValidChain') * ctx.validChainsLeft
        + param('taint.essence.resetPerVoidCell') * ctx.voidCells;
}

/** Neutraler Faktor (keine Wirkung). */
const NEUTRAL_FACTOR = 1;

// ── Destillation ────────────────────────────────────────────────────

export interface DistillFlushCtx {
    wastedValue: number;
    slagCells: number;
}

/** Taint für „Kolben leeren“. */
export function distillFlushTaint(ctx: DistillFlushCtx): number {
    return ctx.wastedValue * param('taint.distill.perWastedEssence')
        + ctx.slagCells * param('taint.distill.perSlagCell');
}

/** Nachfüll-Gewicht einer Essenz abhängig von ihrer Menge im Vorrat. */
export function refillWeight(amount: number): number {
    if (amount <= 0) return 0;
    return Math.pow(amount, param('distill.refillWeightExponent'));
}

/** Faktor auf das Nachfüll-Gewicht einer Essenz (neutral = 1, auch wenn kein Parameter existiert). */
export function refillPreference(essenceId: string): number {
    const key = `distill.refillPref.${essenceId}`;
    return isParamKey(key) ? Math.max(0, param(key)) : NEUTRAL_FACTOR;
}

/** Taint-Abbau pro Sekunde (Reinigung). */
export function purifyRate(): number {
    return Math.max(0, param('taint.purifyRate'));
}

/** Essenzen, die ein nachgefüllter Stein verbraucht. */
export function stoneCost(): number {
    return Math.max(0, param('distill.stoneCost'));
}

/** Wert einer Stufe in Essenzen. */
export function tierValue(tier: number): number {
    return Math.pow(mergeCount(), tier - 1);
}

// ── Taint ───────────────────────────────────────────────────────────

export type TaintStage = 'essence' | 'distill' | 'rune';

/** Anteil eines Stufen-Taints, der in den Gesamt-Taint fließt. */
export function totalShare(stage: TaintStage): number {
    return param(`taint.totalShare.${stage}`);
}

/** Höchste Erkenntnis-Stufe für Taint (siehe BOARD_SPEC §5). */
const TAINT_INSIGHT_MAX = 3;

/**
 * Erkenntnis-Stufe des Spielers über Taint — steuert NUR die Anzeige, nicht die Wirkung.
 * 0 = unsichtbar, 1 = Ahnung, 2 = Zähler, 3 = Wirkung.
 */
export function taintInsight(): number {
    const v = Math.floor(param('taint.insight'));
    if (!Number.isFinite(v)) return 0;
    return Math.min(TAINT_INSIGHT_MAX, Math.max(0, v));
}
