/**
 * ResearchView — Werkstatt-Forschung (PHASE2_CONTRACTS §2, specs/RESEARCH2_SPEC.md).
 *
 * Kopf: Titel, Hinweis, Rückmeldung. Darunter je Bereich (Essenzbrett, Destillation, Erkenntnis,
 * Freischaltungen, Welt) Karten mit Name, Beschreibung, Voraussetzungen, Kosten (Runen-Icons),
 * Spieler-Wahl (Sieb, Gezieltes Nachfüllen, Reinigung) und Erforschen-Knopf bzw. „Erforscht“.
 * Nur sichtbare Forschungen erscheinen (Taint-Erkenntnis, BOARD_SPEC §5.1); Namen unsichtbarer
 * Voraussetzungen werden verdeckt. Liest nur öffentliche Schnittstellen, alle Texte über t().
 * Reagiert live auf Forschung, Runenlager, Modifikatoren und Sprache.
 */
import './styles/research.css';
import {
    workshopResearch, researchFormulas,
    type ResearchArea, type ResearchChoiceKind, type ResearchDef,
} from '../research/workshop/index.js';
import { runeForge, runeState } from '../runes/index.js';
import type { RuneCostEntry } from '../runes/index.js';
import { onModifiersChanged } from '../board/index.js';
import { t, onLanguageChange } from '../i18n/index.js';
import { renderRuneIcon } from './RuneIcons.js';
import { renderEssenceIcon } from './EssenceIcons.js';

const COST_ICON_SIZE = 24;
const CHOICE_ICON_SIZE = 26;
const FEEDBACK_MS = 2600;
/** Unbekannte Art → runder Fallback-Stein (RuneIcons). */
const ANY_RUNE_ICON = 'any';
const AREA_ORDER: ResearchArea[] = ['essence', 'distill', 'taint', 'unlock', 'world'];

interface Feedback { text: string; kind: 'good' | 'bad' }

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function researchName(id: string): string {
    return t(`research.${id}.name`);
}

// ANNAHME(F-16): Darstellung als Karten je Bereich; Wahl per Icon-Knopf, erneutes Antippen hebt die Wahl auf.
export class ResearchView {
    private title = h('div', 'board-section-title');
    private hint = h('div', 'board-hint');
    private status = h('div', 'board-status');
    private body = h('div', 'research-body');
    private feedback: Feedback | null = null;
    private feedbackTimer = 0;
    private pending = false;

    constructor(private container: HTMLElement) {
        this.build();
        const schedule = () => this.schedule();
        workshopResearch.onChange(schedule);
        runeState.onChange(schedule);
        onModifiersChanged(schedule);
        onLanguageChange(schedule);
        this.update();
    }

    private build(): void {
        this.container.innerHTML = '';
        this.container.classList.add('board-view', 'research-view');
        const head = h('section', 'board-panel board-panel--small research-head');
        head.append(this.title, this.hint, this.status);
        this.container.append(head, this.body);
    }

    /** Mehrere Änderungen (z. B. viele Modifikatoren beim Laden) bündeln. */
    private schedule(): void {
        if (this.pending) return;
        this.pending = true;
        queueMicrotask(() => {
            this.pending = false;
            this.update();
        });
    }

    private update(): void {
        this.title.textContent = t('research.title');
        this.hint.textContent = t('research.hint');
        this.setStatus(this.feedback?.text ?? '', this.feedback?.kind ?? '');

        const visible = workshopResearch.all().filter(d => workshopResearch.isVisible(d.id));
        const sections: HTMLElement[] = [];
        for (const area of AREA_ORDER) {
            const defs = visible.filter(d => (d.area ?? 'unlock') === area);
            if (defs.length === 0) continue;
            const section = h('section', 'board-panel research-area');
            section.append(h('div', 'board-section-title', t(`research.area.${area}`)));
            const list = h('div', 'research-list');
            list.append(...defs.map(d => this.card(d)));
            section.append(list);
            sections.push(section);
        }
        this.body.replaceChildren(...sections);
    }

    private card(def: ResearchDef): HTMLElement {
        const done = workshopResearch.isDone(def.id);
        const missing = workshopResearch.missingRequirements(def.id);
        const canBuy = workshopResearch.canBuy(def.id);
        const card = h('div', 'research-card');
        card.classList.toggle('research-card--done', done);
        card.classList.toggle('research-card--locked', !done && missing.length > 0);
        card.classList.toggle('research-card--ready', canBuy);

        card.append(
            h('div', 'research-name', researchName(def.id)),
            h('div', 'board-hint research-desc', t(`research.${def.id}.desc`, researchFormulas.descVars(def.id, done))),
        );

        if (!done && missing.length > 0) {
            const names = missing.map(id => (workshopResearch.isVisible(id) ? researchName(id) : t('research.unknown')));
            card.append(h('div', 'research-requires', t('research.requires', { list: names.join(', ') })));
        }

        if (!done) card.append(this.costRow(def));
        if (def.choice) card.append(this.choiceRow(def, def.choice.kind, done));

        const actions = h('div', 'research-actions');
        if (done) {
            actions.append(h('span', 'research-done', t('research.done')));
        } else {
            const btn = h('button', 'board-btn research-buy', t('research.buy'));
            btn.type = 'button';
            btn.disabled = !canBuy;
            btn.addEventListener('click', () => this.onBuy(def.id));
            actions.append(btn);
            if (missing.length === 0 && !canBuy) actions.append(h('span', 'board-btn-hint', t('research.cannotAfford')));
        }
        card.append(actions);
        return card;
    }

    private costRow(def: ResearchDef): HTMLElement {
        const row = h('div', 'research-cost');
        row.append(h('span', 'research-cost-label', t('research.costLabel')));
        if (def.cost.length === 0) {
            row.append(h('span', 'research-cost-item', t('research.free')));
            return row;
        }
        // Unter Variante A (Dreiklang) zahlt jede Rune jede Art → als „beliebige Rune“ zeigen.
        const anyKind = runeForge.strategy().id === 'triad';
        for (const entry of def.cost) row.append(this.costItem(entry, anyKind));
        return row;
    }

    private costItem(entry: RuneCostEntry, anyKind: boolean): HTMLElement {
        const kind = anyKind ? undefined : entry.kind;
        const item = h('span', 'research-cost-item');
        const name = kind ? t(`rune.kind.${kind}`) : t('research.cost.any');
        const tier = entry.minTier ?? 1;
        const label = tier > 1 ? `${name} · ${t('research.cost.minTier', { tier })}` : name;
        item.title = label;
        item.append(renderRuneIcon(kind ?? ANY_RUNE_ICON, tier > 1 ? tier : undefined, COST_ICON_SIZE),
            h('span', 'research-cost-count', `×${entry.count}`));
        return item;
    }

    private choiceRow(def: ResearchDef, kind: ResearchChoiceKind, done: boolean): HTMLElement {
        const row = h('div', 'research-choice');
        row.append(h('span', 'research-choice-label', t(`research.choice.${kind}`)));
        const current = workshopResearch.choice(def.id);
        const options = workshopResearch.choiceOptions(def.id);
        for (const opt of options) {
            const btn = h('button', 'research-choice-opt');
            btn.type = 'button';
            btn.classList.toggle('research-choice-opt--active', opt === current);
            const label = kind === 'taintStage' ? t(`research.choice.stage.${opt}`) : t(`board.essenceName.${opt}`);
            btn.title = label;
            if (kind === 'taintStage') btn.textContent = label;
            else btn.append(renderEssenceIcon(opt, undefined, CHOICE_ICON_SIZE));
            btn.addEventListener('click', () => workshopResearch.setChoice(def.id, opt === current ? null : opt));
            row.append(btn);
        }
        if (done && current === null) row.append(h('div', 'research-choice-pending', t('research.choice.pending')));
        return row;
    }

    private onBuy(id: string): void {
        const ok = workshopResearch.buy(id);
        this.setFeedback({
            text: t(ok ? 'research.bought' : 'research.failed', { name: researchName(id) }),
            kind: ok ? 'good' : 'bad',
        });
    }

    private setStatus(text: string, kind: string): void {
        if (this.status.textContent !== text) this.status.textContent = text;
        this.status.className = `board-status${kind ? ` board-status--${kind}` : ''}`;
    }

    private setFeedback(fb: Feedback | null): void {
        this.feedback = fb;
        window.clearTimeout(this.feedbackTimer);
        if (fb) {
            this.feedbackTimer = window.setTimeout(() => {
                this.feedback = null;
                this.schedule();
            }, FEEDBACK_MS);
        }
        this.schedule();
    }
}
