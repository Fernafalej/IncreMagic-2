/**
 * Ringwelt — öffentliche Schnittstelle (Owner: world-dev). Spec: specs/RING_SPEC.md.
 * Views und andere Module importieren nur von hier.
 */
export { ringWorld } from './RingWorld.js';
export type {
    RingWorldApi, RingState, RingStats, HarvestReport, RingProfile, RingDependency, RingResourceDef, RingWorldSave,
} from './RingTypes.js';
export { RING_RESOURCES, getRingResource, ringResourceIds } from './RingResources.js';
export { RING_BALANCE } from './RingBalance.js';
export * as ringFormulas from './RingFormulas.js';
