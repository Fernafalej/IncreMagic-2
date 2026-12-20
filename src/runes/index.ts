/**
 * Runen — öffentliche Schnittstelle (PHASE2_CONTRACTS §1, specs/RUNE_SPEC.md).
 * Andere Module und Views importieren nur von hier.
 */
export { runeStore } from './RuneStore.js';
export type { KindMatcher } from './RuneStore.js';
export { runeForge } from './RuneForge.js';
export { runeState } from './RuneState.js';
export { triadStrategy } from './TriadStrategy.js';
export { ratioStrategy } from './RatioStrategy.js';
export { BASE_ESSENCES, TRIAD_KIND_ID, RATIO_KIND_IDS, isBaseEssence } from './RuneKinds.js';
export { RUNE_BALANCE } from './RuneBalance.js';
export * as runeFormulas from './RuneFormulas.js';
export type {
    BaseEssence, RuneKindDef, RuneEntry, RuneCostEntry, RuneCost,
    ForgeInputEntry, ForgeInput, ForgePreview, ForgeResult, RuneForgeStrategy, RuneSave,
} from './RuneTypes.js';
