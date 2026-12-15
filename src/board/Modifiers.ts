/**
 * Modifiers — Upgrade-Schicht über BoardBalance (BOARD_SPEC §0).
 *
 * Forschung/Upgrades registrieren Modifikatoren unter einer Quell-ID:
 *   setModifier('research.big-board', 'essence.size', { add: 1 })
 *
 * Effektiver Wert:
 *   param(key) = (set ?? BALANCE[key]) · Π mult + Σ add
 * Mehrere `set` → der zuletzt gesetzte gewinnt.
 *
 * Modifikatoren werden NICHT gespeichert: die Quelle (z. B. Forschung) setzt sie beim Laden neu.
 */
import { BALANCE, type ParamKey } from './BoardBalance.js';

export interface Modifier {
    add?: number;
    mult?: number;
    set?: number;
}

/** sourceId → (key → Modifier). Map behält Einfügereihenfolge (wichtig für `set`). */
const sources = new Map<string, Map<ParamKey, Modifier>>();
const listeners = new Set<() => void>();

function notify(): void {
    for (const cb of listeners) cb();
}

export function setModifier(sourceId: string, key: ParamKey, mod: Modifier): void {
    let mods = sources.get(sourceId);
    if (!mods) {
        mods = new Map();
        sources.set(sourceId, mods);
    }
    mods.delete(key); // neu einfügen, damit Reihenfolge (für `set`) stimmt
    mods.set(key, { ...mod });
    notify();
}

/** Entfernt einen Modifikator (mit key) oder alle Modifikatoren einer Quelle (ohne key). */
export function removeModifier(sourceId: string, key?: ParamKey): void {
    const mods = sources.get(sourceId);
    if (!mods) return;
    if (key === undefined) {
        sources.delete(sourceId);
    } else {
        mods.delete(key);
        if (mods.size === 0) sources.delete(sourceId);
    }
    notify();
}

/** Entfernt alle Modifikatoren (z. B. für Tests oder Prestige). */
export function clearModifiers(): void {
    sources.clear();
    notify();
}

/** Effektiver Parameterwert inkl. aller Modifikatoren. */
export function param(key: ParamKey): number {
    let set: number | undefined;
    let mult = 1;
    let add = 0;
    for (const mods of sources.values()) {
        const m = mods.get(key);
        if (!m) continue;
        if (m.set !== undefined) set = m.set;
        if (m.mult !== undefined) mult *= m.mult;
        if (m.add !== undefined) add += m.add;
    }
    return (set ?? BALANCE[key]) * mult + add;
}

/** Prüft, ob ein dynamisch gebauter Schlüssel (z. B. `essence.weight.${id}`) existiert. */
export function isParamKey(key: string): key is ParamKey {
    return Object.prototype.hasOwnProperty.call(BALANCE, key);
}

/** Wird bei jeder Modifikator-Änderung aufgerufen. Gibt eine Abmelde-Funktion zurück. */
export function onModifiersChanged(cb: () => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

/** Debug-Übersicht aller aktiven Modifikatoren. */
export function listModifiers(): { sourceId: string; key: ParamKey; mod: Modifier }[] {
    const out: { sourceId: string; key: ParamKey; mod: Modifier }[] = [];
    for (const [sourceId, mods] of sources) {
        for (const [key, mod] of mods) out.push({ sourceId, key, mod: { ...mod } });
    }
    return out;
}
