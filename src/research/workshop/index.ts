/**
 * Werkstatt-Forschung — öffentliche Schnittstelle (PHASE2_CONTRACTS §2).
 * PLATZHALTER: API steht, Implementierung folgt durch research-dev (WorkshopResearch.ts, ResearchDefs.ts).
 */
import type { ResearchDef, ResearchFlag } from './ResearchTypes.js';

export type { ResearchDef, ResearchFlag } from './ResearchTypes.js';

class WorkshopResearchStub {
    private listeners = new Set<() => void>();
    all(): ResearchDef[] { return []; }
    isVisible(_id: string): boolean { return false; }
    isDone(_id: string): boolean { return false; }
    canBuy(_id: string): boolean { return false; }
    buy(_id: string): boolean { return false; }
    hasFlag(_flag: ResearchFlag): boolean { return false; }
    onChange(cb: () => void): () => void { this.listeners.add(cb); return () => this.listeners.delete(cb); }
    serialize(): unknown { return {}; }
    deserialize(_data: unknown): void { /* Platzhalter */ }
    reset(): void { /* Platzhalter */ }
}

export const workshopResearch = new WorkshopResearchStub();
