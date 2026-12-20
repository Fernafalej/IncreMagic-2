/**
 * golem-check — Prüfskript für die Werkstatt-Golems (specs/GOLEM2_SPEC.md).
 * Aufruf: npx tsx scripts/golem-check.ts
 */
import {
    essenceBoard, taint, boardState, param, setModifier, clearModifiers, setBoardRng, listModifiers,
} from '../src/board/index.js';
import { runeStore, runeState } from '../src/runes/index.js';
import { ringWorld } from '../src/world/ring/index.js';
import {
    golemWorkshop, worldSlot, golemFormulas, BASIC_GOLEM_KIND, type GolemMaterialStore,
} from '../src/golems/workshop/index.js';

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

let flags = new Set<string>();
function fresh(strategy: 0 | 1, flagList: string[] = ['golems']): void {
    clearModifiers();
    setBoardRng(() => 0.5);
    boardState.reset();
    runeState.reset();
    ringWorld.reset();
    setModifier('test', 'rune.strategy', { set: strategy });
    flags = new Set(flagList);
    golemWorkshop.setFlagSource(f => flags.has(f));
    golemWorkshop.setMaterialStore();
    golemWorkshop.reset();
}

const N = () => essenceBoard.getSize();
/** Brett ohne gültige Kette (nur Erde). */
function deadBoard(): void {
    essenceBoard.deserialize({ grid: Array.from({ length: N() }, () => Array.from({ length: N() }, () => 'earth')) });
}
/** Brett mit genau einer gültigen Kette oben links (Erde, Wasser, Feuer), Rest Erde. */
function oneChainBoard(): void {
    const g = Array.from({ length: N() }, () => Array.from({ length: N() }, () => 'earth'));
    g[0][1] = 'water';
    g[0][2] = 'fire';
    essenceBoard.deserialize({ grid: g });
}

// ── Bauen ──────────────────────────────────────────────────────────
console.log('Bauen (Variante A)');
fresh(0, []);
check('A: genau eine Art (Lehmgolem)', golemWorkshop.kinds().length === 1 && golemWorkshop.kinds()[0].id === BASIC_GOLEM_KIND);
runeStore.add('plain', 1, 5);
check('ohne Flag golems: canCraft false', !golemWorkshop.canCraft('clay'));
check('ohne Flag golems: craft false, Runen unberührt', !golemWorkshop.craft('clay') && runeStore.total() === 5);
flags.add('golems');
check('mit Flag + Runen: canCraft', golemWorkshop.canCraft('clay'));
check('craft → 1 Golem in Werkstatt', golemWorkshop.craft('clay') && golemWorkshop.count('essence') === 1);
check('3 Runen bezahlt', runeStore.total() === 2, `total=${runeStore.total()}`);
check('zu wenig Runen: alles oder nichts', !golemWorkshop.craft('clay') && runeStore.total() === 2);
check('unbekannte Art', !golemWorkshop.canCraft('runner') && !golemWorkshop.craft('nope'));

console.log('Bauen (Variante B)');
fresh(1);
const idsB = golemWorkshop.kinds().map(k => k.id);
check('B: fünf Arten', idsB.join(',') === 'clay,runner,carrier,warden,gardener', idsB.join(','));
runeStore.add('drive', 1, 2);
check('Läufer braucht 2 Antrieb + 1 Bindung', !golemWorkshop.canCraft('runner'));
runeStore.add('plain', 1, 5);
check('plain-Runen passen unter B nicht zu Art-Kosten', !golemWorkshop.craft('runner') && runeStore.total() === 7);
runeStore.add('binding', 2, 1);
check('Läufer baubar', golemWorkshop.craft('runner') && golemWorkshop.count(undefined, 'runner') === 1);
check('Runen der Art bezahlt (Rest: 5 plain)', runeStore.total() === 5 && runeStore.total('plain') === 5);

console.log('Material');
fresh(0, ['golems', 'gate']);
runeStore.add('plain', 1, 6);
setModifier('test', 'golem.material.clay', { set: 2 });
check('Material verlangt, kein Lager → nicht baubar', !golemWorkshop.canCraft('clay'));
const mat: Record<string, number> = { clay: 3 };
const store: GolemMaterialStore = { get: id => mat[id] ?? 0, add: (id, n) => { mat[id] = (mat[id] ?? 0) + n; } };
golemWorkshop.setMaterialStore(store);
check('mit Lehm baubar, Lehm bezahlt', golemWorkshop.craft('clay') && mat.clay === 1);
check('zu wenig Lehm: alles oder nichts', !golemWorkshop.craft('clay') && runeStore.total() === 3 && mat.clay === 1);
flags.delete('gate');
check('vor Pforte kein Material (needsGate)', golemWorkshop.craft('clay') && mat.clay === 1);

// ── Werkstatt ──────────────────────────────────────────────────────
console.log('Werkstatt');
fresh(0);
runeStore.add('plain', 1, 3);
golemWorkshop.craft('clay');
oneChainBoard();
const gridBefore = JSON.stringify(essenceBoard.getGrid());
const interval = param('golem.essence.interval');
check('vor 10 s keine Kette', golemWorkshop.tick(interval - 0.5) === 0 && JSON.stringify(essenceBoard.getGrid()) === gridBefore);
check('nach 10 s genau eine Kette', golemWorkshop.tick(0.5) === 1 && golemWorkshop.playedChains() === 1);
check('Kette ausgewertet (Felder neu gewürfelt)', JSON.stringify(essenceBoard.getGrid()) !== gridBefore);
check('Werkstatt-Golem spielt keine Kette doppelt', golemWorkshop.tick(0.001) === 0);
check('kein Taint', taint.total === 0 && taint.essence === 0);

fresh(0);
runeStore.add('plain', 1, 3);
golemWorkshop.craft('clay');
deadBoard();
const before = JSON.stringify(essenceBoard.getGrid());
check('ohne gültige Kette passiert nichts', golemWorkshop.tick(interval * 5) === 0
    && JSON.stringify(essenceBoard.getGrid()) === before && taint.total === 0);
oneChainBoard();
check('wartende Kette wird höchstens einmal nachgeholt', golemWorkshop.tick(0.001) === 1 && golemWorkshop.tick(0.001) === 0);

fresh(0);
runeStore.add('plain', 1, 6);
golemWorkshop.craft('clay');
golemWorkshop.craft('clay');
check('2 Golems: 12 Ketten/min', near(golemFormulas.chainsPerSecond(golemWorkshop.count('essence')) * 60, 12));
golemWorkshop.assign('clay', 'essence', 'idle', 2);
oneChainBoard();
check('untätige Golems spielen nicht', golemWorkshop.tick(interval * 3) === 0);

console.log('Große dt');
fresh(0);
let seed = 1;
setBoardRng(() => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; });
oneChainBoard();
runeStore.add('plain', 1, 3);
golemWorkshop.craft('clay');
const lim = param('golem.essence.maxChainsPerTick');
const playedBig = golemWorkshop.tick(1e9);
check(`dt = 1e9 → höchstens ${lim} Ketten`, playedBig <= lim && playedBig > 0, `played=${playedBig}`);
check('danach kein Rückstau', golemWorkshop.tick(0.001) === 0);
check('Werkstatt mischt nie neu (kein Taint)', taint.total === 0);

// ── Welt ───────────────────────────────────────────────────────────
console.log('Welt');
fresh(1);
runeStore.add('body', 1, 10);
runeStore.add('drive', 1, 10);
runeStore.add('binding', 1, 10);
golemWorkshop.craft('clay');
golemWorkshop.craft('runner');
golemWorkshop.craft('carrier');
check('ohne Pforte: assign world false', !golemWorkshop.assign('clay', 'essence', worldSlot('earth'), 1));
flags.add('gate');
check('unbekannte Ressource false', !golemWorkshop.assign('clay', 'essence', worldSlot('nirgendwo'), 1));
check('mehr als vorhanden false', !golemWorkshop.assign('clay', 'essence', worldSlot('earth'), 2));
check('mit Pforte: assign world ok', golemWorkshop.assign('clay', 'essence', worldSlot('earth'), 1));
check('count world/earth = 1', golemWorkshop.count('world', undefined, 'earth') === 1 && golemWorkshop.count('world') === 1);
let wf = golemWorkshop.workforceFor('earth');
check('Workforce Lehmgolem = ring.base*', !!wf && wf.count === 1 && near(wf.carry, param('ring.baseCarry'))
    && near(wf.speed, param('ring.baseSpeed')) && near(wf.theta, param('ring.baseTheta')));
check('ringWorld hat Workforce', JSON.stringify(ringWorld.workforce('earth')) === JSON.stringify(wf));
check('andere Ressource: null', golemWorkshop.workforceFor('wood') === null && ringWorld.workforce('wood') === null);
golemWorkshop.assign('runner', 'essence', worldSlot('earth'), 1);
wf = golemWorkshop.workforceFor('earth');
const sR = golemFormulas.kindStats('runner');
check('gemischt: c = Mittel, v = harmon. Mittel', !!wf && wf.count === 2
    && near(wf.carry, (1 + sR.carry) / 2) && near(wf.speed, 2 / (1 + 1 / sR.speed)), JSON.stringify(wf));
setModifier('test2', 'golem.kind.runner.carry', { mult: 2 });
check('Forschung auf Art-Werte → Ringwelt nachgezogen', near(ringWorld.workforce('earth')!.carry, (1 + 2 * sR.carry) / 2));
check('zurückholen aus Welt ohne Pforte', (flags.delete('gate'), golemWorkshop.assign('runner', worldSlot('earth'), 'idle', 1))
    && golemWorkshop.count('world') === 1 && ringWorld.workforce('earth')!.count === 1);
flags.add('gate');

console.log('Hüter / Gärtner');
fresh(1, ['golems', 'gate']);
runeStore.add('body', 1, 10);
runeStore.add('binding', 1, 10);
runeStore.add('growth', 1, 10);
golemWorkshop.craft('warden');
golemWorkshop.craft('gardener');
golemWorkshop.assign('warden', 'essence', worldSlot('wood'), 1);
check('Hüter: θ = baseTheta + care', near(golemWorkshop.workforceFor('wood')!.theta,
    param('ring.baseTheta') + golemFormulas.kindStats('warden').care));
const gm0 = param('ring.res.wood.growthMult');
golemWorkshop.assign('gardener', 'essence', worldSlot('wood'), 1);
const reg = golemFormulas.kindStats('gardener').regrowth;
check('Gärtner erhöht growthMult', near(param('ring.res.wood.growthMult'), gm0 * reg), `${param('ring.res.wood.growthMult')}`);
golemWorkshop.assign('gardener', worldSlot('wood'), 'idle', 1);
check('Gärtner zurück → Modifikator weg', near(param('ring.res.wood.growthMult'), gm0)
    && !listModifiers().some(m => m.sourceId === 'golem.regrowth'));

// ── Varianten-Wechsel ──────────────────────────────────────────────
console.log('Varianten-Wechsel');
fresh(1, ['golems', 'gate']);
runeStore.add('drive', 1, 2);
runeStore.add('binding', 1, 1);
golemWorkshop.craft('runner');
golemWorkshop.assign('runner', 'essence', worldSlot('water'), 1);
let events = 0;
const off = golemWorkshop.onChange(() => events++);
setModifier('test', 'rune.strategy', { set: 0 });
check('B → A: onChange feuert', events > 0);
check('A: nur Lehmgolem baubar', golemWorkshop.kinds().map(k => k.id).join(',') === 'clay');
check('Läufer bleibt erhalten und arbeitet', golemWorkshop.count(undefined, 'runner') === 1
    && golemWorkshop.ownedKinds().includes('runner') && ringWorld.workforce('water')?.count === 1);
check('Läufer unter A nicht baubar', !golemWorkshop.canCraft('runner'));
runeStore.add('plain', 1, 3);
check('A: Lehmgolem aus plain', golemWorkshop.craft('clay'));
setModifier('test', 'rune.strategy', { set: 1 });
check('A → B: fünf Arten', golemWorkshop.kinds().length === 5);
off();

// ── Speichern ──────────────────────────────────────────────────────
console.log('Speichern');
fresh(1, ['golems', 'gate']);
runeStore.add('body', 1, 10);
runeStore.add('drive', 1, 10);
runeStore.add('binding', 1, 10);
golemWorkshop.craft('clay');
golemWorkshop.craft('clay');
golemWorkshop.craft('carrier');
golemWorkshop.assign('clay', 'essence', worldSlot('stone'), 1);
golemWorkshop.assign('carrier', 'essence', 'idle', 1);
oneChainBoard();
golemWorkshop.tick(interval);
const save = JSON.parse(JSON.stringify(golemWorkshop.serialize()));
const wfStone = JSON.stringify(golemWorkshop.workforceFor('stone'));
golemWorkshop.reset();
check('reset → keine Golems, keine Workforce', golemWorkshop.count() === 0 && ringWorld.workforce('stone') === null);
golemWorkshop.deserialize(save);
check('deserialize: Zahlen wieder da', golemWorkshop.count('essence') === 1 && golemWorkshop.count('idle') === 1
    && golemWorkshop.count('world', 'clay', 'stone') === 1 && golemWorkshop.playedChains() === 1);
check('deserialize setzt ringWorld-Workforce', JSON.stringify(ringWorld.workforce('stone')) === wfStone);
check('Roundtrip identisch', JSON.stringify(golemWorkshop.serialize()) === JSON.stringify(save));
golemWorkshop.deserialize({ version: 1, golems: { nope: { idle: 3, essence: 0, world: {} }, clay: { idle: -2, essence: 'x', world: { earth: 1.7 } } } });
check('ungültige Daten werden bereinigt', golemWorkshop.count() === 1 && golemWorkshop.count('world', 'clay', 'earth') === 1);
golemWorkshop.deserialize(null);
check('deserialize(null) → leer', golemWorkshop.count() === 0);

golemWorkshop.setFlagSource();
clearModifiers();
console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
process.exit(failed > 0 ? 1 : 0);
