/**
 * GolemWorkshopView — Golem-Werkstatt (PHASE2_CONTRACTS §3, specs/GOLEM2_SPEC.md).
 *
 * Vor „Golemkunst“: kurzer gesperrter Hinweis.
 * Danach: Bauen (je baubarer Art: Werte, Runenkosten als Icons, ggf. Material, Bau-Knopf),
 *         Golems (je Art: untätig / Werkstatt / Welt, Zuordnen per Knopf), Werkstatt-Leistung (Ketten/min).
 * Welt-Zuordnung (Ressourcenwahl) erst nach „Pforte“.
 * Liest nur src/golems/workshop/index.ts, src/runes/index.ts (Icons/Änderungen), src/world/ring/index.ts (Ressourcen),
 * alle Texte über t(). Live auf golemWorkshop.onChange (inkl. Runen-/Forschungs-Änderungen) und Sprachwechsel.
 */
import './styles/golem-workshop.css';
import { golemWorkshop, golemFormulas, worldSlot, type GolemKindDef, type GolemSlot } from '../golems/workshop/index.js';
import { ringWorld } from '../world/ring/index.js';
import { t, onLanguageChange } from '../i18n/index.js';
import { renderRuneIcon } from './RuneIcons.js';

const COST_ICON_SIZE = 24;
const SECONDS_PER_MINUTE = 60;
const STAT_DIGITS = 2;
const RATE_DIGITS = 1;
/** Runen-Icon für Kosten ohne Art (Variante A). */
const ANY_RUNE_ICON = 'plain';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function btn(text: string, onClick: () => void, enabled: boolean, title?: string): HTMLButtonElement {
    const b = h('button', 'board-btn golem-btn', text);
    b.type = 'button';
    b.disabled = !enabled;
    if (title) b.title = title;
    b.addEventListener('click', onClick);
    return b;
}

function fmt(n: number, digits: number): string {
    return String(Number(n.toFixed(digits)));
}

function kindName(id: string): string {
    return t(`golem.kind.${id}`);
}

export class GolemWorkshopView {
    private title = h('div', 'board-section-title');
    private hint = h('div', 'board-hint');
    private locked = h('div', 'board-empty golem-locked');
    private body = h('div', 'board-row golem-row');

    private buildTitle = h('div', 'board-section-title');
    private buildList = h('div', 'board-list golem-build');
    private crewTitle = h('div', 'board-section-title');
    private essenceLine = h('div', 'board-hint golem-essence-line');
    private crewList = h('div', 'board-list golem-crew');
    private worldHint = h('div', 'board-hint');

    /** Gewählte Ressource für „in die Welt schicken“. */
    private targetResource = '';

    constructor(private container: HTMLElement) {
        this.build();
        golemWorkshop.onChange(() => this.update());
        onLanguageChange(() => this.update());
        this.update();
    }

    private build(): void {
        this.container.innerHTML = '';
        this.container.classList.add('board-view', 'golem-workshop-view');

        const head = h('section', 'board-panel board-panel--small');
        head.append(this.title, this.hint, this.locked);

        const buildPanel = h('section', 'board-panel');
        buildPanel.append(this.buildTitle, this.buildList);
        const crewPanel = h('section', 'board-panel');
        crewPanel.append(this.crewTitle, this.essenceLine, this.crewList, this.worldHint);
        this.body.append(buildPanel, crewPanel);

        this.container.append(head, this.body);
    }

    private update(): void {
        const unlocked = golemWorkshop.hasFlag('golems');
        this.title.textContent = t('golem.view.title');
        this.hint.textContent = unlocked ? t('golem.view.hint') : '';
        this.locked.textContent = t('golem.view.locked');
        this.locked.hidden = unlocked;
        this.body.hidden = !unlocked;
        if (!unlocked) return;

        this.buildTitle.textContent = t('golem.view.buildTitle');
        this.crewTitle.textContent = t('golem.view.crewTitle');
        this.updateBuild();
        this.updateCrew();
    }

    // ── Bauen ───────────────────────────────────────────────────────

    private updateBuild(): void {
        const kinds = golemWorkshop.kinds();
        if (kinds.length === 0) {
            this.buildList.replaceChildren(h('div', 'board-empty', t('golem.view.noKinds')));
            return;
        }
        this.buildList.replaceChildren(...kinds.map(k => this.buildRow(k)));
    }

    private buildRow(def: GolemKindDef): HTMLElement {
        const row = h('div', 'board-list-row golem-build-row');
        const info = h('div', 'golem-build-info');
        info.append(h('span', 'board-list-name', kindName(def.id)), h('span', 'golem-stats', this.statsText(def)));

        const cost = h('div', 'golem-cost');
        cost.title = t('golem.view.costTitle');
        for (const c of def.cost) {
            const item = h('span', 'golem-cost-item');
            item.append(renderRuneIcon(c.kind ?? ANY_RUNE_ICON, c.minTier, COST_ICON_SIZE), h('span', '', `×${c.count}`));
            item.title = c.kind ? t(`rune.kind.${c.kind}`) : t('golem.view.anyRune');
            cost.append(item);
        }
        for (const [id, n] of Object.entries(golemWorkshop.materialCost(def.id))) {
            cost.append(h('span', 'golem-cost-item golem-material', t('golem.view.material', { name: t(`golem.material.${id}`), n })));
        }

        const can = golemWorkshop.canCraft(def.id);
        const build = btn(t('golem.view.build'), () => golemWorkshop.craft(def.id), can,
            can ? undefined : t('golem.view.cannotBuild'));
        row.append(info, cost, build);
        return row;
    }

    private statsText(def: GolemKindDef): string {
        const s = def.stats;
        const parts = [
            t('golem.stat.speed', { v: fmt(s.speed, STAT_DIGITS) }),
            t('golem.stat.carry', { v: fmt(s.carry, STAT_DIGITS) }),
        ];
        if (s.care !== 0) parts.push(t('golem.stat.care', { v: fmt(s.care, STAT_DIGITS) }));
        if (s.regrowth !== 1) parts.push(t('golem.stat.regrowth', { v: fmt(s.regrowth, STAT_DIGITS) }));
        return parts.join(' · ');
    }

    // ── Golems & Zuordnung ─────────────────────────────────────────

    private updateCrew(): void {
        const working = golemWorkshop.count('essence');
        const perMin = golemFormulas.chainsPerSecond(working) * SECONDS_PER_MINUTE;
        this.essenceLine.textContent = t('golem.view.essenceRate', {
            n: working, rate: fmt(perMin, RATE_DIGITS), played: golemWorkshop.playedChains(),
        });

        const gate = golemWorkshop.hasFlag('gate');
        const resources = ringWorld.resourceIds();
        if (!resources.includes(this.targetResource)) this.targetResource = resources[0] ?? '';
        this.worldHint.textContent = gate ? '' : t('golem.view.worldLocked');
        this.worldHint.hidden = gate;

        const buildable = new Set(golemWorkshop.kinds().map(k => k.id));
        const owned = golemWorkshop.ownedKinds();
        if (owned.length === 0) {
            this.crewList.replaceChildren(h('div', 'board-empty', t('golem.view.none')));
            return;
        }
        const rows: HTMLElement[] = [];
        if (gate) rows.push(this.targetPicker(resources));
        for (const kind of owned) rows.push(this.crewRow(kind, buildable.has(kind), gate, resources));
        this.crewList.replaceChildren(...rows);
    }

    private targetPicker(resources: string[]): HTMLElement {
        const wrap = h('label', 'golem-target');
        wrap.append(h('span', '', t('golem.view.target')));
        const select = h('select', 'golem-select');
        for (const id of resources) {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = t(`ring.res.${id}`);
            opt.selected = id === this.targetResource;
            select.append(opt);
        }
        select.addEventListener('change', () => {
            this.targetResource = select.value;
            this.update();
        });
        wrap.append(select);
        return wrap;
    }

    // ANNAHME(G-12): Bedienung per Knopf, je Klick 1 Golem; in die Welt zuerst aus „untätig“, sonst aus der Werkstatt;
    //               Rückruf aus der Welt nach „untätig“.
    private crewRow(kind: string, buildable: boolean, gate: boolean, resources: string[]): HTMLElement {
        const row = h('div', 'golem-crew-row');
        const head = h('div', 'golem-crew-head');
        head.append(h('span', 'board-list-name', kindName(kind)));
        if (!buildable) head.append(h('span', 'golem-tag', t('golem.view.retired')));
        row.append(head);

        const idle = golemWorkshop.count('idle', kind);
        const essence = golemWorkshop.count('essence', kind);
        const move = (from: GolemSlot, to: GolemSlot) => () => golemWorkshop.assign(kind, from, to, 1);

        const line = h('div', 'golem-crew-line');
        line.append(
            h('span', 'golem-count', t('golem.task.idle', { n: idle })),
            btn(t('golem.view.toEssence'), move('idle', 'essence'), idle > 0),
            h('span', 'golem-count', t('golem.task.essence', { n: essence })),
            btn(t('golem.view.toIdle'), move('essence', 'idle'), essence > 0),
        );
        if (gate && this.targetResource) {
            const target = worldSlot(this.targetResource);
            const from: GolemSlot = idle > 0 ? 'idle' : 'essence';
            line.append(btn(t('golem.view.toWorld', { res: t(`ring.res.${this.targetResource}`) }),
                move(from, target), idle + essence > 0));
        }
        row.append(line);

        for (const res of resources) {
            const n = golemWorkshop.count('world', kind, res);
            if (n <= 0) continue;
            const w = h('div', 'golem-crew-line golem-crew-world');
            w.append(
                h('span', 'golem-count', t('golem.task.world', { n, res: t(`ring.res.${res}`) })),
                btn(t('golem.view.recall'), move(worldSlot(res), 'idle'), true),
            );
            row.append(w);
        }
        return row;
    }
}
