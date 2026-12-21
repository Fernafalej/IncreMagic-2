/**
 * Vite-Konfiguration: schreibt Versionsnummer, Build-Kennung (Git-Commit) und Build-Datum ins Spiel,
 * damit immer sichtbar ist, welcher Stand gespielt wird (src/core/BuildInfo.ts).
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

function gitShort(): string {
    if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
    try {
        return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
        return 'dev';
    }
}

export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(pkg.version),
        __APP_BUILD__: JSON.stringify(gitShort()),
        __APP_BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    },
});
