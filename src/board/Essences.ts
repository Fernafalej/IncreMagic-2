/**
 * Essences — Definition aller Essenzfarben (BOARD_SPEC §1).
 *
 * Neue Farbe = neuer Eintrag hier + Spawn-Gewicht `essence.weight.<id>` in BoardBalance.ts.
 * Zahlen (Gewichte, Erträge) stehen NICHT hier, sondern in BoardBalance.ts.
 */

export type EssenceId = string;

export type EssenceShape =
    | 'leaf'      // Blatt (Erde)
    | 'drop'      // Tropfen (Wasser)
    | 'flame'     // Flamme (Feuer)
    | 'star'      // Stern (Äther, Joker)
    | 'rift'      // Riss (Schwarz, unsammelbar)
    | 'hexagon'   // Platzhalter (Cyan)
    | 'diamond'   // Platzhalter (Gelb)
    | 'circle';   // Platzhalter (Pink)

export interface EssenceDef {
    id: EssenceId;
    color: string;
    shape: EssenceShape;
    /** Kann gesammelt / in die Destillation gelegt werden. */
    collectible: boolean;
    /** Joker: zählt in einer Kette als beliebige Farbe. */
    joker: boolean;
    /** Freigeschaltet (gesperrte Farben spawnen nie). */
    unlocked: boolean;
}

/** Id des Schwarz-Feldes (entsteht durch Taint, nicht markierbar). */
export const VOID_ID: EssenceId = 'void';

export const ESSENCES: EssenceDef[] = [
    { id: 'earth',  color: '#5a9e4b', shape: 'leaf',    collectible: true,  joker: false, unlocked: true },
    { id: 'water',  color: '#3f7fc4', shape: 'drop',    collectible: true,  joker: false, unlocked: true },
    { id: 'fire',   color: '#c8452f', shape: 'flame',   collectible: true,  joker: false, unlocked: true },
    { id: 'aether', color: '#ece6d6', shape: 'star',    collectible: true,  joker: true,  unlocked: true },
    { id: 'void',   color: '#141010', shape: 'rift',    collectible: false, joker: false, unlocked: true },
    // Spätere Mischfarben — nur als gesperrte Einträge definiert
    { id: 'cyan',   color: '#3fb8b0', shape: 'hexagon', collectible: true,  joker: false, unlocked: false },
    { id: 'yellow', color: '#d9b43a', shape: 'diamond', collectible: true,  joker: false, unlocked: false },
    { id: 'pink',   color: '#c45a96', shape: 'circle',  collectible: true,  joker: false, unlocked: false },
];

const BY_ID = new Map<EssenceId, EssenceDef>(ESSENCES.map(e => [e.id, e]));

export function getEssence(id: EssenceId): EssenceDef | undefined {
    return BY_ID.get(id);
}

export function isJoker(id: EssenceId): boolean {
    return BY_ID.get(id)?.joker ?? false;
}

/** Essenzen, die auf dem Essenzbrett erscheinen können (ohne Schwarz; Gewicht entscheidet). */
export function spawnableEssences(): EssenceDef[] {
    return ESSENCES.filter(e => e.unlocked && e.id !== VOID_ID);
}

/** Freigeschaltete, sammelbare Essenzen (Vorrat-Anzeige, Destillation). */
export function collectibleEssences(): EssenceDef[] {
    return ESSENCES.filter(e => e.unlocked && e.collectible);
}
