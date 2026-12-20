/**
 * WorkshopResearch — Zustand der Werkstatt-Forschung (Owner: research-dev, PHASE2_CONTRACTS §2).
 *
 * - Erforscht-Menge + Spieler-Wahlen (Sieb-Farbe, Nachfüll-Essenz, Reinigungs-Stufe) werden gespeichert.
 * - buy(id) zahlt alles-oder-nichts über runeStore.pay und setzt die Modifikatoren der Forschung
 *   (Quelle `research.<id>`). Modifikatoren werden NICHT gespeichert: deserialize setzt sie neu, reset entfernt sie.
 * - tick(dt): laufende Wirkungen (Reinigung baut Taint der gewählten Stufe ab).
 */
import { setModifier, removeModifier, isParamKey, taint } from '../../board/index.js';
import type { Modifier, ParamKey, TaintStage } from '../../board/index.js';
import { runeStore } from '../../runes/index.js';
import type { RuneCost } from '../../runes/index.js';
import type { ResearchDef, ResearchFlag, WorkshopResearchSave } from './ResearchTypes.js';
import { buildDefs, choiceOptions, RESEARCH_IDS } from './ResearchDefs.js';
import { isVisibleAt, purifyAmount } from './ResearchFormulas.js';

/** Modifikator-Quelle einer Forschung. */
export function researchSource(id: string): string {
    return `research.${id}`;
}

class WorkshopResearchImpl {
    private done = new Set<string>();
    private choices = new Map<string, string>();
    private listeners = new Set<() => void>();

    onChange(cb: () => void): () => void {
        this.listeners.add(cb);
        return () => this.listeners.delete(cb);
    }

    private emit(): void {
        for (const cb of this.listeners) cb();
    }

    // ── Abfragen ────────────────────────────────────────────────────

    /** Alle Forschungen (auch unsichtbare) in Anzeige-Reihenfolge. */
    all(): ResearchDef[] {
        return buildDefs();
    }

    get(id: string): ResearchDef | undefined {
        return buildDefs().find(d => d.id === id);
    }

    /** Sichtbar = bekannt und Taint-Erkenntnis ≥ minInsight (Voraussetzungen werden als gesperrt angezeigt). */
    isVisible(id: string): boolean {
        const def = this.get(id);
        return !!def && (this.done.has(id) || isVisibleAt(def.minInsight));
    }

    isDone(id: string): boolean {
        return this.done.has(id);
    }

    /** Noch nicht erforschte Voraussetzungen. */
    missingRequirements(id: string): string[] {
        return (this.get(id)?.requires ?? []).filter(r => !this.done.has(r));
    }

    cost(id: string): RuneCost {
        return this.get(id)?.cost ?? [];
    }

    /** Sichtbar, nicht erforscht, Voraussetzungen erfüllt, bezahlbar. */
    canBuy(id: string): boolean {
        const def = this.get(id);
        if (!def || this.done.has(id) || !this.isVisible(id)) return false;
        if (this.missingRequirements(id).length > 0) return false;
        return runeStore.canAfford(def.cost);
    }

    /** Erforschen: zahlt alles oder nichts, setzt Modifikatoren. */
    buy(id: string): boolean {
        if (!this.canBuy(id)) return false;
        const def = this.get(id)!;
        if (!runeStore.pay(def.cost)) return false;
        this.done.add(id);
        this.applyModifiers(def);
        this.emit();
        return true;
    }

    hasFlag(flag: ResearchFlag): boolean {
        return buildDefs().some(d => this.done.has(d.id) && (d.flags ?? []).includes(flag));
    }

    // ── Spieler-Wahl ────────────────────────────────────────────────

    /** Wählbare Optionen (leer, wenn die Forschung keine Wahl hat). */
    choiceOptions(id: string): string[] {
        const def = this.get(id);
        return def?.choice ? choiceOptions(def.choice.kind) : [];
    }

    /** Aktuelle Wahl oder null (dann wirkt die Wahl noch nicht). */
    choice(id: string): string | null {
        return this.choices.get(id) ?? null;
    }

    /**
     * Setzt die Wahl (auch vor dem Erforschen möglich; null = keine). Wirkt sofort, wenn erforscht.
     * false bei unbekannter Forschung/Option.
     */
    // ANNAHME(F-13): Die Wahl ist jederzeit kostenlos änderbar.
    setChoice(id: string, value: string | null): boolean {
        const def = this.get(id);
        if (!def?.choice) return false;
        if (value !== null && !choiceOptions(def.choice.kind).includes(value)) return false;
        if (value === null) this.choices.delete(id);
        else this.choices.set(id, value);
        if (this.done.has(id)) this.applyModifiers(def);
        this.emit();
        return true;
    }

    // ── Zeit ────────────────────────────────────────────────────────

    /** Laufende Wirkungen: Reinigung baut Taint der gewählten Stufe ab. */
    tick(dt: number): void {
        if (!this.done.has('purification')) return;
        const stage = this.choices.get('purification') as TaintStage | undefined;
        if (!stage) return;
        const amount = purifyAmount(dt);
        if (amount > 0) taint.reduce(stage, amount);
    }

    // ── Modifikatoren ───────────────────────────────────────────────

    /** Wirksame Modifikatoren einer Forschung (inkl. aufgelöster Wahl). */
    effectiveModifiers(def: ResearchDef): { key: ParamKey; mod: Modifier }[] {
        const out = [...def.modifiers];
        const choice = this.choices.get(def.id);
        if (def.choice?.keyTemplate && def.choice.mod && choice) {
            const key = def.choice.keyTemplate.replace('{choice}', choice);
            if (isParamKey(key)) out.push({ key, mod: def.choice.mod });
        }
        return out;
    }

    private applyModifiers(def: ResearchDef): void {
        removeModifier(researchSource(def.id));
        for (const m of this.effectiveModifiers(def)) setModifier(researchSource(def.id), m.key, m.mod);
    }

    private removeAllModifiers(): void {
        for (const id of RESEARCH_IDS) removeModifier(researchSource(id));
    }

    /** Setzt alle Modifikatoren aus dem Zustand neu (z. B. nach Änderung von research.*-Parametern). */
    refresh(): void {
        this.removeAllModifiers();
        for (const def of buildDefs()) if (this.done.has(def.id)) this.applyModifiers(def);
        this.emit();
    }

    // ── Speichern ───────────────────────────────────────────────────

    serialize(): WorkshopResearchSave {
        return { done: [...this.done], choices: Object.fromEntries(this.choices) };
    }

    /** Lädt den Zustand; unbekannte IDs/Optionen werden verworfen. Setzt alle Modifikatoren neu. */
    deserialize(data: unknown): void {
        const d = (data && typeof data === 'object' ? data : {}) as Partial<WorkshopResearchSave>;
        const defs = buildDefs();
        const known = new Set(defs.map(x => x.id));
        this.done = new Set(Array.isArray(d.done) ? d.done.filter(id => typeof id === 'string' && known.has(id)) : []);
        this.choices = new Map();
        if (d.choices && typeof d.choices === 'object') {
            for (const [id, value] of Object.entries(d.choices)) {
                const def = defs.find(x => x.id === id);
                if (def?.choice && typeof value === 'string' && choiceOptions(def.choice.kind).includes(value)) {
                    this.choices.set(id, value);
                }
            }
        }
        this.refresh();
    }

    /** Alles vergessen und alle Forschungs-Modifikatoren entfernen. */
    reset(): void {
        this.done.clear();
        this.choices.clear();
        this.removeAllModifiers();
        this.emit();
    }
}

export const workshopResearch = new WorkshopResearchImpl();
