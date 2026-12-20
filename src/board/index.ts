/**
 * Board — öffentliche Schnittstelle von Essenzbrett, Destillation, Vorrat und Board-Taint.
 * Siehe specs/BOARD_SPEC.md.
 */
export { essenceBoard, rollCell, isValidChain } from './EssenceBoard.js';
export type { Pos, ChainResult, EssenceBoardSave } from './EssenceBoard.js';

export { distillBoard, isStone, isSlag } from './DistillBoard.js';
export type { Stone, Slag, DistillCell, MergeInfo, MoveResult, DistillBoardSave, DistillEvent, FallMove } from './DistillBoard.js';

export { essenceStore } from './EssenceStore.js';
export type { DistillateEntry, EssenceStoreSave } from './EssenceStore.js';

export { taint } from './Taint.js';
export type { TaintStage, TaintSave } from './Taint.js';

export { boardState } from './BoardState.js';
export type { BoardSaveData } from './BoardState.js';

export { param, setModifier, removeModifier, clearModifiers, isParamKey, onModifiersChanged, listModifiers } from './Modifiers.js';
export type { Modifier } from './Modifiers.js';

export { BALANCE } from './BoardBalance.js';
export type { ParamKey } from './BoardBalance.js';

export { ESSENCES, VOID_ID, getEssence, isJoker, spawnableEssences, collectibleEssences } from './Essences.js';
export type { EssenceDef, EssenceId, EssenceShape } from './Essences.js';

export * as formulas from './BoardFormulas.js';
export { setBoardRng } from './BoardFormulas.js';
