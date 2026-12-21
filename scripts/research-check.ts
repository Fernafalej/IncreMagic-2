/**
 * research-check — Prüfskript für die Werkstatt-Forschung (PHASE2_CONTRACTS §2, specs/RESEARCH2_SPEC.md)
 * und die zugehörigen Board-Eingriffe (Ruhiges Mischen, Lange Ketten, Sieb, Gezieltes Nachfüllen, Reinigung).
 * Aufruf: npx tsx scripts/research-check.ts
 */
import {
    essenceBoard, distillBoard, essenceStore, taint, boardState,
    param, setModifier, clearModifiers, listModifiers, setBoardRng, formulas, isStone,
    type DistillCell,
} from '../src/board/index.js';
import { runeStore, runeState } from '../src/runes/index.js';
import { workshopResearch, researchFormulas, RESEARCH_IDS } from '../src/research/workshop/index.js';
import { t, setLanguage, getAvailableLanguages } from '../src/i18n/index.js';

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

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let x = a;
        x = Math.imul(x ^ (x >>> 15), x | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

function fresh(seed = 1): void {
    workshopResearch.reset();
    clearModifiers();
    setBoardRng(mulberry32(seed));
    boardState.reset();
    runeState.reset();
}

/** Genug Runen jeder Art (Stufe 1) für alles. */
function richRunes(n = 50): void {
    for (const kind of ['body', 'drive', 'binding', 'growth']) runeStore.add(kind, 1, n);
}

function essenceGrid(row0: string[]): string[][] {
    return Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => (r === 0 && row0[c] ? row0[c] : 'earth')));
}

const hasResearchMods = () => listModifiers().some(m => m.sourceId.startsWith('research.'));

// ── 1. Grundzustand + Sichtbarkeit ─────────────────────────────────
console.log('Grundzustand');
fresh();
check('alle Forschungen definiert', workshopResearch.all().length === RESEARCH_IDS.length);
check('hasFlag golems/gate anfangs false', !workshopResearch.hasFlag('golems') && !workshopResearch.hasFlag('gate'));
const hidden0 = ['insight2', 'insight3', 'purification'];
check('Erkenntnis 0: Erkenntnis II/III + Reinigung unsichtbar', hidden0.every(id => !workshopResearch.isVisible(id)));
check('Erkenntnis 0: Rest sichtbar', RESEARCH_IDS.filter(id => !hidden0.includes(id)).every(id => workshopResearch.isVisible(id)));
check('unsichtbar → nicht kaufbar', (() => { richRunes(); return !workshopResearch.canBuy('purification'); })());

// Kein „Taint“ in sichtbaren Texten bei Erkenntnis 0 (alle Sprachen)
fresh();
let leak = '';
for (const lang of getAvailableLanguages()) {
    setLanguage(lang);
    const keys = ['research.title', 'research.hint', 'research.area.essence', 'research.area.distill',
        'research.area.taint', 'research.area.unlock', 'research.area.world'];
    for (const d of workshopResearch.all().filter(x => workshopResearch.isVisible(x.id))) {
        const text = `${t(`research.${d.id}.name`)} ${t(`research.${d.id}.desc`, researchFormulas.descVars(d.id))}`;
        if (/taint/i.test(text)) leak += `${lang}:${d.id} `;
    }
    for (const k of keys) if (/taint/i.test(t(k))) leak += `${lang}:${k} `;
    for (const k of ['board.essence.hintLong', 'board.essence.confirm', 'board.essence.freeReady', 'board.essence.freeIn']) {
        if (/taint/i.test(t(k))) leak += `${lang}:${k} `;
    }
}
setLanguage('de');
check('kein „Taint“ in sichtbaren Texten bei Erkenntnis 0', leak === '', leak);
check('alle Texte vorhanden (de)', RESEARCH_IDS.every(id => t(`research.${id}.name`) !== `research.${id}.name`));

// ── 2. Kaufen: alles oder nichts, Voraussetzungen ──────────────────
console.log('Kaufen');
fresh();
check('ohne Runen nicht kaufbar', !workshopResearch.canBuy('golemcraft') && !workshopResearch.buy('golemcraft'));
runeStore.add('body', 1, 2); // Golemkunst braucht zusätzlich Antrieb
check('teilweise bezahlbar → buy false', !workshopResearch.buy('golemcraft'));
check('teilweise → nichts abgezogen', runeStore.get('body', 1) === 2);
runeStore.add('drive', 1, 1);
check('Golemkunst kaufbar', workshopResearch.canBuy('golemcraft'));
check('Golemkunst gekauft', workshopResearch.buy('golemcraft'));
check('Kosten vollständig abgezogen', runeStore.total() === 0, JSON.stringify(runeStore.all()));
check('hasFlag golems', workshopResearch.hasFlag('golems') && !workshopResearch.hasFlag('gate'));
check('doppelt kaufen geht nicht', !workshopResearch.buy('golemcraft'));

fresh();
richRunes();
check('Pforte ohne Golemkunst nicht kaufbar', !workshopResearch.canBuy('gate')
    && workshopResearch.missingRequirements('gate').includes('golemcraft'));
workshopResearch.buy('golemcraft');
check('Pforte nach Golemkunst', workshopResearch.buy('gate') && workshopResearch.hasFlag('gate'));
check('Selektive Ernte → ring.thetaAdd +0.5', workshopResearch.buy('selectiveHarvest') && near(param('ring.thetaAdd'), 0.5));

fresh();
runeStore.add('plain', 1, 2);
check('Variante B: plain-Runen zahlen keine Art-Kosten', !workshopResearch.canBuy('biggerFlask'));
check('Variante B: plain-Runen zahlen „beliebig“', workshopResearch.buy('calmMix'));
fresh();
setModifier('test.strategy', 'rune.strategy', { set: 0 });
runeStore.add('plain', 1, 3);
check('Variante A: plain zahlt Art-Kosten', workshopResearch.buy('biggerFlask'));

// ── 3. Modifikatoren + Speichern ───────────────────────────────────
console.log('Modifikatoren / Speichern');
fresh();
richRunes();
workshopResearch.buy('biggerFlask');
check('Größerer Kolben → distill.size 6', param('distill.size') === 6 && distillBoard.getSize() === 6);
workshopResearch.buy('calmMix');
workshopResearch.buy('sieve');
check('Sieb ohne Wahl wirkt nicht', param('essence.weight.fire') === 25);
check('Sieb: ungültige Wahl abgelehnt', !workshopResearch.setChoice('sieve', 'void') && !workshopResearch.setChoice('sieve', 'aether'));
check('Sieb: Wahl Feuer → Gewicht ×2', workshopResearch.setChoice('sieve', 'fire') && param('essence.weight.fire') === 50);
workshopResearch.setChoice('sieve', 'water');
check('Sieb: Wahl wechseln → Feuer zurück, Wasser ×2', param('essence.weight.fire') === 25 && param('essence.weight.water') === 60);
const save = JSON.parse(JSON.stringify(workshopResearch.serialize()));
workshopResearch.reset();
check('reset entfernt alle Forschungs-Modifikatoren', !hasResearchMods() && param('distill.size') === 5 && param('essence.weight.water') === 30);
check('reset leert Zustand', !workshopResearch.isDone('biggerFlask') && workshopResearch.choice('sieve') === null);
workshopResearch.deserialize(save);
check('deserialize: erforscht', workshopResearch.isDone('biggerFlask') && workshopResearch.isDone('sieve'));
check('deserialize setzt Modifikatoren neu', param('distill.size') === 6 && param('essence.weight.water') === 60);
clearModifiers(); // simuliert Neustart (Modifikatoren werden nicht gespeichert)
workshopResearch.deserialize(save);
check('deserialize nach Neustart', param('distill.size') === 6 && param('essence.freeReshuffle') === 1);
workshopResearch.deserialize({ done: ['unknown', 'calmMix'], choices: { sieve: 'void', calmMix: 'x' } });
check('deserialize verwirft Unbekanntes', workshopResearch.isDone('calmMix') && !workshopResearch.isDone('biggerFlask')
    && workshopResearch.choice('sieve') === null && param('distill.size') === 5);
workshopResearch.deserialize(undefined);
check('deserialize(undefined) → leer', !hasResearchMods() && workshopResearch.serialize().done.length === 0);

// ── 4. Erkenntnis I–III ────────────────────────────────────────────
console.log('Erkenntnis');
fresh();
richRunes();
check('Erkenntnis I kaufbar', workshopResearch.buy('insight1') && formulas.taintInsight() === 1);
check('Erkenntnis 1: II sichtbar, III + Reinigung nicht', workshopResearch.isVisible('insight2')
    && !workshopResearch.isVisible('insight3') && !workshopResearch.isVisible('purification'));
workshopResearch.buy('insight2');
check('Erkenntnis 2: III + Reinigung sichtbar', formulas.taintInsight() === 2
    && workshopResearch.isVisible('insight3') && workshopResearch.isVisible('purification'));
workshopResearch.buy('insight3');
check('Erkenntnis 3', formulas.taintInsight() === 3);

// ── 5. Reinigung ───────────────────────────────────────────────────
console.log('Reinigung');
workshopResearch.buy('purification');
taint.add('essence', 5);
taint.add('distill', 2);
const total0 = taint.total;
workshopResearch.tick(100);
check('ohne Wahl kein Abbau', near(taint.essence, 5));
workshopResearch.setChoice('purification', 'essence');
workshopResearch.tick(100);
const rate = param('research.purification.rate');
check('Reinigung senkt gewählte Stufe (rate · dt)', near(taint.essence, 5 - rate * 100), String(taint.essence));
check('Gesamt sinkt mit', near(taint.total, total0 - rate * 100));
check('andere Stufe unverändert', near(taint.distill, 2));
workshopResearch.tick(1e6);
check('nie unter 0', taint.essence === 0 && taint.total >= 0 && near(taint.distill, 2));
check('taint.reduce gibt Abbau zurück', near(taint.reduce('distill', 0.5), 0.5) && near(taint.reduce('distill', 10), 1.5));

// ── 6. Ruhiges Mischen ─────────────────────────────────────────────
console.log('Ruhiges Mischen');
fresh();
check('ohne Forschung kostet Neu mischen', essenceBoard.reshuffle() > 0);
fresh();
richRunes();
workshopResearch.buy('calmMix');
check('bereit nach Forschung', essenceBoard.isFreeReshuffleReady());
let tBefore = taint.essence;
check('kostenloses Neu mischen → 0 Taint', essenceBoard.reshuffle() === 0 && taint.essence === tBefore);
const cd = formulas.freeReshuffleCooldown();
check('Abklingzeit läuft (300 s)', cd === 300 && near(essenceBoard.freeReshuffleRemaining(), cd));
tBefore = taint.essence;
check('während Abklingzeit kostet es wieder', essenceBoard.reshuffle() > 0 && taint.essence > tBefore);
essenceBoard.tick(cd - 1);
check('kurz vor Ablauf nicht bereit', !essenceBoard.isFreeReshuffleReady() && near(essenceBoard.freeReshuffleRemaining(), 1));
const boardSave = JSON.parse(JSON.stringify(essenceBoard.serialize()));
check('Restzeit im Spielstand', near(boardSave.freeReshuffleTimer, 1));
essenceBoard.tick(1);
check('nach Ablauf bereit', essenceBoard.isFreeReshuffleReady());
essenceBoard.deserialize(boardSave);
check('Restzeit geladen', near(essenceBoard.freeReshuffleRemaining(), 1));
essenceBoard.deserialize({ grid: boardSave.grid });
check('alter Spielstand ohne Feld → bereit', essenceBoard.isFreeReshuffleReady());

// ── 7. Lange Ketten ────────────────────────────────────────────────
console.log('Lange Ketten');
fresh();
check('ohne Forschung chainLengthMax = 3', formulas.chainLengthMax() === 3);
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'aether']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
let res = essenceBoard.click(0, 2);
check('ohne Forschung: 3 Felder werten sofort', res !== null && res.valid && res.yields.earth === 1);
richRunes();
workshopResearch.buy('calmMix');
workshopResearch.buy('longChains');
check('mit Forschung chainLengthMax = 4', formulas.chainLengthMax() === 4);
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'aether']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('3 gültige Felder warten', res === null && essenceBoard.getSelection().length === 3 && essenceBoard.canConfirm());
res = essenceBoard.confirmChain();
check('Kette werten: Länge 3 gültig, Ertrag 1', res !== null && res.valid && res.cells.length === 3 && res.yields.fire === 1);
check('confirm ohne Markierung → null', essenceBoard.confirmChain() === null);
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'aether']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1); essenceBoard.click(0, 2);
res = essenceBoard.click(0, 3);
check('4. Feld → automatisch gewertet', res !== null && res.valid && res.cells.length === 4);
check('Länge 4: Ertrag ×1.5 (Äther wird zur ersten Farbe → Erde doppelt)', res !== null && near(res.yields.earth, 3) && near(res.yields.water, 1.5) && near(res.yields.fire ?? 0, 1.5) && !res.yields.aether, JSON.stringify(res?.yields));
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'earth']) });
essenceBoard.click(0, 0); essenceBoard.click(0, 1);
res = essenceBoard.click(0, 2);
check('ungültig bei 3 → sofort verworfen', res !== null && !res.valid && essenceBoard.getSelection().length === 0);
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'aether']) });
const first = essenceBoard.findFirstValidChain();
check('findFirstValidChain liefert 3 Felder', first !== null && first.length === 3);
check('playChain mit 3 Feldern', first !== null && essenceBoard.playChain(first)?.valid === true);
essenceBoard.deserialize({ grid: essenceGrid(['earth', 'water', 'fire', 'aether']) });
const four = [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }, { r: 0, c: 3 }];
check('playChain mit 4 Feldern', essenceBoard.playChain(four)?.valid === true);
check('playChain mit 5 Feldern → null', essenceBoard.playChain([...four, { r: 0, c: 4 }]) === null);
check('playChain mit 2 Feldern → null', essenceBoard.playChain(four.slice(0, 2)) === null);

// ── 8. Gezieltes Nachfüllen ────────────────────────────────────────
console.log('Gezieltes Nachfüllen');
function refillCount(prefer: string | null): { earth: number; water: number } {
    fresh(7);
    richRunes();
    workshopResearch.buy('biggerFlask');
    workshopResearch.buy('targetedRefill');
    if (prefer) workshopResearch.setChoice('targetedRefill', prefer);
    distillBoard.deserialize({ grid: [] as DistillCell[][] });
    essenceStore.add('earth', 1000);
    essenceStore.add('water', 1000);
    // mergeCount hoch, damit nichts verschmilzt
    setModifier('test.noMerge', 'distill.mergeCount', { set: 100 });
    setModifier('test.swapMode', 'distill.mode', { set: 0 }); // Nachfüll-Gewicht im Tausch-Modus prüfen (füllt alle Felder)
    distillBoard.refill();
    const out = { earth: 0, water: 0 };
    for (const row of distillBoard.getGrid()) for (const c of row) if (isStone(c)) out[c.essence as 'earth' | 'water']++;
    return out;
}
const neutral = refillCount(null);
const pref = refillCount('water');
check('Wahl Wasser → distill.refillPref.water ×3', param('distill.refillPref.water') === 3 && param('distill.refillPref.earth') === 1);
check('Wasser deutlich bevorzugt', pref.water > pref.earth * 2, JSON.stringify(pref));
check('ohne Wahl etwa gleich', Math.abs(neutral.water - neutral.earth) < neutral.water, JSON.stringify(neutral));

// ── 9. Kosten aus Balance ──────────────────────────────────────────
console.log('Kosten');
fresh();
const cost = workshopResearch.cost('golemcraft');
check('Kosten aus research.*', cost.some(c => c.kind === 'body' && c.count === param('research.golemcraft.cost.body'))
    && cost.some(c => c.kind === 'drive'));
setModifier('test.cost', 'research.golemcraft.cost.body', { set: 0 });
check('Kosten per Modifikator änderbar', !workshopResearch.cost('golemcraft').some(c => c.kind === 'body'));
check('„beliebig“ ohne Art', workshopResearch.cost('calmMix').every(c => c.kind === undefined));

// ── Ende ───────────────────────────────────────────────────────────
fresh();
console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
if (failed > 0) process.exit(1);
