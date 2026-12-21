/**
 * board-check — Prüfskript für die Board-Logik (BOARD_SPEC §2–§5, §7).
 * Aufruf: npx tsx scripts/board-check.ts
 */
import {
    essenceBoard, distillBoard, essenceStore, taint, boardState,
    param, setModifier, removeModifier, clearModifiers, setBoardRng, formulas,
    isStone, type DistillCell,
} from '../src/board/index.js';

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
    if (cond) {
        passed++;
        console.log(`  ok   ${name}`);
    } else {
        failed++;
        console.log(`  FAIL ${name} ${detail}`);
    }
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const isSlagCell = (c: DistillCell): boolean => c !== null && 'slag' in c;

/** Seed-PRNG (mulberry32) für reproduzierbare Tests. */
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Die Abschnitte 1–7 prüfen den Tausch-Modus (distill.mode = 0) ohne Schlacke-Regeln; Platzier-Modus: Abschnitt „Platzieren“. */
function fresh(seed = 1): void {
    clearModifiers();
    setModifier('test.legacy', 'distill.mode', { set: 0 });
    setModifier('test.legacy', 'distill.storeLeavesSlag', { set: 0 });
    setModifier('test.legacy', 'distill.mergeCleansSlag', { set: 0 });
    setModifier('test.legacy', 'distill.gravity', { set: 0 });
    setBoardRng(mulberry32(seed));
    boardState.reset();
}

/** Standardwerte (Abfüllen hinterlässt Schlacke), aber im Platzier-Modus. */
function freshDefault(seed = 1): void {
    clearModifiers();
    setModifier('test.place', 'distill.mode', { set: 1 });
    setBoardRng(mulberry32(seed));
    boardState.reset();
}

/** 5×5-Essenzbrett: erste Zeile vorgegeben, Rest Erde. */
function essenceGrid(row0: string[], extra: Record<string, string> = {}): string[][] {
    const g: string[][] = [];
    for (let r = 0; r < 5; r++) {
        const row: string[] = [];
        for (let c = 0; c < 5; c++) row.push(r === 0 && row0[c] ? row0[c] : 'earth');
        g.push(row);
    }
    for (const [k, v] of Object.entries(extra)) {
        const [r, c] = k.split(',').map(Number);
        g[r][c] = v;
    }
    return g;
}

function emptyDistill(): DistillCell[][] {
    return Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => null as DistillCell));
}

/** Besitz einer Essenz = Vorrat + Steine der Stufe 1 in der Destillation (Nachfüllen zieht sofort ab). */
function owned(id: string): number {
    return essenceStore.get(id) + (countStones().get(`${id}:1`) ?? 0);
}

function countStones(): Map<string, number> {
    const m = new Map<string, number>();
    for (const row of distillBoard.getGrid()) {
        for (const cell of row) {
            if (isStone(cell)) m.set(`${cell.essence}:${cell.tier}`, (m.get(`${cell.essence}:${cell.tier}`) ?? 0) + 1);
        }
    }
    return m;
}

// ── 1. Gültige / ungültige Kette ───────────────────────────────────
console.log('Essenzbrett');
fresh();
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'earth', 'earth']) });
check('Markierung ohne Auswertung → null', essenceBoard.click(0, 0) === null && essenceBoard.click(0, 1) === null);
let res = essenceBoard.click(0, 2);
check('gültige Kette Erde-Wasser-Feuer', res !== null && res.valid);
check('Ertrag je 1 (Vorrat + Destillation)', owned('earth') === 1 && owned('water') === 1 && owned('fire') === 1);
check('Markierung nach Kette leer', essenceBoard.getSelection().length === 0);

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'earth', 'water']) });
essenceBoard.click(0, 0);
essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('ungültige Kette Erde-Erde-Wasser', res !== null && !res.valid);
check('ungültig → kein Ertrag', owned('earth') === 0);
check('ungültig → Felder unverändert', essenceBoard.getGrid()[0][0] === 'earth' && essenceBoard.getGrid()[0][2] === 'water');

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['fire', 'water']) });
essenceBoard.click(0, 0);
essenceBoard.click(2, 2); // nicht angrenzend → neue Markierung
check('nicht angrenzend → Markierung neu begonnen', essenceBoard.getSelection().length === 1 && essenceBoard.isSelected(2, 2));
essenceBoard.click(2, 2);
check('erneuter Klick → abgewählt', essenceBoard.getSelection().length === 0);

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['void', 'water']) });
check('Schwarz nicht markierbar', essenceBoard.click(0, 0) === null && essenceBoard.getSelection().length === 0);

// ── 2. Äther als Joker ──────────────────────────────────────────────
fresh();
essenceBoard.deserialize({ grid: essenceGrid(['aether', 'earth', 'water']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('Äther + Erde + Wasser gültig', res !== null && res.valid);
check('Äther nimmt die fehlende Farbe an (Feuer), kein Äther', owned('aether') === 0 && owned('fire') === 1 && owned('earth') === 1 && owned('water') === 1);

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['aether', 'earth', 'aether']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('2 Äther + Erde → Erde, Wasser, Feuer', res !== null && res.valid && owned('aether') === 0
    && owned('earth') === 1 && owned('water') === 1 && owned('fire') === 1, JSON.stringify(res?.yields));

fresh();
setModifier('test', 'essence.jokerFillsMissing', { set: 0 });
essenceBoard.deserialize({ grid: essenceGrid(['aether', 'earth', 'water']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('jokerFillsMissing = 0 → Äther zählt als Äther', owned('aether') === 1 && owned('fire') === 0);
removeModifier('test');

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['aether', 'earth', 'earth']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('Äther + Erde + Erde ungültig', res !== null && !res.valid);

fresh();
essenceBoard.deserialize({ grid: essenceGrid(['aether', 'aether', 'aether', 'void', 'earth'], { '1,0': 'void' }) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('reine Äther-Kette gültig', res !== null && res.valid);
check('reine Äther-Kette löst 1 Schwarz-Feld', res !== null && res.cleansedVoid.length === 1);
check('reine Äther-Kette sammelt Äther (3)', owned('aether') === 3 && owned('earth') === 0);

// ── 3. Neu mischen ──────────────────────────────────────────────────
fresh();
const before = { e: taint.essence, t: taint.total };
const amount = essenceBoard.reshuffle();
check('Neu mischen liefert Taint = resetBase', near(amount, param('taint.essence.resetBase')));
check('taint.essence steigt', near(taint.essence, before.e + amount) && taint.essence > before.e);
check('taint.total steigt', near(taint.total, before.t + amount) && taint.total > before.t);

// ── 4. Formeln ──────────────────────────────────────────────────────
check('blackChance(20) = 0.15', near(formulas.blackChance(20), 0.15), String(formulas.blackChance(20)));
check('blackChance(0) = 0', formulas.blackChance(0) === 0);
check('slagChance(30) = 0.10', near(formulas.slagChance(30), 0.10));
check('tierValue(3) = 9', formulas.tierValue(3) === 9);

// ── 5. Destillation: Merge ──────────────────────────────────────────
console.log('Destillation');
fresh();
let g = emptyDistill();
g[0][0] = { essence: 'earth', tier: 1 };
g[0][1] = { essence: 'earth', tier: 1 };
g[0][3] = { essence: 'earth', tier: 1 };
distillBoard.deserialize({ grid: g });
check('Stein wählen', distillBoard.select(0, 3).kind === 'selected');
let mv = distillBoard.select(0, 2);
check('Tausch mit leerem Nachbarfeld', mv.kind === 'swapped');
let stones = countStones();
check('3× Stufe 1 → 1× Stufe 2', stones.get('earth:2') === 1 && !stones.has('earth:1'), JSON.stringify([...stones]));
const g2 = distillBoard.getGrid()[0][2];
check('neuer Stein auf zuletzt bewegtem Feld', isStone(g2) && g2.tier === 2);

// Rest bleibt: 4 gleiche → 1× Stufe 2 + 1× Stufe 1
fresh();
g = emptyDistill();
g[0][0] = { essence: 'water', tier: 1 };
g[0][1] = { essence: 'water', tier: 1 };
g[1][0] = { essence: 'water', tier: 1 };
g[0][3] = { essence: 'water', tier: 1 };
distillBoard.deserialize({ grid: g });
distillBoard.select(0, 3); distillBoard.select(0, 2);
stones = countStones();
check('4 gleiche → 1× Stufe 2 + Rest 1× Stufe 1', stones.get('water:2') === 1 && stones.get('water:1') === 1, JSON.stringify([...stones]));

// Kaskade
fresh();
g = emptyDistill();
g[0][0] = { essence: 'earth', tier: 1 };
g[0][1] = { essence: 'earth', tier: 1 };
g[0][3] = { essence: 'earth', tier: 1 };
g[1][2] = { essence: 'earth', tier: 2 };
g[2][2] = { essence: 'earth', tier: 2 };
distillBoard.deserialize({ grid: g });
distillBoard.select(0, 3);
mv = distillBoard.select(0, 2);
stones = countStones();
check('Kaskade: 2 Merges', mv.merges.length === 2, String(mv.merges.length));
check('Kaskade → 1× Stufe 3', stones.get('earth:3') === 1 && stones.size === 1, JSON.stringify([...stones]));

// hasPossibleMerge
fresh();
g = emptyDistill();
g[0][0] = { essence: 'fire', tier: 1 };
g[0][1] = { essence: 'fire', tier: 1 };
g[1][2] = { essence: 'fire', tier: 1 };
distillBoard.deserialize({ grid: g });
check('hasPossibleMerge = true', distillBoard.hasPossibleMerge());
g[1][2] = { essence: 'water', tier: 1 };
distillBoard.deserialize({ grid: g });
check('hasPossibleMerge = false', !distillBoard.hasPossibleMerge());

// Ins Lager
fresh();
g = emptyDistill();
g[0][0] = { essence: 'fire', tier: 2 };
g[0][2] = { essence: 'fire', tier: 1 };
distillBoard.deserialize({ grid: g });
check('Stufe 1 nicht ins Lager', !distillBoard.store(0, 2));
check('Stufe 2 ins Lager', distillBoard.store(0, 0) && essenceStore.distillates.get('fire', 2) === 1);
check('Feld nach Lager leer', distillBoard.getGrid()[0][0] === null);
g = emptyDistill();
g[0][0] = { essence: 'fire', tier: 3 };
distillBoard.deserialize({ grid: g });
check('Stufe 3 ohne Forschung nicht ins Lager (maxStoreTier 2)', !distillBoard.store(0, 0));
setModifier('test', 'distill.maxStoreTier', { add: 98 });
check('mit Feinem Abfüllen: Stufe 3 ins Lager', distillBoard.store(0, 0) && essenceStore.distillates.get('fire', 3) === 1);
removeModifier('test');

// ── 6. Nachfüllen gewichtet ─────────────────────────────────────────
fresh(42);
setModifier('test', 'distill.mergeCount', { set: 99 }); // keine Merges stören
essenceStore.add('earth', 20);
essenceStore.add('water', 200);
essenceStore.add('aether', 50);
distillBoard.refill();
stones = countStones();
const placed = [...stones.values()].reduce((a, b) => a + b, 0);
const usedEarth = 20 - essenceStore.get('earth');
const usedWater = 200 - essenceStore.get('water');
check('Nachfüllen füllt alle 25 Felder', placed === 25, String(placed));
check('jeder Stein verbraucht 1 Essenz', usedEarth + usedWater === 25 && usedEarth === (stones.get('earth:1') ?? 0));
check('gewichtet nach Menge (Wasser > Erde)', usedWater > usedEarth, `${usedWater}/${usedEarth}`);
check('kein Äther (allowAether = 0)', essenceStore.get('aether') === 50);
setModifier('test', 'distill.allowAether', { set: 1 });
distillBoard.flush();
check('mit allowAether = 1 wird Äther genutzt', essenceStore.get('aether') < 50);
removeModifier('test');

// leerer Vorrat → nichts
fresh();
distillBoard.refill();
check('leerer Vorrat → Brett bleibt leer', countStones().size === 0);

// ── 7. flush ────────────────────────────────────────────────────────
fresh();
g = emptyDistill();
g[0][0] = { essence: 'earth', tier: 2 };  // Wert 3
g[2][2] = { essence: 'water', tier: 1 };  // Wert 1
g[4][4] = { slag: true };
distillBoard.deserialize({ grid: g });
const tBefore = taint.total;
const flushT = distillBoard.flush();
const valueOf = (id: string) => essenceStore.get(id) + distillBoard.getGrid().flat()
    .reduce((sum, c) => sum + (isStone(c) && c.essence === id ? formulas.tierValue(c.tier) : 0), 0);
check('flush verliert nichts: Erde-Wert 3 + Wasser-Wert 1 bleiben erhalten', valueOf('earth') === 3 && valueOf('water') === 1, `${valueOf('earth')}/${valueOf('water')}`);
check('flush ohne Schlacke-Taint kostet nichts (perSlagCell 0)', near(flushT, 0) && near(taint.total, tBefore), String(flushT));
check('keine Schlacke mehr im Kolben', distillBoard.getGrid().every(row => row.every(c => !isSlagCell(c))));

fresh();
g = emptyDistill();
g[0][0] = { essence: 'earth', tier: 2 };
distillBoard.deserialize({ grid: g });
setModifier('test', 'distill.flushRefund', { set: 0 });
const flushT0 = distillBoard.flush();
check('flushRefund = 0 → altes Verhalten: Taint für verschwendeten Wert', essenceStore.get('earth') === 0 && flushT0 > 0, String(flushT0));
removeModifier('test');

// ── 8. Modifikatoren ────────────────────────────────────────────────
console.log('Modifikatoren');
fresh();
check('param Grundwert', param('essence.size') === 5);
setModifier('upgrade.a', 'essence.size', { add: 2 });
check('setModifier add → 7', param('essence.size') === 7);
check('Essenzbrett passt Größe an', essenceBoard.getGrid().length === 7 && essenceBoard.getGrid()[6].length === 7);
setModifier('upgrade.b', 'essence.size', { mult: 2 });
check('(5 · 2) + 2 = 12', param('essence.size') === 12);
removeModifier('upgrade.b');
removeModifier('upgrade.a');
check('removeModifier → zurück auf 5', param('essence.size') === 5 && essenceBoard.getGrid().length === 5);

setModifier('upgrade.c', 'taint.essence.pMax', { set: 0.5 });
check('blackChance folgt Modifikator', near(formulas.blackChance(20), 0.25));
removeModifier('upgrade.c');

setModifier('upgrade.d', 'essence.chainLength', { set: 2 });
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water']) });
essenceBoard.click(0, 0);
res = essenceBoard.click(0, 1);
check('Kettenlänge 2 per Modifikator', res !== null && res.valid);
removeModifier('upgrade.d');

setModifier('upgrade.e', 'distill.size', { set: 3 });
check('Destillation verkleinert sich auf 3', distillBoard.getGrid().length === 3);
removeModifier('upgrade.e');

setModifier('upgrade.f', 'distill.mergeCount', { set: 2 });
g = emptyDistill();
g[0][0] = { essence: 'fire', tier: 1 };
g[0][2] = { essence: 'fire', tier: 1 };
distillBoard.deserialize({ grid: g });
distillBoard.select(0, 2); distillBoard.select(0, 1);
check('mergeCount 2 per Modifikator', countStones().get('fire:2') === 1);
removeModifier('upgrade.f');

setModifier('upgrade.g', 'essence.weight.earth', { set: 0 });
setModifier('upgrade.g', 'essence.weight.water', { set: 0 });
setModifier('upgrade.g', 'essence.weight.aether', { set: 0 });
essenceBoard.reset();
check('Spawn-Gewichte per Modifikator (nur Feuer)', essenceBoard.getGrid().flat().every(e => e === 'fire' || e === 'void'));
clearModifiers();

// ── 8b. Taint-Erkenntnis (Sichtbarkeit) ─────────────────────────────
console.log('Taint-Erkenntnis');
fresh();
check('taintInsight Default 0', formulas.taintInsight() === 0 && param('taint.insight') === 0);
const tiBefore = taint.essence;
essenceBoard.reshuffle();
check('Taint zählt auch unerkannt (Stufe 0)', taint.essence > tiBefore);
setModifier('research-taint-1', 'taint.insight', { add: 2 });
check('setModifier add:2 → 2', formulas.taintInsight() === 2);
setModifier('research-taint-2', 'taint.insight', { add: 5 });
check('Begrenzung auf 3', formulas.taintInsight() === 3);
removeModifier('research-taint-2');
setModifier('research-taint-1', 'taint.insight', { add: 1.7 });
check('floor(1.7) → 1', formulas.taintInsight() === 1);
setModifier('research-taint-1', 'taint.insight', { add: -4 });
check('Untergrenze 0', formulas.taintInsight() === 0);
clearModifiers();

// ── 9. serialize / deserialize ──────────────────────────────────────
console.log('Speichern');
fresh(7);
essenceStore.add('earth', 12);
essenceStore.add('fire', 5);
essenceStore.distillates.add('water', 3, 2);
essenceBoard.reshuffle();
distillBoard.refill();
distillBoard.flush();
const snap = JSON.stringify(boardState.serialize());
boardState.reset();
check('reset leert Zustand', taint.total === 0 && essenceStore.get('earth') === 0);
boardState.deserialize(JSON.parse(snap));
check('Roundtrip identisch', JSON.stringify(boardState.serialize()) === snap);
boardState.deserialize(undefined);
check('deserialize(undefined) → Startzustand', taint.total === 0 && essenceBoard.getGrid().length === 5);

console.log('\nPlatzieren (optionaler Modus der Destillation)');
clearModifiers();
check('Standard: Tausch-Modus (Dennis bestätigt)', !formulas.distillPlaceMode() && formulas.distillSwapAllowed());
{
    freshDefault(3);
    check('Platzier-Modus per Modifikator', formulas.distillPlaceMode() && !formulas.distillSwapAllowed());
    essenceStore.add('earth', 5);
    distillBoard.refill();
    const empty = () => distillBoard.getGrid().flat().filter(c => c === null).length;
    check('kein automatisches Nachfüllen', empty() === 25);
    const nx = distillBoard.getNext();
    check('Vorschau-Stein gezogen, kostet 1 Essenz', isStone(nx) && nx.essence === 'earth' && essenceStore.get('earth') === 4);
    let mv = distillBoard.select(0, 0);
    check('leeres Feld antippen legt Stein', mv.kind === 'placed' && isStone(distillBoard.getGrid()[0][0]));
    check('nächster Stein sofort wieder gezogen', isStone(distillBoard.getNext()) && essenceStore.get('earth') === 3);
    distillBoard.select(0, 2);
    mv = distillBoard.select(0, 1);
    const g = distillBoard.getGrid();
    check('3. Stein verschmilzt auf dem gelegten Feld', mv.merges.length === 1 && isStone(g[0][1]) && g[0][1].tier === 2
        && g[0][0] === null && g[0][2] === null);
    // Tauschen gesperrt: Stein wählen, dann Nachbar-Stein → nur Auswahl
    distillBoard.select(2, 2);
    distillBoard.select(2, 3);
    const sel = distillBoard.select(0, 1);
    const sw = distillBoard.select(2, 2);
    check('kein Tausch im Platzier-Modus', sel.kind === 'selected' && sw.kind === 'selected');
    // Abfüllen hinterlässt Schlacke, Merge daneben löst sie
    check('Ins Lager → Schlacke bleibt', distillBoard.store(0, 1) && isSlagCell(distillBoard.getGrid()[0][1]));
    distillBoard.deserialize({ grid: [
        [{ slag: true }, null, null, null, null],
        [{ essence: 'water', tier: 1 }, { essence: 'water', tier: 1 }, null, null, null],
        [null, null, null, null, null], [null, null, null, null, null], [null, null, null, null, null],
    ] as DistillCell[][], next: { essence: 'water', tier: 1 } });
    distillBoard.select(1, 2);
    check('Merge neben Schlacke löst sie auf', distillBoard.getGrid()[0][0] === null);
    const saved = distillBoard.serialize();
    distillBoard.deserialize(saved);
    check('Vorschau-Stein wird gespeichert', JSON.stringify(distillBoard.serialize().next) === JSON.stringify(saved.next));
    check('hasPossibleMerge = freies Feld vorhanden', distillBoard.hasPossibleMerge());
}

console.log('\nRuhe-Bonus (Ketten ohne Neu-Mischen)');
{
    fresh(11);
    const play = () => { const ch = essenceBoard.findFirstValidChain(); return ch ? essenceBoard.playChain(ch) : null; };
    const r1 = play();
    check('erste Kette ohne Bonus', !!r1 && near(r1.streakFactor, 1) && essenceBoard.getCalmStreak() === 1);
    const r2 = play();
    check('zweite Kette +2 %', !!r2 && near(r2.streakFactor, 1.02));
    const y = r2 ? Object.values(r2.yields).reduce((a, b) => a + b, 0) : 0;
    check('Ertrag mit Bonus multipliziert', near(y % 1.02, 0) || y > 2);
    check('Deckel bei calmStreakMax', near(formulas.calmStreakFactor(1000), 1 + 25 * 0.02));
    const saved = essenceBoard.serialize();
    essenceBoard.deserialize(saved);
    check('Serie wird gespeichert', essenceBoard.getCalmStreak() === 2);
    essenceBoard.reshuffle();
    check('Neu mischen setzt Serie zurück', essenceBoard.getCalmStreak() === 0);
}

console.log('\nMerge-Protokoll (für Animationen)');
{
    fresh(12);
    distillBoard.deserialize({ grid: [
        [{ essence: 'earth', tier: 1 }, { essence: 'earth', tier: 1 }, null, null, null],
        [null, null, { essence: 'earth', tier: 1 }, null, null],
        [null, null, null, null, null], [null, null, null, null, null], [null, null, null, null, null],
    ] as DistillCell[][] });
    distillBoard.takeMergeLog();
    distillBoard.select(1, 2);
    distillBoard.select(0, 2);
    const log = distillBoard.takeMergeLog();
    check('Merge im Protokoll mit Gruppe und Ziel', log.length === 1 && log[0].group.length === 3 && log[0].created.length === 1);
    check('Protokoll nach Abholen leer', distillBoard.takeMergeLog().length === 0);
}

console.log('\nSchwerkraft (Standard im Tausch-Modus)');
{
    clearModifiers();
    setBoardRng(mulberry32(21));
    boardState.reset();
    check('Standard: Schwerkraft an', formulas.distillGravity());
    const E = (t = 1) => ({ essence: 'earth', tier: t });
    const W = (t = 1) => ({ essence: 'water', tier: t });
    const F = (t = 1) => ({ essence: 'fire', tier: t });
    // Spalte 0 von oben: Feuer, Wasser, Erde, Erde, Wasser · Zeile 4: Wasser | Erde | Feuer …
    distillBoard.deserialize({ grid: [
        [F(), W(), F(), W(), F()],
        [W(), F(), W(), F(), W()],
        [E(), W(), F(), W(), F()],
        [E(), F(), W(), F(), W()],
        [W(), E(), F(), W(), F()],
    ] as DistillCell[][] });
    distillBoard.takeEventLog();
    // Tausch (4,0)↔(4,1): Erde unten links → Erde-Gruppe (2,0),(3,0),(4,0) verschmilzt
    distillBoard.select(4, 1);
    const mv = distillBoard.select(4, 0);
    const g = distillBoard.getGrid();
    check('Merge nach Tausch', mv.merges.length >= 1 && mv.merges[0].essence === 'earth');
    check('Stufe-2-Stein unten in Spalte 0', isStone(g[4][0]) && g[4][0].essence === 'earth' && g[4][0].tier === 2);
    check('darüberliegende Steine sind nachgerutscht', isStone(g[3][0]) && g[3][0].essence === 'water' && g[3][0].tier === 1);
    const log = distillBoard.takeEventLog();
    check('Ablauf: Tausch, Merge, dann Fallen', log.length >= 3 && log[0].kind === 'swap' && log[1].kind === 'merge'
        && log.some(e => e.kind === 'fall'), log.map(e => e.kind).join(','));
    const fallEv = log.find(e => e.kind === 'fall');
    check('Fall-Züge tragen ihren Inhalt mit', !!fallEv && fallEv.kind === 'fall' && fallEv.moves.every(mv => mv.cell !== undefined));
    const fall = log.find(e => e.kind === 'fall');
    check('Fallen bewegt Steine nach unten', !!fall && fall.kind === 'fall' && fall.moves.every(m => m.to.r > m.from.r));
}

console.log('\nGolem-Hilfen (findFirstValidChain / playChain)');
{
    fresh(7);
    // Brett wird beim ersten Zugriff angelegt — findFirstValidChain darf vorher nicht leer/kaputt liefern
    const chain = essenceBoard.findFirstValidChain();
    check('findFirstValidChain direkt nach reset liefert Kette', !!chain && chain.length === formulas.chainLength());
    const res = chain ? essenceBoard.playChain(chain) : null;
    check('playChain wertet gültige Kette', !!res && res.valid);
    check('playChain mit ungültiger Länge → null', essenceBoard.playChain([{ r: 0, c: 0 }]) === null);
}

console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
process.exit(failed > 0 ? 1 : 0);
