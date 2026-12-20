/**
 * GolemWorkshop — Zustand und Logik der neuen Golems (Owner: golem-dev, PHASE2_CONTRACTS §3, specs/GOLEM2_SPEC.md).
 *
 * - Bauen: braucht Flag 'golems' („Golemkunst“), zahlt Runen alles-oder-nichts (runeStore.pay), ggf. Material.
 * - Plätze je Art: 'idle' (untätig), 'essence' (Werkstatt: spielt das Essenzbrett), `world:<res>` (Ringwelt, Flag 'gate').
 * - tick(dt): Werkstatt-Golems spielen je golem.essence.interval s eine Kette über essenceBoard.findFirstValidChain()
 *   + playChain() — immer die erste gültige Kette, nie neu mischen (kein Taint).
 * - workforceFor(res) / syncWorkforce(): Ringwelt-Arbeitskraft je Ressource (ringWorld.setWorkforce).
 */
import { essenceBoard, onModifiersChanged, setModifier, removeModifier, listModifiers, isParamKey } from '../../board/index.js';
import { runeForge, runeStore, runeState } from '../../runes/index.js';
import { workshopResearch, type ResearchFlag } from '../../research/workshop/index.js';
import { ringWorld } from '../../world/ring/index.js';
import type { GolemKindDef, GolemMaterialStore, GolemSave, GolemSlot, GolemTask, Workforce } from './GolemTypes.js';
import { availableGolemKinds, golemKindDef, isGolemKind } from './GolemKinds.js';
import {
    aggregateWorkforce, essenceProgress, maxChainsPerTick, maxPending, materialNeeded, parseSlot, regrowthFactor,
    type GolemGroup,
} from './GolemFormulas.js';

type FlagSource = (flag: ResearchFlag) => boolean;

interface KindCounts {
    idle: number;
    essence: number;
    world: Map<string, number>;
}

/** Quelle der Nachwuchs-Modifikatoren (ring.res.<id>.growthMult). */
const REGROWTH_SOURCE = 'golem.regrowth';

const defaultFlags: FlagSource = flag => workshopResearch.hasFlag(flag);

function validCount(n: unknown): number {
    return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

class GolemWorkshopImpl {
    private golems = new Map<string, KindCounts>();
    private progress = 0;
    private chainsPlayed = 0;
    private flags: FlagSource = defaultFlags;
    private materials: GolemMaterialStore | null = null;
    private listeners = new Set<() => void>();
    private syncing = false;

    constructor() {
        workshopResearch.onChange(() => this.emit());
        runeState.onChange(() => this.emit());
        // Arten-Werte / ring.base* können sich durch Forschung ändern → Ringwelt nachziehen.
        onModifiersChanged(() => this.syncWorkforce());
    }

    // ── Verdrahtung ─────────────────────────────────────────────────

    /** Flag-Quelle (Tests/Integration). Ohne Argument → workshopResearch.hasFlag. */
    setFlagSource(fn?: FlagSource): void {
        this.flags = fn ?? defaultFlags;
        this.emit();
    }

    /** Lager für Welt-Material (Lehm, Holz, Schilf). Ohne Argument → keins (Materialkosten > 0 sind dann nicht bezahlbar). */
    setMaterialStore(store?: GolemMaterialStore): void {
        this.materials = store ?? null;
        this.emit();
    }

    hasFlag(flag: ResearchFlag): boolean {
        return this.flags(flag);
    }

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    // ── Arten & Bauen ───────────────────────────────────────────────

    /** Unter der aktiven Runen-Variante baubare Arten. */
    kinds(): GolemKindDef[] {
        return availableGolemKinds();
    }

    /** Beschreibung einer beliebigen bekannten Art (auch wenn gerade nicht baubar). */
    kindDef(kind: string): GolemKindDef {
        return golemKindDef(kind);
    }

    /** Arten, von denen der Spieler Golems besitzt (auch solche, die unter der aktiven Variante nicht baubar sind). */
    ownedKinds(): string[] {
        return [...this.golems.entries()].filter(([, c]) => this.totalOf(c) > 0).map(([k]) => k);
    }

    /** Material, das ein Golem dieser Art jetzt kostet (leer, solange es nicht verlangt wird). */
    materialCost(kind: string): Record<string, number> {
        return materialNeeded(this.hasFlag('gate')) ? golemKindDef(kind).material : {};
    }

    private hasMaterial(kind: string): boolean {
        const need = Object.entries(this.materialCost(kind));
        if (need.length === 0) return true;
        const store = this.materials;
        return store !== null && need.every(([id, n]) => store.get(id) >= n);
    }

    canCraft(kind: string): boolean {
        if (!this.hasFlag('golems')) return false;
        const def = this.kinds().find(k => k.id === kind);
        if (!def) return false;
        return runeStore.canAfford(def.cost) && this.hasMaterial(kind);
    }

    // ANNAHME(G-07): Ein neuer Golem geht sofort in die Werkstatt ('essence'), weil unbeschäftigte Golems das Brett spielen.
    /** Baut einen Golem (alles oder nichts). */
    craft(kind: string): boolean {
        if (!this.canCraft(kind)) return false;
        const def = this.kinds().find(k => k.id === kind)!;
        if (!runeStore.pay(def.cost)) return false;
        const store = this.materials;
        if (store) for (const [id, n] of Object.entries(this.materialCost(kind))) store.add(id, -n);
        this.counts(kind).essence++;
        this.emit();
        return true;
    }

    // ── Zählen & Zuordnen ───────────────────────────────────────────

    private counts(kind: string): KindCounts {
        let c = this.golems.get(kind);
        if (!c) {
            c = { idle: 0, essence: 0, world: new Map() };
            this.golems.set(kind, c);
        }
        return c;
    }

    private totalOf(c: KindCounts): number {
        let n = c.idle + c.essence;
        for (const v of c.world.values()) n += v;
        return n;
    }

    private worldOf(c: KindCounts, resourceId?: string): number {
        if (resourceId !== undefined) return c.world.get(resourceId) ?? 0;
        let n = 0;
        for (const v of c.world.values()) n += v;
        return n;
    }

    /**
     * Anzahl Golems. task weggelassen = alle; kind weggelassen = alle Arten;
     * resourceId nur bei task 'world' (weggelassen = alle Ressourcen).
     */
    count(task?: GolemTask, kind?: string, resourceId?: string): number {
        let n = 0;
        for (const [k, c] of this.golems) {
            if (kind !== undefined && k !== kind) continue;
            if (task === undefined) n += this.totalOf(c);
            else if (task === 'idle') n += c.idle;
            else if (task === 'essence') n += c.essence;
            else n += this.worldOf(c, resourceId);
        }
        return n;
    }

    /** Anzahl Golems einer Art auf einem Platz. */
    countAt(kind: string, slot: GolemSlot): number {
        const p = parseSlot(slot);
        if (!p) return 0;
        return this.count(p.task, kind, p.resourceId);
    }

    // ANNAHME(G-13): Ohne 'gate' ist nur das Hinschicken gesperrt; Golems in der Welt arbeiten weiter und können
    //               jederzeit zurückgerufen werden. Zuordnung ist alles oder nichts (n ganzzahlig ≥ 1).
    /**
     * Verschiebt n Golems einer Art von einem Platz zum anderen (alles oder nichts).
     * Plätze: 'idle' | 'essence' | `world:<resourceId>` (Helfer worldSlot()). Ein Welt-Platz (Ziel) braucht Flag 'gate'
     * und eine Ressource der Ringwelt. Zurückholen aus der Welt geht immer.
     */
    assign(kind: string, from: GolemSlot, to: GolemSlot, n: number = 1): boolean {
        const src = parseSlot(from);
        const dst = parseSlot(to);
        const amount = validCount(n);
        if (!src || !dst || amount <= 0 || from === to) return false;
        if (dst.task === 'world') {
            if (!this.hasFlag('gate')) return false;
            if (!ringWorld.resourceIds().includes(dst.resourceId!)) return false;
        }
        const c = this.golems.get(kind);
        if (!c || this.countAt(kind, from) < amount) return false;

        if (src.task === 'idle') c.idle -= amount;
        else if (src.task === 'essence') c.essence -= amount;
        else {
            const left = (c.world.get(src.resourceId!) ?? 0) - amount;
            if (left > 0) c.world.set(src.resourceId!, left);
            else c.world.delete(src.resourceId!);
        }
        if (dst.task === 'idle') c.idle += amount;
        else if (dst.task === 'essence') c.essence += amount;
        else c.world.set(dst.resourceId!, (c.world.get(dst.resourceId!) ?? 0) + amount);

        if (this.count('essence') === 0) this.progress = 0;
        if (src.task === 'world' || dst.task === 'world') this.syncWorkforce();
        this.emit();
        return true;
    }

    // ── Werkstatt ───────────────────────────────────────────────────

    /** Gespielte Ketten seit reset (Statistik). */
    playedChains(): number {
        return this.chainsPlayed;
    }

    /** Fortschritt bis zur nächsten Kette (0..1) für die Anzeige. */
    essenceProgress(): number {
        return Math.min(1, Math.max(0, this.progress % 1));
    }

    /** Werkstatt-Golems spielen das Essenzbrett. Gibt die Anzahl gespielter Ketten zurück. */
    tick(dt: number): number {
        const n = this.count('essence');
        if (n <= 0 || !(dt > 0)) return 0;
        this.progress = essenceProgress(this.progress, dt, n);
        let played = 0;
        const limit = maxChainsPerTick();
        while (this.progress >= 1 && played < limit) {
            const chain = essenceBoard.findFirstValidChain();
            if (!chain) break;                     // nie neu mischen
            const res = essenceBoard.playChain(chain);
            if (!res) break;
            this.progress -= 1;
            played++;
        }
        // ANNAHME(G-05/G-06): Überschuss über maxChainsPerTick verfällt; ohne gültige Kette warten höchstens maxPending Ketten.
        if (this.progress >= 1) {
            const keep = played >= limit ? 0 : Math.floor(maxPending());
            const whole = Math.floor(this.progress);
            this.progress = this.progress - whole + Math.min(whole, keep);
        }
        if (played > 0) {
            this.chainsPlayed += played;
            this.emit();
        }
        return played;
    }

    // ── Ringwelt ────────────────────────────────────────────────────

    private groupsFor(resourceId: string): GolemGroup[] {
        const out: GolemGroup[] = [];
        for (const [k, c] of this.golems) {
            const n = c.world.get(resourceId) ?? 0;
            if (n > 0) out.push({ count: n, stats: golemKindDef(k).stats });
        }
        return out;
    }

    /** Absolute Arbeitskraft der Golems einer Ressource (null = keine). */
    workforceFor(resourceId: string): Workforce | null {
        return aggregateWorkforce(this.groupsFor(resourceId));
    }

    /** Setzt ringWorld.setWorkforce und die Nachwuchs-Modifikatoren für alle Ressourcen. */
    syncWorkforce(): void {
        if (this.syncing) return;
        this.syncing = true;
        try {
            const current = new Map(listModifiers()
                .filter(m => m.sourceId === REGROWTH_SOURCE)
                .map(m => [m.key as string, m.mod.mult ?? 1]));
            for (const id of ringWorld.resourceIds()) {
                const groups = this.groupsFor(id);
                ringWorld.setWorkforce(id, aggregateWorkforce(groups));
                const key = `ring.res.${id}.growthMult`;
                if (!isParamKey(key)) continue;
                const f = regrowthFactor(groups);
                if (f === 1) {
                    if (current.has(key)) removeModifier(REGROWTH_SOURCE, key);
                } else if (current.get(key) !== f) {
                    setModifier(REGROWTH_SOURCE, key, { mult: f });
                }
            }
        } finally {
            this.syncing = false;
        }
    }

    // ── Zustand ─────────────────────────────────────────────────────

    serialize(): GolemSave {
        const golems: GolemSave['golems'] = {};
        for (const [k, c] of this.golems) {
            if (this.totalOf(c) <= 0) continue;
            golems[k] = { idle: c.idle, essence: c.essence, world: Object.fromEntries(c.world) };
        }
        return { version: 1, golems, progress: this.progress, chainsPlayed: this.chainsPlayed };
    }

    // ANNAHME(G-11): Golems einer Art, die es unter der aktiven Runen-Variante nicht gibt, bleiben erhalten und arbeiten weiter
    //               (nur Bauen ist gesperrt). Unbekannte Art-IDs im Spielstand werden verworfen.
    deserialize(data: unknown): void {
        this.golems.clear();
        this.progress = 0;
        this.chainsPlayed = 0;
        const d = data as Partial<GolemSave> | undefined;
        if (d && typeof d === 'object' && d.golems && typeof d.golems === 'object') {
            for (const [k, v] of Object.entries(d.golems)) {
                if (!isGolemKind(k) || !v || typeof v !== 'object') continue;
                const c = this.counts(k);
                c.idle = validCount(v.idle);
                c.essence = validCount(v.essence);
                if (v.world && typeof v.world === 'object') {
                    for (const [res, n] of Object.entries(v.world)) {
                        const cnt = validCount(n);
                        if (cnt > 0) c.world.set(res, cnt);
                    }
                }
            }
            if (typeof d.progress === 'number' && Number.isFinite(d.progress)) {
                this.progress = Math.min(Math.max(0, d.progress), Math.max(1, maxPending()));
            }
            this.chainsPlayed = validCount(d.chainsPlayed);
        }
        this.syncWorkforce();
        this.emit();
    }

    reset(): void {
        this.deserialize(undefined);
    }
}

export const golemWorkshop = new GolemWorkshopImpl();

/** Runen-Variante (für Views): 'triad' = eine Art, 'ratio' = mehrere Arten. */
export function golemRuneStrategy(): 'triad' | 'ratio' {
    return runeForge.strategy().id;
}
