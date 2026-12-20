/**
 * ring-check — Prüfskript für die Ringwelt (specs/RING_SPEC.md, PHASE2_CONTRACTS §4).
 * Aufruf: npx tsx scripts/ring-check.ts
 */
import { ringWorld, ringFormulas as F, type HarvestReport } from '../src/world/ring/index.js';
import { setModifier, clearModifiers, param } from '../src/board/index.js';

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
const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const stockOf = (id: string) => sum(ringWorld.rings(id).map((r) => r.stock));
const amountOf = (reps: HarvestReport[], id: string) => reps.find((r) => r.resourceId === id)?.amount ?? 0;

function fresh(): void {
    clearModifiers();
    ringWorld.setGrowthFactor();
    ringWorld.reset();
}

/** Parameter der Probesimulation aus dem Konzept: g = 0,05/s, K = 10, c = 1, v = 1, t_ernte = 2. */
function conceptParams(): void {
    setModifier('check', 'ring.primeGrowth', { set: 0 });
    setModifier('check', 'ring.growthBase', { set: 0.05 });
    setModifier('check', 'ring.res.earth.growthMult', { set: 1 });
    setModifier('check', 'ring.res.earth.density', { set: 10 });
    setModifier('check', 'ring.res.earth.epsilon', { set: 0.01 });
    setModifier('check', 'ring.harvestTime', { set: 2 });
}

/** Gleichgewichts-Ertrag/s für Erde mit n Golems und Schonungsgrenze θ. */
function equilibrium(n: number, theta: number): { rate: number; outer: number } {
    fresh();
    conceptParams();
    ringWorld.setWorkforce('earth', { count: n, carry: 1, speed: 1, theta });
    for (let i = 0; i < 200; i++) ringWorld.tick(100);
    let got = 0;
    for (let i = 0; i < 20; i++) got += amountOf(ringWorld.tick(100), 'earth');
    return { rate: got / 2000, outer: ringWorld.stats('earth').outermostRing };
}

// ── 1. Formeln ──────────────────────────────────────────────────────
console.log('Formeln');
fresh();
check('A(r) = π(2r+1)', near(F.ringArea(0), Math.PI) && near(F.ringArea(3), 7 * Math.PI));
check('Cap = K·A (Erde flach)', near(F.capacity('earth', 4), param('ring.res.earth.density') * 9 * Math.PI));
check('Wasser: Fluss in Ring 5–7', F.density('water', 6) > F.density('water', 4) && F.density('water', 8) < F.density('water', 7));
check('Stein nimmt nach außen zu', F.density('stone', 10) > F.density('stone', 0));
check('Schilf nur im Fluss', F.capacity('reed', 0) === 0 && F.capacity('reed', 5) > 0 && F.capacity('reed', 8) === 0);
check('g: Erde > Holz > Stein', F.growthRate('earth') > F.growthRate('wood') && F.growthRate('wood') > F.growthRate('stone'));
check('T(r) = 2(r+0,5)/v + t_ernte', near(F.roundTripTime(3, 2), 3.5 + param('ring.harvestTime')));
check('harvestable = max(0, S − θ·Cap)', F.harvestable(10, 20, 0.25) === 5 && F.harvestable(3, 20, 0.25) === 0);
check('dependencyFactor(0,5; 0) = 0,5', near(F.dependencyFactor(0.5, 0), 0.5) && near(F.dependencyFactor(0.5, 1), 1));
{
    // Exakter Schritt = viele kleine Euler-Schritte
    let u = 0.1;
    for (let i = 0; i < 100000; i++) u += 0.0001 * 0.3 * (u + 0.01) * (1 - u);
    check('logisticStep exakt (vs. feiner Euler)', near(F.logisticStep(0.1, 0.3, 0.01, 10), u, 1e-4), `${F.logisticStep(0.1, 0.3, 0.01, 10)} vs ${u}`);
    check('logisticStep: voll bleibt voll, kahl+ε=0 bleibt kahl',
        F.logisticStep(1, 1, 0.01, 5) === 1 && F.logisticStep(0, 1, 0, 1e6) === 0);
    check('logisticStep: kahl+ε>0 erholt sich', F.logisticStep(0, 0.05, 0.01, 1000) > 0.9);
    check('logisticStep: riesiges h stabil in [0,1]', F.logisticStep(0.3, 10, 0.01, 1e9) === 1);
}
check('substepPlan: 2,5 s → 3 Schritte', F.substepPlan(2.5).steps === 3 && near(F.substepPlan(2.5).h * 3, 2.5));
check('substepPlan: Offline gedeckelt', F.substepPlan(1e9).steps === param('ring.maxSteps'));

// ── 2. Erhalt und Reihenfolge ───────────────────────────────────────
console.log('Ernte');
fresh();
setModifier('check', 'ring.growthBase', { set: 0 }); // kein Nachwuchs → Ernte = Bestandsabnahme
ringWorld.setWorkforce('earth', { count: 5, carry: 1, speed: 1, theta: 0 });
{
    const before = stockOf('earth');
    let harvested = 0;
    let fromCb = 0;
    const off = ringWorld.onHarvest((rep) => { if (rep.resourceId === 'earth') fromCb += rep.amount; });
    for (let i = 0; i < 50; i++) harvested += amountOf(ringWorld.tick(7.3), 'earth');
    off();
    check('Erhalt: geerntet = Bestandsabnahme', harvested > 0 && near(before - stockOf('earth'), harvested, 1e-9),
        `${before - stockOf('earth')} vs ${harvested}`);
    check('onHarvest meldet dieselbe Menge', near(fromCb, harvested));
    check('andere Ressourcen unberührt', near(stockOf('wood'), sum(ringWorld.rings('wood').map((r) => r.cap))));
    const rings = ringWorld.rings('earth');
    const outer = ringWorld.stats('earth').outermostRing;
    check('innen → außen: innere Ringe leer, äußere voll',
        rings[0].stock < 1e-9 && outer >= 1 && rings.slice(outer + 1).every((r) => near(r.stock, r.cap)),
        `outer=${outer}`);
}
fresh();
setModifier('check', 'ring.growthBase', { set: 0 });
ringWorld.setWorkforce('earth', { count: 1, carry: 1, speed: 1, theta: 0 });
{
    const rep = ringWorld.tick(3); // genau eine Runde in Ring 0: T(0) = 1 + 2 = 3 s
    check('1 Golem, 3 s, Ring 0 → 1 Einheit', near(amountOf(rep, 'earth'), 1) && rep[0].outermostRing === 0);
    ringWorld.setWorkforce('earth', null);
    check('ohne Workforce keine Ernte', amountOf(ringWorld.tick(10), 'earth') === 0);
}

// ── 3. Gleichgewicht (Tabelle aus dem Konzept) ──────────────────────
console.log('Gleichgewicht (g=0,05, K=10, c=1, v=1, t=2)');
const e1 = equilibrium(1, 0);
const e10 = equilibrium(10, 0);
const e100 = equilibrium(100, 0);
const e100s = equilibrium(100, 0.5);
console.log(`       1 Golem: ${e1.rate.toFixed(3)}/s (Ring ≤ ${e1.outer})   10: ${e10.rate.toFixed(3)}/s (≤ ${e10.outer})` +
    `   100: ${e100.rate.toFixed(3)}/s (≤ ${e100.outer})   100 θ=0,5: ${e100s.rate.toFixed(3)}/s (≤ ${e100s.outer})`);
check('1 Golem ≈ 0,33/s', Math.abs(e1.rate - 0.33) < 0.03);
check('10 Golems ≈ 1,45/s', Math.abs(e10.rate - 1.45) < 0.15);
check('100 Golems ≈ 6,14/s', Math.abs(e100.rate - 6.14) < 0.6);
check('100 Golems θ=0,5 ≈ 11,08/s', Math.abs(e100s.rate - 11.08) < 1.1);
check('θ=0,5 > θ=0 bei vielen Golems', e100s.rate > e100.rate);
check('abnehmender Grenzertrag', e100.rate / 100 < e10.rate / 10 && e10.rate / 10 < e1.rate);
check('mehr Golems → weiter hinaus', e100.outer > e10.outer && e10.outer >= e1.outer);

// ── 4. Abhängigkeit Holz ← Wasser, Wachstumsfaktor ──────────────────
console.log('Abhängigkeiten');
function woodRegrowth(drainWater: boolean, world = 1): number {
    fresh();
    ringWorld.setGrowthFactor(() => world);
    const s = ringWorld.serialize() as { version: 1; stocks: Record<string, number[]> };
    s.stocks.wood = s.stocks.wood.map((v) => v * 0.5);
    if (drainWater) s.stocks.water = s.stocks.water.map(() => 0);
    ringWorld.deserialize(s);
    const before = stockOf('wood');
    ringWorld.tick(1);
    return stockOf('wood') - before;
}
{
    const wet = woodRegrowth(false);
    const dry = woodRegrowth(true);
    check('Holz wächst ohne Wasser langsamer (≈ halb)', dry > 0 && dry < wet && near(dry / wet, 0.5, 0.05), `${dry} / ${wet}`);
    const slow = woodRegrowth(false, 0.25);
    check('setGrowthFactor wirkt auf Nachwuchs', slow > 0 && slow < wet);
    const reedGrowth = (drainWater: boolean): number => {
        fresh();
        const s = ringWorld.serialize() as { version: 1; stocks: Record<string, number[]> };
        s.stocks.reed = s.stocks.reed.map((v) => v * 0.5);
        if (drainWater) s.stocks.water = s.stocks.water.map(() => 0);
        ringWorld.deserialize(s);
        const before = stockOf('reed');
        ringWorld.tick(1);
        return stockOf('reed') - before;
    };
    check('Schilf wächst nur mit Wasser (M = Füllung Wasser)', reedGrowth(false) > 0 && reedGrowth(true) === 0);
}

// ── 5. Speichern / Laden ────────────────────────────────────────────
console.log('Speichern');
fresh();
ringWorld.setWorkforce('wood', { count: 20, carry: 1, speed: 1, theta: 0 });
ringWorld.tick(500);
{
    const saved = JSON.parse(JSON.stringify(ringWorld.serialize()));
    const woodBefore = ringWorld.rings('wood').map((r) => r.stock);
    const total = ringWorld.stats('wood').harvestedTotal;
    ringWorld.reset();
    check('reset füllt alle Ringe', near(stockOf('wood'), sum(ringWorld.rings('wood').map((r) => r.cap))));
    ringWorld.deserialize(saved);
    check('deserialize stellt Bestand her', ringWorld.rings('wood').every((r, i) => near(r.stock, woodBefore[i])));
    check('deserialize stellt Gesamternte her', near(ringWorld.stats('wood').harvestedTotal, total));
    ringWorld.deserialize({ version: 1, stocks: { earth: [1, 'x', -5] } });
    const er = ringWorld.rings('earth');
    check('ungültige Daten → gekappt/voll', near(er[0].stock, 1) && near(er[1].stock, er[1].cap) && er[2].stock === 0 && near(er[3].stock, er[3].cap));
    ringWorld.deserialize(null);
    check('deserialize(null) → volle Welt', near(stockOf('earth'), sum(ringWorld.rings('earth').map((r) => r.cap))));
}

// ── 6. Großes dt (Offline) ──────────────────────────────────────────
console.log('Offline');
function offline(chunks: number, chunk: number): { harvest: number; stock: number } {
    fresh();
    for (const id of ringWorld.resourceIds()) ringWorld.setWorkforce(id, { count: 30, carry: 1, speed: 1, theta: 0.2 });
    let harvest = 0;
    for (let i = 0; i < chunks; i++) harvest += sum(ringWorld.tick(chunk).map((r) => r.amount));
    return { harvest, stock: sum(ringWorld.resourceIds().map(stockOf)) };
}
{
    const a = offline(1, 18000);
    const b = offline(18000, 1);
    check('5 h in einem Tick = 18000 Ticks à 1 s', near(a.harvest, b.harvest, 1e-6) && near(a.stock, b.stock, 1e-6),
        `${a.harvest} vs ${b.harvest}`);
    const a2 = offline(1, 36000); // über ring.maxSteps → längere Teilschritte
    const b2 = offline(36000, 1);
    check('10 h in einem Tick ≈ 36000 Ticks à 1 s (±1 %)', near(a2.harvest, b2.harvest, 0.01), `${a2.harvest} vs ${b2.harvest}`);
    const c = offline(1, 30 * 24 * 3600); // 30 Tage → Teilschritte gedeckelt (länger als maxStep)
    const allFinite = ringWorld.resourceIds().every((id) =>
        ringWorld.rings(id).every((r) => Number.isFinite(r.stock) && r.stock >= 0 && r.stock <= r.cap + 1e-9));
    check('30 Tage in einem Tick stabil (0 ≤ S ≤ Cap, endlich)', allFinite && Number.isFinite(c.harvest) && c.harvest > 0);
    const rate = c.harvest / (30 * 24 * 3600);
    const ref = offline(2000, 50).harvest / 100000;
    check('Offline-Rate ≈ Rate im Normalbetrieb (±25 %)', Math.abs(rate - ref) < 0.25 * ref, `${rate} vs ${ref}`);
}

clearModifiers();
console.log(`\n${passed} ok, ${failed} fehlgeschlagen`);
if (failed > 0) process.exit(1);
