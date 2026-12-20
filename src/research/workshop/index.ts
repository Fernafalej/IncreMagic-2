/**
 * Werkstatt-Forschung — öffentliche Schnittstelle (PHASE2_CONTRACTS §2, specs/RESEARCH2_SPEC.md).
 * Andere Module und Views importieren nur von hier.
 *
 * workshopResearch.all(); get(id); isVisible(id); isDone(id); canBuy(id); buy(id): boolean
 * workshopResearch.hasFlag(flag)                      // 'golems', 'gate'
 * workshopResearch.cost(id); missingRequirements(id)
 * workshopResearch.choiceOptions(id); choice(id); setChoice(id, value | null)
 * workshopResearch.tick(dt)                           // Reinigung
 * workshopResearch.serialize/deserialize/reset/onChange/refresh
 */
export { workshopResearch, researchSource } from './WorkshopResearch.js';
export { RESEARCH_IDS, choiceOptions } from './ResearchDefs.js';
export { RESEARCH_BALANCE } from './ResearchBalance.js';
export * as researchFormulas from './ResearchFormulas.js';
export type {
    ResearchDef, ResearchFlag, ResearchArea, ResearchChoiceKind, ResearchChoiceDef, WorkshopResearchSave,
} from './ResearchTypes.js';
