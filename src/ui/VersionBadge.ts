/**
 * VersionBadge — zeigt dauerhaft Versionsnummer und Build-Kennung an (unten links, im Spielstand-Dock).
 */
import { buildInfo } from '../core/BuildInfo.js';
import { t, onLanguageChange } from '../i18n/index.js';

export function mountVersionBadge(parent: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'version-badge';
    const render = () => {
        el.textContent = t('app.version', { version: buildInfo.version, build: buildInfo.build });
        el.title = buildInfo.date ? t('app.buildDate', { date: buildInfo.date }) : '';
    };
    render();
    onLanguageChange(render);
    parent.appendChild(el);
}
