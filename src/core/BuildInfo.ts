/**
 * BuildInfo — Versionsnummer und Build-Kennung des laufenden Spiels.
 * Die Werte setzt vite.config.ts beim Bauen; ohne Vite (z. B. Prüfskripte) gelten Platzhalter.
 */
declare const __APP_VERSION__: string | undefined;
declare const __APP_BUILD__: string | undefined;
declare const __APP_BUILD_DATE__: string | undefined;

export const buildInfo = {
    version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
    build: typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev',
    date: typeof __APP_BUILD_DATE__ === 'string' ? __APP_BUILD_DATE__ : '',
};
