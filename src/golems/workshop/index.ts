/**
 * Golems (Werkstatt) — öffentliche Schnittstelle (PHASE2_CONTRACTS §3, specs/GOLEM2_SPEC.md).
 * Views und andere Module importieren nur von hier.
 */
export { golemWorkshop, golemRuneStrategy } from './GolemWorkshop.js';
export { GOLEM_KIND_IDS, BASIC_GOLEM_KIND, isGolemKind } from './GolemKinds.js';
export { GOLEM_BALANCE } from './GolemBalance.js';
export { worldSlot, parseSlot, GOLEM_MATERIALS } from './GolemFormulas.js';
export * as golemFormulas from './GolemFormulas.js';
export type {
    GolemTask, GolemSlot, WorldSlot, GolemKindDef, Workforce, GolemMaterialStore, GolemSave,
} from './GolemTypes.js';
