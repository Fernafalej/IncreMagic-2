/**
 * RuneForgeView — Runenschmiede (PHASE2_CONTRACTS §1, specs/RUNE_SPEC.md).
 *
 * Links: Destillate aus dem Lager (antippen = in die Schmiede legen).
 * Mitte: je nach aktiver Variante Waagschale (B) oder Dreiklang-Slots (A), Vorschau (Art, Stufe, Güte),
 *        Hinweis auf Verschwendung nur gemäß formulas.taintInsight(), Schmieden / Leeren.
 * Rechts: Runenlager.
 * Liest nur die öffentlichen Schnittstellen src/runes/index.ts und src/board/index.ts, alle Texte über t().
 * Reagiert live auf Varianten-Wechsel (onModifiersChanged) und Sprachwechsel (onLanguageChange).
 */
import './styles/rune-forge.css';
import {
    runeForge, runeStore, runeState, runeFormulas, BASE_ESSENCES, isBaseEssence,
    type ForgeInput, type ForgePreview,
} from '../runes/index.js';
import { essenceStore, formulas, onModifiersChanged } from '../board/index.js';
import { t, onLanguageChange } from '../i18n/index.js';
import { renderEssenceIcon } from './EssenceIcons.js';
import { renderRuneIcon } from './RuneIcons.js';

const LIST_ICON_SIZE = 26;
const SLOT_ICON_SIZE = 40;
const PREVIEW_ICON_SIZE = 44;
const FEEDBACK_MS = 2600;
const PERCENT = 100;

interface Feedback { text: string; kind: 'good' | 'bad' }

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function essenceName(id: string): string {
    return t(`board.essenceName.${id}`);
}

function kindName(kind: string): string {
    return t(`rune.kind.${kind}`);
}

function fmtPercent(p: number): string {
    return `${Math.round(p * PERCENT)} %`;
}

function fmtTaint(n: number): string {
    return n.toFixed(2);
}

export class RuneForgeView {
    private title = h('div', 'board-section-title');
    private hint = h('div', 'board-hint');

    private sourceTitle = h('div', 'board-section-title');
    private sourceList = h('div', 'board-list rune-forge-source');

    private workTitle = h('div', 'board-section-title');
    private workArea = h('div', 'rune-forge-work');
    private mixLine = h('div', 'board-hint rune-forge-mix');
    private recipeTitle = h('div', 'board-section-title');
    private recipeList = h('div', 'board-list rune-forge-recipes');

    private previewBox = h('div', 'rune-forge-preview');
    private status = h('div', 'board-status');
    private forgeBtn = h('button', 'board-btn rune-forge-btn');
    private clearBtn = h('button', 'board-btn');
    private taintHint = h('span', 'board-btn-hint');

    private storeTitle = h('div', 'board-section-title');
    private storeList = h('div', 'board-list');

    /** Auswahl in der Schmiede: `${id}:${tier}` → Anzahl. */
    private selection = new Map<string, { id: string; tier: number; count: number }>();
    private strategyId = runeForge.strategy().id;
    private feedback: Feedback | null = null;
    private feedbackTimer = 0;

    constructor(private container: HTMLElement) {
        this.build();
        runeState.onChange(() => this.update());
        essenceStore.onChange(() => this.update());
        onModifiersChanged(() => this.update());
        onLanguageChange(() => this.update());
        this.update();
    }

    // ── Aufbau ──────────────────────────────────────────────────────

    private build(): void {
        this.container.innerHTML = '';
        this.container.classList.add('board-view', 'rune-forge-view');

        const head = h('section', 'board-panel board-panel--small rune-forge-head');
        head.append(this.title, this.hint);

        const source = h('section', 'board-panel board-panel--small');
        source.append(this.sourceTitle, this.sourceList);

        const work = h('section', 'board-panel rune-forge-center');
        this.forgeBtn.type = 'button';
        this.forgeBtn.addEventListener('click', () => this.onForge());
        this.clearBtn.type = 'button';
        this.clearBtn.addEventListener('click', () => {
            this.selection.clear();
            this.update();
        });
        const actions = h('div', 'board-actions');
        const forgeGroup = h('div', 'board-action-group');
        forgeGroup.append(this.forgeBtn, this.taintHint);
        actions.append(forgeGroup, this.clearBtn);
        work.append(this.workTitle, this.workArea, this.mixLine, this.previewBox, this.status, actions,
            this.recipeTitle, this.recipeList);

        const store = h('section', 'board-panel board-panel--small');
        store.append(this.storeTitle, this.storeList);

        const row = h('div', 'board-row rune-forge-row');
        row.append(source, work, store);
        this.container.append(head, row);
    }

    // ── Zustand ─────────────────────────────────────────────────────

    private input(): ForgeInput {
        return [...this.selection.values()].map(e => ({ ...e }));
    }

    private selected(id: string, tier: number): number {
        return this.selection.get(`${id}:${tier}`)?.count ?? 0;
    }

    /** Auswahl an Variante und Lagerbestand anpassen. */
    private syncSelection(): void {
        const id = runeForge.strategy().id;
        if (id !== this.strategyId) {
            // ANNAHME(R-13): Beim Wechsel der Schmiede-Variante wird die Auswahl geleert (Formen sind nicht vergleichbar).
            this.strategyId = id;
            this.selection.clear();
        }
        for (const [key, e] of this.selection) {
            const have = essenceStore.distillates.get(e.id, e.tier);
            if (have <= 0) this.selection.delete(key);
            else if (e.count > have) e.count = have;
        }
    }

    // ── Aktualisieren ───────────────────────────────────────────────

    private update(): void {
        this.syncSelection();
        const triad = this.strategyId === 'triad';
        this.title.textContent = t('rune.forge.title');
        this.hint.textContent = triad
            ? t('rune.forge.hintTriad', { n: runeFormulas.triadPerEssence() })
            : t('rune.forge.hintRatio');
        this.sourceTitle.textContent = t('rune.forge.sourceTitle');
        this.workTitle.textContent = triad ? t('rune.forge.slotsTitle') : t('rune.forge.scaleTitle');
        this.storeTitle.textContent = t('rune.store.title');
        this.forgeBtn.textContent = t('rune.forge.forge');
        this.clearBtn.textContent = t('rune.forge.clear');

        this.updateSource(triad);
        if (triad) this.updateSlots();
        else this.updateScale();
        this.updateRecipes(triad);
        this.updatePreview(runeForge.preview(this.input()));
        this.updateStore();
    }

    private updateSource(triad: boolean): void {
        const order = (id: string): number => BASE_ESSENCES.indexOf(id as never);
        const items = essenceStore.distillates.all().filter(d => isBaseEssence(d.id))
            .sort((a, b) => order(a.id) - order(b.id) || a.tier - b.tier);
        if (items.length === 0) {
            this.sourceList.replaceChildren(h('div', 'board-empty', t('rune.forge.sourceEmpty')));
            return;
        }
        const rows = items.map(d => {
            const free = d.count - this.selected(d.id, d.tier);
            const label = `${essenceName(d.id)} · ${t('rune.tier', { tier: d.tier })}`;
            const btn = h('button', 'board-list-row rune-forge-pick');
            btn.type = 'button';
            btn.title = t('rune.forge.pick', { name: label });
            btn.disabled = triad ? d.count < runeFormulas.triadPerEssence() : free <= 0;
            btn.append(
                renderEssenceIcon(d.id, d.tier, LIST_ICON_SIZE),
                h('span', 'board-list-name', label),
                h('span', 'board-list-value', `×${free}`),
            );
            btn.addEventListener('click', () => this.pick(d.id, d.tier));
            return btn;
        });
        this.sourceList.replaceChildren(...rows);
    }

    // ANNAHME(R-17): Bedienung per Antippen — Lager-Zeile legt 1 Destillat in die Waagschale (A: setzt den Slot der Essenz),
    // Antippen in der Waagschale nimmt 1 heraus (A: Slot leeren). Kein Drag & Drop.
    private pick(id: string, tier: number): void {
        if (this.strategyId === 'triad') {
            // Dreiklang: je Essenz ein Slot — neue Wahl ersetzt die alte.
            for (const [key, e] of this.selection) if (e.id === id) this.selection.delete(key);
            this.selection.set(`${id}:${tier}`, { id, tier, count: runeFormulas.triadPerEssence() });
        } else {
            const key = `${id}:${tier}`;
            const entry = this.selection.get(key) ?? { id, tier, count: 0 };
            if (entry.count >= essenceStore.distillates.get(id, tier)) return;
            entry.count++;
            this.selection.set(key, entry);
        }
        this.update();
    }

    private unpick(id: string, tier: number, all: boolean): void {
        const key = `${id}:${tier}`;
        const entry = this.selection.get(key);
        if (!entry) return;
        if (all || entry.count <= 1) this.selection.delete(key);
        else entry.count--;
        this.update();
    }

    private updateSlots(): void {
        const slots = BASE_ESSENCES.map(essence => {
            const entry = [...this.selection.values()].find(e => e.id === essence);
            const slot = h('button', `board-cell rune-forge-slot${entry ? '' : ' board-cell--empty'}`);
            slot.type = 'button';
            if (entry) {
                slot.append(renderEssenceIcon(essence, entry.tier, SLOT_ICON_SIZE));
                slot.title = t('rune.forge.unpick', { name: `${essenceName(essence)} · ${t('rune.tier', { tier: entry.tier })}` });
                slot.addEventListener('click', () => this.unpick(entry.id, entry.tier, true));
            } else {
                slot.append(renderEssenceIcon(essence, undefined, SLOT_ICON_SIZE));
                slot.classList.add('rune-forge-slot--ghost');
                slot.title = t('rune.forge.slotEmpty', { name: essenceName(essence) });
            }
            return slot;
        });
        const wrap = h('div', 'rune-forge-slots');
        wrap.append(...slots);
        this.workArea.replaceChildren(wrap);
        this.mixLine.textContent = '';
        this.mixLine.hidden = true;
    }

    private updateScale(): void {
        const entries = [...this.selection.values()]
            .sort((a, b) => BASE_ESSENCES.indexOf(a.id as never) - BASE_ESSENCES.indexOf(b.id as never) || a.tier - b.tier);
        if (entries.length === 0) {
            this.workArea.replaceChildren(h('div', 'board-empty', t('rune.forge.scaleEmpty')));
            this.mixLine.textContent = '';
            this.mixLine.hidden = true;
            return;
        }
        const list = h('div', 'board-list rune-forge-scale');
        for (const e of entries) {
            const label = `${essenceName(e.id)} · ${t('rune.tier', { tier: e.tier })}`;
            const row = h('button', 'board-list-row rune-forge-pick');
            row.type = 'button';
            row.title = t('rune.forge.unpick', { name: label });
            row.append(
                renderEssenceIcon(e.id, e.tier, LIST_ICON_SIZE),
                h('span', 'board-list-name', label),
                h('span', 'board-list-value', `×${e.count}`),
            );
            row.addEventListener('click', () => this.unpick(e.id, e.tier, false));
            list.append(row);
        }
        this.workArea.replaceChildren(list);

        // Mischung in Essenz-Wert je Grundessenz
        const value: Record<string, number> = {};
        let total = 0;
        for (const e of entries) {
            const v = e.count * runeFormulas.distillateValue(e.tier);
            value[e.id] = (value[e.id] ?? 0) + v;
            total += v;
        }
        const parts = BASE_ESSENCES.map(id => `${essenceName(id)} ${fmtPercent(total > 0 ? (value[id] ?? 0) / total : 0)}`);
        this.mixLine.textContent = t('rune.forge.mix', { mix: parts.join(' · ') });
        this.mixLine.hidden = false;
    }

    private updateRecipes(triad: boolean): void {
        const show = !triad;
        this.recipeTitle.hidden = !show;
        this.recipeList.hidden = !show;
        if (!show) {
            this.recipeList.replaceChildren();
            return;
        }
        this.recipeTitle.textContent = t('rune.forge.recipesTitle');
        const rows = runeForge.kinds().map(k => {
            const row = h('div', 'board-list-row');
            const ratio = k.ratio ? BASE_ESSENCES.map(e => k.ratio![e]).join(' : ') : '';
            row.append(
                renderRuneIcon(k.id, undefined, LIST_ICON_SIZE),
                h('span', 'board-list-name', kindName(k.id)),
                h('span', 'board-list-value', ratio),
            );
            row.title = t('rune.forge.ratioOrder', {
                order: BASE_ESSENCES.map(essenceName).join(' : '),
            });
            return row;
        });
        this.recipeList.replaceChildren(...rows);
    }

    private updatePreview(p: ForgePreview): void {
        const box: HTMLElement[] = [];
        if (p.kind !== null) {
            const line = h('div', 'rune-forge-preview-line');
            line.append(renderRuneIcon(p.kind, p.ok ? p.tier : undefined, PREVIEW_ICON_SIZE));
            const text = h('div', 'rune-forge-preview-text');
            text.append(h('div', 'rune-forge-preview-name', kindName(p.kind)));
            if (p.ok) text.append(h('div', 'board-hint', t('rune.tier', { tier: p.tier })));
            text.append(h('div', 'board-hint', t('rune.forge.quality', { quality: fmtPercent(p.quality) })));
            line.append(text);
            box.push(line);
        }
        this.previewBox.replaceChildren(...box);
        this.previewBox.hidden = box.length === 0;

        this.forgeBtn.disabled = !p.ok;
        this.clearBtn.disabled = this.selection.size === 0;

        // Hinweis auf Verschwendung je Erkenntnis-Stufe: 0 nichts, 1 vage, ab 2 Zahl.
        const insight = formulas.taintInsight();
        const hint = !p.ok || p.taint <= 0 || insight <= 0 ? ''
            : insight === 1 ? t('rune.forge.taintVague') : t('rune.forge.taintExact', { amount: fmtTaint(p.taint) });
        if (this.taintHint.textContent !== hint) this.taintHint.textContent = hint;
        this.taintHint.hidden = hint === '';

        if (this.feedback) {
            this.setStatus(this.feedback.text, this.feedback.kind);
        } else if (!p.ok && p.reasonKey && this.selection.size > 0) {
            this.setStatus(this.reasonText(p.reasonKey), 'warn');
        } else {
            this.setStatus('', '');
        }
    }

    private updateStore(): void {
        const items = runeStore.all();
        if (items.length === 0) {
            this.storeList.replaceChildren(h('div', 'board-empty', t('rune.store.empty')));
            return;
        }
        const rows = items.map(r => {
            const row = h('div', 'board-list-row');
            const label = `${kindName(r.kind)} · ${t('rune.tier', { tier: r.tier })}`;
            row.title = label;
            row.append(
                renderRuneIcon(r.kind, r.tier, LIST_ICON_SIZE),
                h('span', 'board-list-name', label),
                h('span', 'board-list-value', `×${r.count}`),
            );
            return row;
        });
        this.storeList.replaceChildren(...rows);
    }

    private reasonText(key: string): string {
        return t(key, { n: runeFormulas.triadPerEssence() });
    }

    private setStatus(text: string, kind: string): void {
        if (this.status.textContent !== text) this.status.textContent = text;
        this.status.className = `board-status${kind ? ` board-status--${kind}` : ''}`;
    }

    // ── Aktionen ────────────────────────────────────────────────────

    private onForge(): void {
        const result = runeForge.forge(this.input());
        if (result.ok && result.kind !== null) {
            this.selection.clear();
            this.setFeedback({
                text: t('rune.forge.forged', { name: kindName(result.kind), tier: result.tier, n: result.produced }),
                kind: 'good',
            });
        } else {
            this.setFeedback({ text: this.reasonText(result.reasonKey ?? 'rune.reason.invalid'), kind: 'bad' });
        }
    }

    private setFeedback(fb: Feedback | null): void {
        this.feedback = fb;
        window.clearTimeout(this.feedbackTimer);
        if (fb) {
            this.feedbackTimer = window.setTimeout(() => {
                this.feedback = null;
                this.update();
            }, FEEDBACK_MS);
        }
        this.update();
    }
}
