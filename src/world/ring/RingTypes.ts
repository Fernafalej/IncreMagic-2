/**
 * RingTypes — VERTRAG der Ringwelt (Owner: world-dev). Ersetzt langfristig HarvestArea.
 * Welt = Ringe r = 0..R um den Turm; je Ressource Bestand S(r) mit logistischem Nachwuchs.
 */
import type { Workforce } from '../../golems/workshop/GolemTypes.js';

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
}
