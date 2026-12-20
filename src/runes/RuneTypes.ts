/**
 * RuneTypes — VERTRAG der Runen (Owner: rune-dev). Andere Module (Forschung, Golems) nutzen nur diese Typen
 * und die Exporte aus src/runes/index.ts. Änderungen hier → specs/PHASE2_CONTRACTS.md mitpflegen.
 *
 * Runen sind ein allgemeines Material. Wie Destillate zu Runen werden, ist austauschbar (RuneForgeStrategy):
 *   A 'triad' – Dreiklang: je 1 Destillat Erde/Wasser/Feuer gleicher Stufe → 1 Rune (eine einzige Art).
 *   B 'ratio' – Rezept-Verhältnis: Mischung in der Waagschale, Nähe zum Wunschverhältnis bestimmt Art/Güte.
 * Aktive Variante: param('rune.strategy') (0 = A, 1 = B).
 */

/** Grundessenzen, aus denen Runen geschmiedet werden. */
export type BaseEssence = 'earth' | 'water' | 'fire';

export interface RuneKindDef {
    /** Stabile ID, z. B. 'body'. Anzeigename: t(`rune.kind.${id}`). */
    id: string;
    /** Nur Variante B: Wunschverhältnis, z. B. { earth: 2, water: 1, fire: 0 }. */
    ratio?: Record<BaseEssence, number>;
}

/** Ein Stapel gleicher Runen im Runenlager. */
export interface RuneEntry {
    kind: string;
    tier: number;
    count: number;
}

/**
 * Kosten in Runen. Jeder Eintrag: count Runen mit Stufe ≥ minTier (Standard 1).
 * kind weggelassen = beliebige Art. Unter Variante A passt jede Art (kindMatches liefert immer true),
 * damit Forschungs-Kosten für beide Varianten gleich geschrieben werden können.
 */
export interface RuneCostEntry {
    kind?: string;
    minTier?: number;
    count: number;
}
export type RuneCost = RuneCostEntry[];

/** Destillate, die der Spieler aus dem Lager in die Schmiede legt. */
export interface ForgeInputEntry {
    id: string;   // Essenz-ID (earth/water/fire)
    tier: number;
    count: number;
}
export type ForgeInput = ForgeInputEntry[];

export interface ForgePreview {
    ok: boolean;
    /** Rune, die entstehen würde (null, wenn ok=false). */
    kind: string | null;
    tier: number;
    /** 0..1, wie nah am Ideal (A: Stufen gleich, B: Verhältnis getroffen). */
    quality: number;
    /** Taint, der beim Schmieden auf die Stufe 'rune' käme (Verschwendung = Unausgewogenheit). */
    taint: number;
    /** i18n-Schlüssel mit Grund, falls ok=false. */
    reasonKey?: string;
}

export interface ForgeResult extends ForgePreview {
    /** Tatsächlich hinzugefügte Runen (0, wenn ok=false). */
    produced: number;
}

/** Austauschbare Schmiede-Regel (A oder B). Reine Logik, kein Zustand. */
export interface RuneForgeStrategy {
    readonly id: 'triad' | 'ratio';
    kinds(): RuneKindDef[];
    preview(input: ForgeInput): ForgePreview;
    /** Passt eine vorhandene Runen-Art zu einer gewünschten Kosten-Art? */
    kindMatches(runeKind: string, wantedKind: string | undefined): boolean;
}

/** Spielstand der Runen (SaveManager-Feld `runes`). */
export interface RuneSave {
    store: RuneEntry[];
}
