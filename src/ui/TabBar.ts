/**
 * TabBar — Tab-Leiste oben mittig (Werkstatt | Welt).
 * Blendet die zugehörigen Ansichten nur ein/aus; die Simulation läuft in allen Tabs weiter.
 */
import { t, onLanguageChange } from '../i18n/index.js';

export interface TabDef {
    id: string;
    labelKey: string;
    /** Elemente, die zu diesem Tab gehören (werden bei anderen Tabs ausgeblendet). */
    views: HTMLElement[];
}

export class TabBar {
    private buttons = new Map<string, HTMLButtonElement>();
    private active = '';

    constructor(private container: HTMLElement, private tabs: TabDef[], initial: string) {
        this.container.className = 'tab-bar';
        this.container.setAttribute('role', 'tablist');
        for (const tab of tabs) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tab-btn';
            btn.setAttribute('role', 'tab');
            btn.dataset.tab = tab.id;
            btn.addEventListener('click', () => this.select(tab.id));
            this.container.appendChild(btn);
            this.buttons.set(tab.id, btn);
        }
        this.updateLabels();
        onLanguageChange(() => this.updateLabels());
        this.select(initial);
    }

    /** Blendet einen Tab-Knopf ein/aus (z. B. erst nach einer Forschung). Ist er aktiv, wird zum ersten sichtbaren gewechselt. */
    setVisible(id: string, visible: boolean): void {
        const btn = this.buttons.get(id);
        if (!btn) return;
        btn.classList.toggle('view--hidden', !visible);
        if (!visible && this.active === id) {
            const first = this.tabs.find(tab => !this.buttons.get(tab.id)!.classList.contains('view--hidden'));
            if (first) this.select(first.id);
        }
    }

    getActive(): string {
        return this.active;
    }

    select(id: string): void {
        if (!this.tabs.some(tab => tab.id === id)) return;
        this.active = id;
        for (const tab of this.tabs) {
            const on = tab.id === id;
            const btn = this.buttons.get(tab.id)!;
            btn.classList.toggle('tab-btn--active', on);
            btn.setAttribute('aria-selected', String(on));
            for (const view of tab.views) view.classList.toggle('view--hidden', !on);
        }
    }

    private updateLabels(): void {
        this.container.setAttribute('aria-label', t('ui.tab.label'));
        for (const tab of this.tabs) this.buttons.get(tab.id)!.textContent = t(tab.labelKey);
    }
}
