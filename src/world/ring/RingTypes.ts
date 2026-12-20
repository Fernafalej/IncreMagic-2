/**
 * RingTypes — VERTRAG der Ringwelt (Owner: world-dev). Ersetzt langfristig HarvestArea.
 * Welt = Ringe r = 0..R um den Turm; je Ressource Bestand S(r) mit logistischem Nachwuchs.
 * Details: specs/RING_SPEC.md
 */
import type { Workforce } from '../../golems/workshop/GolemTypes.js';
import type { ParamKey } from '../../board/BoardBalance.js';

export interface RingState {
    r: number;
    cap: number;
    stock: number;
}

export interface HarvestReport {
    resourceId: string;
    amount: number;       // in diesem Tick geerntet
    outermostRing: number; // äußerster Ring, in dem gearbeitet wurde (-1 = keiner)
}

export interface RingWorldApi {
    resourceIds(): string[];
    rings(resourceId: string): RingState[];
    setWorkforce(resourceId: string, wf: Workforce | null): void;
    /** Simuliert dt Sekunden (auch große dt für Offline). Gibt die Ernte zurück. */
    tick(dt: number): HarvestReport[];
    onHarvest(cb: (report: HarvestReport) => void): () => void;
    serialize(): unknown;
    deserialize(data: unknown): void;
    reset(): void;

    // ── Erweiterungen (world-dev) ────────────────────────────────
    /** Aktuelle Workforce einer Ressource (null = keine Golems). */
    workforce(resourceId: string): Workforce | null;
    /** Globaler Nachwuchs-Faktor (z. B. worldManaFactor), wird bei jedem Teilschritt abgefragt. Ohne Argument → 1. */
    setGrowthFactor(fn?: () => number): void;
    /** Kennzahlen für Anzeige/Balance. */
    stats(resourceId: string): RingStats;
    /** Bei jeder Zustandsänderung (tick, setWorkforce, deserialize, reset). Gibt Abmelde-Funktion zurück. */
    onChange(cb: () => void): () => void;
}

export interface RingStats {
    resourceId: string;
    ratePerSecond: number;   // geglätteter Ertrag/s (Zeitkonstante ring.rateSmoothing)
    lastRate: number;        // Ertrag/s des letzten Ticks (ungeglättet)
    outermostRing: number;   // äußerster Arbeitsring des letzten Ticks (-1 = keiner)
    totalStock: number;
    totalCap: number;
    harvestedTotal: number;  // seit reset/deserialize insgesamt geerntet (für Prüfungen/Statistik)
}

/** Dichteprofil K(r) — Formel in RingFormulas.density. */
export type RingProfile = 'flat' | 'linear' | 'river';

export interface RingDependency {
    source: string;        // Ressource, deren Füllstand im selben Ring den Nachwuchs bedingt
    weightKey: ParamKey;   // w: M-Faktor = 1 − w + w · Füllstand_source(r)
}

export interface RingResourceDef {
    id: string;
    profile: RingProfile;
    needs: RingDependency[];
}

/** Speicherformat (version 1). Workforce wird NICHT gespeichert (Quelle: golemWorkshop). */
export interface RingWorldSave {
    version: 1;
    stocks: Record<string, number[]>;
    harvested?: Record<string, number>;
}
