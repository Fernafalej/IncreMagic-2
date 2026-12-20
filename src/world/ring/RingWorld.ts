/**
 * RingWorld — Implementierung von RingWorldApi (Owner: world-dev). Spec: specs/RING_SPEC.md.
 *
 * Zustand: je Ressource Bestand S(r) für r = 0..ringCount()−1. Kapazität, Nachwuchs und Laufzeiten kommen
 * live aus RingFormulas (also aus param('ring.…') inkl. Modifikatoren).
 *
 * tick(dt): dt wird in Teilschritte zerlegt (substepPlan). Je Teilschritt:
 *   1. Nachwuchs aller Ressourcen (exakter logistischer Schritt; M aus dem Füllstand VOR dem Schritt)
 *   2. Ernte je Ressource: Pool N·h Golem-Sekunden, von innen nach außen, Schonungsgrenze θ
 * Keine Zahlen hier — alles über RingFormulas/RingBalance.
 */
import type { Workforce } from '../../golems/workshop/GolemTypes.js';
import type { HarvestReport, RingState, RingStats, RingWorldApi, RingWorldSave } from './RingTypes.js';
import { ringResourceIds } from './RingResources.js';
import * as F from './RingFormulas.js';

// ANNAHME(W-08): Die Ringwelt verbucht Ernte nirgends selbst — sie meldet sie nur (Rückgabe von tick + onHarvest).
//                Wohin sie fließt (ResourceManager, Lager …), entscheidet die Integration.
// ANNAHME(W-14): Workforce wird nicht gespeichert; golemWorkshop setzt sie nach dem Laden per setWorkforce neu.

interface ResState {
    stock: number[];
    workforce: Workforce | null;
    smoothRate: number;
    lastRate: number;
    outermost: number;
    harvestedTotal: number;
}

class RingWorldImpl implements RingWorldApi {
    private res = new Map<string, ResState>();
    private growthFactorFn: () => number = () => 1;
    private harvestListeners = new Set<(report: HarvestReport) => void>();
    private changeListeners = new Set<() => void>();

    constructor() {
        this.reset();
    }

    // ── Abfragen ────────────────────────────────────────────────────

    resourceIds(): string[] {
        return ringResourceIds();
    }

    rings(resourceId: string): RingState[] {
        const st = this.res.get(resourceId);
        if (!st) return [];
        this.syncRingCount(resourceId, st);
        return st.stock.map((stock, r) => ({ r, cap: F.capacity(resourceId, r), stock }));
    }

    workforce(resourceId: string): Workforce | null {
        const wf = this.res.get(resourceId)?.workforce;
        return wf ? { ...wf } : null;
    }

    stats(resourceId: string): RingStats {
        const st = this.res.get(resourceId);
        let totalStock = 0;
        let totalCap = 0;
        if (st) {
            this.syncRingCount(resourceId, st);
            st.stock.forEach((s, r) => {
                totalStock += s;
                totalCap += F.capacity(resourceId, r);
            });
        }
        return {
            resourceId,
            ratePerSecond: st?.smoothRate ?? 0,
            lastRate: st?.lastRate ?? 0,
            outermostRing: st?.outermost ?? -1,
            totalStock,
            totalCap,
            harvestedTotal: st?.harvestedTotal ?? 0,
        };
    }

    // ── Steuerung ───────────────────────────────────────────────────

    setWorkforce(resourceId: string, wf: Workforce | null): void {
        const st = this.res.get(resourceId);
        if (!st) return;
        st.workforce = wf && wf.count > 0 ? { ...wf } : null;
        this.emitChange();
    }

    setGrowthFactor(fn?: () => number): void {
        this.growthFactorFn = fn ?? (() => 1);
    }

    tick(dt: number): HarvestReport[] {
        const ids = this.resourceIds();
        const amount = new Map<string, number>(ids.map((id) => [id, 0]));
        const outermost = new Map<string, number>(ids.map((id) => [id, -1]));
        const { steps, h } = F.substepPlan(dt);

        if (steps > 0) {
            const caps = new Map<string, number[]>();
            for (const id of ids) {
                const st = this.res.get(id)!;
                this.syncRingCount(id, st);
                caps.set(id, st.stock.map((_, r) => F.capacity(id, r)));
            }
            // ANNAHME(W-18): Je Teilschritt erst Nachwuchs, dann Ernte (Operator-Splitting); Kapazitäten gelten je Tick.
            for (let i = 0; i < steps; i++) {
                this.grow(ids, caps, h);
                for (const id of ids) {
                    const out = this.harvest(id, caps.get(id)!, h);
                    amount.set(id, amount.get(id)! + out.amount);
                    outermost.set(id, Math.max(outermost.get(id)!, out.outermost));
                }
            }
        }

        const reports: HarvestReport[] = ids.map((id) => ({
            resourceId: id,
            amount: amount.get(id)!,
            outermostRing: outermost.get(id)!,
        }));
        if (steps > 0) {
            for (const rep of reports) {
                const st = this.res.get(rep.resourceId)!;
                st.lastRate = rep.amount / dt;
                st.smoothRate = F.smoothRate(st.smoothRate, st.lastRate, dt);
                st.outermost = rep.outermostRing;
                st.harvestedTotal += rep.amount;
            }
            for (const rep of reports) for (const cb of this.harvestListeners) cb(rep);
            this.emitChange();
        }
        return reports;
    }

    // ── Ereignisse ──────────────────────────────────────────────────

    onHarvest(cb: (report: HarvestReport) => void): () => void {
        this.harvestListeners.add(cb);
        return () => this.harvestListeners.delete(cb);
    }

    onChange(cb: () => void): () => void {
        this.changeListeners.add(cb);
        return () => this.changeListeners.delete(cb);
    }

    // ── Speichern ───────────────────────────────────────────────────

    serialize(): RingWorldSave {
        const stocks: Record<string, number[]> = {};
        const harvested: Record<string, number> = {};
        for (const [id, st] of this.res) {
            stocks[id] = [...st.stock];
            harvested[id] = st.harvestedTotal;
        }
        return { version: 1, stocks, harvested };
    }

    deserialize(data: unknown): void {
        const workforces = new Map([...this.res].map(([id, st]) => [id, st.workforce]));
        this.res.clear();
        const save = (data && typeof data === 'object' ? data : {}) as Partial<RingWorldSave>;
        for (const id of this.resourceIds()) {
            const st = this.freshState(id);
            const saved = save.stocks?.[id];
            if (Array.isArray(saved)) {
                st.stock = st.stock.map((full, r) => {
                    const v = saved[r];
                    // ANNAHME(W-15): Fehlende/ungültige Ringe im Spielstand starten voll; Werte über Cap werden gekappt.
                    return typeof v === 'number' && Number.isFinite(v) ? Math.min(full, Math.max(0, v)) : full;
                });
            }
            const hv = save.harvested?.[id];
            st.harvestedTotal = typeof hv === 'number' && Number.isFinite(hv) ? hv : 0;
            st.workforce = workforces.get(id) ?? null;
            this.res.set(id, st);
        }
        this.emitChange();
    }

    reset(): void {
        this.res.clear();
        for (const id of this.resourceIds()) this.res.set(id, this.freshState(id));
        this.emitChange();
    }

    // ── Intern ──────────────────────────────────────────────────────

    private freshState(id: string): ResState {
        const stock: number[] = [];
        for (let r = 0; r < F.ringCount(); r++) stock.push(F.capacity(id, r));
        return { stock, workforce: null, smoothRate: 0, lastRate: 0, outermost: -1, harvestedTotal: 0 };
    }

    // ANNAHME(W-20): Sinkt Cap (Modifikator), wird überschüssiger Bestand beim nächsten Schritt gekappt (logisticStep klemmt auf 1).
    /** Ringanzahl kann sich per Modifikator ändern: neue Ringe starten voll, überzählige fallen weg. */
    private syncRingCount(id: string, st: ResState): void {
        const n = F.ringCount();
        while (st.stock.length < n) st.stock.push(F.capacity(id, st.stock.length));
        if (st.stock.length > n) st.stock.length = n;
    }

    private grow(ids: string[], caps: Map<string, number[]>, h: number): void {
        const world = this.growthFactorFn();
        // Füllstände VOR dem Schritt (Abhängigkeiten sollen nicht von der Reihenfolge abhängen)
        const fills = new Map<string, number[]>();
        for (const id of ids) {
            const cap = caps.get(id)!;
            fills.set(id, this.res.get(id)!.stock.map((s, r) => (cap[r] > 0 ? s / cap[r] : 0)));
        }
        for (const id of ids) {
            const st = this.res.get(id)!;
            const cap = caps.get(id)!;
            const fill = fills.get(id)!;
            const g = F.growthRate(id);
            const eps = F.seedFraction(id);
            for (let r = 0; r < st.stock.length; r++) {
                if (cap[r] <= 0) {
                    st.stock[r] = 0;
                    continue;
                }
                const m = F.growthModifier(id, (src) => fills.get(src)?.[r] ?? 0, world);
                st.stock[r] = F.logisticStep(fill[r], g * m, eps, h) * cap[r];
            }
        }
    }

    private harvest(id: string, cap: number[], h: number): { amount: number; outermost: number } {
        const st = this.res.get(id)!;
        if (!st.workforce) return { amount: 0, outermost: -1 };
        const wf = F.effectiveWorkforce(st.workforce);
        let rest = wf.count * h; // Golem-Sekunden
        if (rest <= 0 || wf.carry <= 0 || wf.speed <= 0) return { amount: 0, outermost: -1 };
        const done = rest * Number.EPSILON;
        let amount = 0;
        let outermost = -1;
        for (let r = 0; r < st.stock.length && rest > done; r++) {
            const avail = F.harvestable(st.stock[r], cap[r], wf.theta);
            if (avail <= 0) continue;
            const T = F.roundTripTime(r, wf.speed);
            const take = Math.min(avail, (rest / T) * wf.carry);
            if (take <= 0) continue;
            st.stock[r] -= take;
            rest -= (take / wf.carry) * T;
            amount += take;
            outermost = r; // ANNAHME(W-19): „Arbeitsring“ = Ring, in dem tatsächlich geerntet wurde (Durchlaufen zählt nicht).
        }
        return { amount, outermost };
    }

    private emitChange(): void {
        for (const cb of this.changeListeners) cb();
    }
}

export const ringWorld: RingWorldApi = new RingWorldImpl();
