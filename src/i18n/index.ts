/**
 * i18n — Übersetzungen (I18N_SPEC).
 *
 * t(key, vars?)            → übersetzter Text; Platzhalter {name} werden durch vars ersetzt.
 * setLanguage(lang)        → Sprache wechseln (gespeichert in localStorage 'incremagic_lang').
 * getAvailableLanguages()  → ['de', 'en']
 *
 * Fallback: aktuelle Sprache → Deutsch → Schlüssel selbst (kein Crash, kein leerer Text).
 */
import de from './de.json';
import en from './en.json';

type Dictionary = Record<string, string>;

const DICTIONARIES: Record<string, Dictionary> = { de, en };
const DEFAULT_LANG = 'de';
const STORAGE_KEY = 'incremagic_lang';

const listeners = new Set<(lang: string) => void>();

function readStoredLanguage(): string {
    try {
        const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
        if (stored && DICTIONARIES[stored]) return stored;
    } catch {
        // localStorage nicht verfügbar → Standard
    }
    return DEFAULT_LANG;
}

let currentLang = readStoredLanguage();

export function t(key: string, vars?: Record<string, string | number>): string {
    const text = DICTIONARIES[currentLang]?.[key] ?? DICTIONARIES[DEFAULT_LANG]?.[key] ?? key;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function setLanguage(lang: string): void {
    if (!DICTIONARIES[lang] || lang === currentLang) return;
    currentLang = lang;
    try {
        localStorage.setItem(STORAGE_KEY, lang);
    } catch {
        // ignorieren
    }
    for (const cb of listeners) cb(lang);
}

export function getLanguage(): string {
    return currentLang;
}

export function getAvailableLanguages(): string[] {
    return Object.keys(DICTIONARIES);
}

/** Benachrichtigung bei Sprachwechsel (UI neu zeichnen). Gibt Abmelde-Funktion zurück. */
export function onLanguageChange(cb: (lang: string) => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
}
