/**
 * rune-check — Prüfskript für die Runenschmiede (specs/RUNE_SPEC.md).
 * Aufruf: npx tsx scripts/rune-check.ts
 */
import {
    essenceStore, taint, boardState, param, setModifier, clearModifiers, setBoardRng,
} from '../src/board/index.js';
import {
    runeStore, runeForge, runeState, runeFormulas, TRIAD_KIND_ID, RATIO_KIND_IDS, type ForgeInput,
} from '../src/runes/index.js';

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

function fresh(strategy: 0 | 1): void {
    clearModifiers();
    setBoardRng(() => 0.5);
    boardState.reset();
    runeState.reset();
    setModifier('test', 'rune.strategy', { set: strategy });
}

function stock(items: [string, number, number][]): void {
    for (const [id, tier, n] of items) essenceStore.distillates.add(id, tier, n);
}

const triad = (e: number, w: number, f: number): ForgeInput => [
    { id: 'earth', tier: e, count: 1 }, { id: 'water', tier: w, count: 1 }, { id: 'fire', tier: f, count: 1 },
];

// ── Umschalten ─────────────────────────────────────────────────────
console.log('Variante');
clearModifiers();
check('Standard ist B (ratio)', runeForge.strategy().id === 'ratio' && param('rune.strategy') === 1);
let stateEvents = 0;
const off = runeState.onChange(() => stateEvents++);
setModifier('test', 'rune.strategy', { set: 0 });
check('setModifier → A (triad) live', runeForge.strategy().id === 'triad');
check('runeState.onChange feuert beim Wechsel', stateEvents === 1, `events=${stateEvents}`);
check('A: genau eine Art', runeForge.kinds().length === 1 && runeForge.kinds()[0].id === TRIAD_KIND_ID);
setModifier('test', 'rune.strategy', { set: 1 });
check('zurück zu B', runeForge.strategy().id === 'ratio');
check('B: Arten mit Verhältnis', runeForge.kinds().length === RATIO_KIND_IDS.length
    && runeForge.kinds().every(k => k.ratio !== undefined));
const body = runeForge.kinds().find(k => k.id === 'body');
check('Körper = 2:1:0', !!body?.ratio && body.ratio.earth === 2 && body.ratio.water === 1 && body.ratio.fire === 0);
off();

// ── A Dreiklang ────────────────────────────────────────────────────
console.log('A Dreiklang');
fresh(0);
stock([['earth', 2, 1], ['water', 2, 1], ['fire', 2, 1]]);
let p = runeForge.preview(triad(2, 2, 2));
check('gleiche Stufen → ok, Stufe 2, Güte 1, kein Taint', p.ok && p.tier === 2 && near(p.quality, 1) && p.taint === 0);
let r = runeForge.forge(triad(2, 2, 2));
check('schmieden → 1 Rune plain/2', r.ok && r.produced === 1 && runeStore.get(TRIAD_KIND_ID, 2) === 1);
check('Destillate entnommen', essenceStore.distillates.all().length === 0);
check('kein Taint', taint.rune === 0 && taint.total === 0);

fresh(0);
stock([['earth', 2, 1], ['water', 2, 1], ['fire', 3, 1]]);
p = runeForge.preview(triad(2, 2, 3));
// Werte 3 + 3 + 9 = 15; Differenz 9 − 3 = 6 → Taint 0.6, Güte 9/15
check('abweichende Stufen → niedrigste Stufe', p.ok && p.tier === 2);
check('Differenz wird Taint (0.6)', near(p.taint, 0.6), `taint=${p.taint}`);
check('Güte = 9/15', near(p.quality, 9 / 15), `q=${p.quality}`);
r = runeForge.forge(triad(2, 2, 3));
check('Taint auf Stufe rune + gesamt', near(taint.rune, 0.6) && near(taint.total, 0.6));

fresh(0);
stock([['earth', 2, 1], ['water', 2, 1]]);
p = runeForge.preview([{ id: 'earth', tier: 2, count: 1 }, { id: 'water', tier: 2, count: 1 }]);
check('fehlende Essenz → nicht ok', !p.ok && p.reasonKey === 'rune.reason.triadShape');
r = runeForge.forge(triad(2, 2, 2));
check('kein Feuer im Lager → missing, nichts verbraucht', !r.ok && r.reasonKey === 'rune.reason.missing'
    && essenceStore.distillates.get('earth', 2) === 1 && essenceStore.distillates.get('water', 2) === 1
    && runeStore.all().length === 0 && taint.rune === 0);
p = runeForge.preview([...triad(2, 2, 2), { id: 'earth', tier: 3, count: 1 }]);
check('zwei Stufen einer Essenz → nicht ok', !p.ok);
p = runeForge.preview([{ id: 'aether', tier: 2, count: 1 }]);
check('Äther → badEssence', !p.ok && p.reasonKey === 'rune.reason.badEssence');
check('leere Eingabe → empty', runeForge.preview([]).reasonKey === 'rune.reason.empty');

// ── B Rezept-Verhältnis ────────────────────────────────────────────
console.log('B Rezept-Verhältnis');
fresh(1);
stock([['earth', 2, 2], ['water', 2, 1]]);
const bodyMix: ForgeInput = [{ id: 'earth', tier: 2, count: 2 }, { id: 'water', tier: 2, count: 1 }];
p = runeForge.preview(bodyMix);
check('2 Erde + 1 Wasser (Stufe 2) → Körper/2, Güte 1, kein Taint',
    p.ok && p.kind === 'body' && p.tier === 2 && near(p.quality, 1) && p.taint === 0, JSON.stringify(p));
r = runeForge.forge(bodyMix);
check('schmieden → body/2 im Lager, Destillate weg', r.ok && runeStore.get('body', 2) === 1
    && essenceStore.distillates.all().length === 0 && taint.rune === 0);

fresh(1);
const driveMix: ForgeInput = [{ id: 'fire', tier: 2, count: 2 }, { id: 'water', tier: 2, count: 1 }];
check('2 Feuer + 1 Wasser → Antrieb', runeForge.strategy().preview(driveMix).kind === 'drive');
check('je 1 → Bindung', runeForge.strategy().preview(triad(2, 2, 2)).kind === 'binding');

fresh(1);
stock([['earth', 2, 3], ['water', 2, 1]]);
const lopsided: ForgeInput = [{ id: 'earth', tier: 2, count: 3 }, { id: 'water', tier: 2, count: 1 }];
p = runeForge.preview(lopsided);
// Mischung 9:3:0 = 3:1:0 gegen 2:1:0 → Güte 2/3 + 1/4 = 11/12; passend 11, Rune Stufe 2 (9), off 1, Überschuss 2
check('unausgewogen → Güte < 1', p.ok && p.kind === 'body' && near(p.quality, 11 / 12), JSON.stringify(p));
check('unausgewogen → Taint (off 1·0.1 + Überschuss 2·0.1 = 0.3)', near(p.taint, 0.3), `taint=${p.taint}`);
r = runeForge.forge(lopsided);
check('Taint landet auf rune', near(taint.rune, 0.3));

fresh(1);
setModifier('test2', 'rune.ratio.minQuality', { set: 0.9 });
p = runeForge.strategy().preview([{ id: 'earth', tier: 3, count: 1 }]);
check('zu weit vom Verhältnis → tooFar', !p.ok && p.reasonKey === 'rune.reason.tooFar');
setModifier('test2', 'rune.ratio.minQuality', { set: 0.5 });
p = runeForge.strategy().preview([{ id: 'earth', tier: 2, count: 1 }]);
check('zu wenig Wert → tooLittle', !p.ok && p.reasonKey === 'rune.reason.tooLittle');
check('ratioTier: 27 → Stufe 3, 26 → Stufe 2', runeFormulas.ratioTier(27) === 3 && runeFormulas.ratioTier(26) === 2);
setModifier('test3', 'rune.kind.body.fire', { set: 1 });
check('Verhältnis per Modifikator änderbar', runeForge.kinds().find(k => k.id === 'body')?.ratio?.fire === 1);

// ── Live-Umschalten der Vorschau ───────────────────────────────────
console.log('Umschalten');
fresh(1);
stock([['earth', 2, 1], ['water', 2, 1], ['fire', 2, 1]]);
check('B: Dreiklang-Eingabe → binding', runeForge.preview(triad(2, 2, 2)).kind === 'binding');
setModifier('test', 'rune.strategy', { set: 0 });
check('A: gleiche Eingabe → plain', runeForge.preview(triad(2, 2, 2)).kind === TRIAD_KIND_ID);

// ── Runenlager: Kosten ─────────────────────────────────────────────
console.log('Runenlager');
fresh(1);
runeStore.add('body', 2, 2);
runeStore.add('body', 3, 1);
runeStore.add('drive', 2, 1);
check('canAfford body×3', runeStore.canAfford([{ kind: 'body', count: 3 }]));
check('nicht: body×4', !runeStore.canAfford([{ kind: 'body', count: 4 }]));
check('pay alles oder nichts', !runeStore.pay([{ kind: 'body', count: 2 }, { kind: 'drive', count: 2 }])
    && runeStore.get('body', 2) === 2 && runeStore.get('drive', 2) === 1);
check('pay nimmt niedrigste Stufe zuerst', runeStore.pay([{ kind: 'body', count: 1 }])
    && runeStore.get('body', 2) === 1 && runeStore.get('body', 3) === 1);
check('minTier wird beachtet', runeStore.pay([{ kind: 'body', minTier: 3, count: 1 }])
    && runeStore.get('body', 3) === 0 && runeStore.get('body', 2) === 1);
check('beliebige Art', runeStore.pay([{ count: 2 }]) && runeStore.total() === 0);

fresh(1);
runeStore.add(TRIAD_KIND_ID, 2, 2);
check('B: plain passt nicht zu body', !runeStore.canAfford([{ kind: 'body', count: 1 }]));
setModifier('test', 'rune.strategy', { set: 0 });
check('A: jede Art passt (kindMatches)', runeStore.canAfford([{ kind: 'body', count: 2 }]));
check('A: pay mit Art-Kosten', runeStore.pay([{ kind: 'drive', count: 2 }]) && runeStore.total() === 0);

// ── Speichern ──────────────────────────────────────────────────────
console.log('Speichern');
fresh(1);
runeStore.add('body', 2, 3);
runeStore.add('growth', 4, 1);
const save = JSON.parse(JSON.stringify(runeState.serialize()));
runeState.reset();
check('reset leert', runeStore.all().length === 0);
runeState.deserialize(save);
check('serialize/deserialize Rundreise', runeStore.get('body', 2) === 3 && runeStore.get('growth', 4) === 1);
runeState.deserialize({ store: [{ kind: 'x', tier: 1, count: -5 }, null as never] });
check('ungültige Daten werden ignoriert', runeStore.all().length === 0);
runeState.deserialize(undefined);
check('deserialize(undefined) → leer', runeStore.all().length === 0);

clearModifiers();
console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
process.exit(failed > 0 ? 1 : 0);
