/**
 * BoardView — Werkstatt-Ansicht (BOARD_SPEC §8).
 *
 * Oben: links Essenzbrett, rechts Destillation. Darunter: Vorrat, Lager, Taint.
 * Taint ist eine erforschte Mechanik: Was davon sichtbar ist, bestimmt formulas.taintInsight()
 * (0 = unsichtbar, 1 = Ahnung, 2 = Zähler, 3 = Wirkung). Gezählt und gewirkt wird immer.
 * Liest ausschließlich die öffentliche Board-Schnittstelle (src/board/index.ts) und
 * aktualisiert sich über boardState.onChange(). Alle Texte über t().
 */
import {
    boardState, essenceBoard, distillBoard, essenceStore, taint, formulas,
    collectibleEssences, isStone, isSlag, VOID_ID,
    type ChainResult, type DistillCell, type DistillEvent, type MoveResult,
} from '../board/index.js';
import { t, onLanguageChange } from '../i18n/index.js';
import { renderEssenceIcon, SLAG_ID } from './EssenceIcons.js';
import { ChainDragInput } from './ChainDragInput.js';
import { SwapDragInput } from './SwapDragInput.js';
import { animateCell, dropDelay, fallCell, flyGhost } from './CellAnimator.js';
import { UI_TIMING } from './UiTiming.js';

const CELL_ICON_SIZE = 38;
/** Ab dieser Lager-Höchststufe heißt der Hinweis „ab Stufe X“ statt „X bis Y“. */
const MAX_SHOWN_TIER = 20;
const LIST_ICON_SIZE = 22;
const FEEDBACK_MS = 2600;
const SECONDS_PER_MINUTE = 60;
const TIME_PAD = 2;

interface CellButton {
    btn: HTMLButtonElement;
    key: string;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function fmtAmount(n: number): string {
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function fmtTaint(n: number): string {
    return n.toFixed(2);
}

function fmtPercent(p: number): string {
    return `${(p * 100).toFixed(1)} %`;
}

/** Sekunden als m:ss. */
function fmtTime(seconds: number): string {
    const s = Math.ceil(seconds);
    return `${Math.floor(s / SECONDS_PER_MINUTE)}:${String(s % SECONDS_PER_MINUTE).padStart(TIME_PAD, '0')}`;
}

function essenceName(id: string): string {
    return t(`board.essenceName.${id}`);
}

export class BoardView {
    // Essenzbrett
    private essenceTitle = h('div', 'board-section-title');
    private essenceHint = h('div', 'board-hint');
    private essenceGrid = h('div', 'board-grid board-grid--essence');
    private essenceCells: CellButton[] = [];
    private essenceStatus = h('div', 'board-status');
    private essenceStreak = h('div', 'board-streak');
    private reshuffleBtn = h('button', 'board-btn');
    private reshuffleHint = h('span', 'board-btn-hint');
    private freeHint = h('span', 'board-btn-hint');
    private confirmBtn = h('button', 'board-btn');

    // Destillation
    private distillTitle = h('div', 'board-section-title');
    private distillHint = h('div', 'board-hint');
    private distillGrid = h('div', 'board-grid board-grid--distill');
    private distillSwipe: SwapDragInput | null = null;
    private distillCells: CellButton[] = [];
    private distillStatus = h('div', 'board-status');
    private distillNext = h('div', 'board-next');
    private distillNextLabel = h('span', 'board-next-label');
    private distillNextIcon = h('span', 'board-next-icon');
    private distillNextKey = '\u0000';
    private storeBtn = h('button', 'board-btn');
    private storeHint = h('span', 'board-btn-hint');
    private flushBtn = h('button', 'board-btn board-btn--taint');
    private flushHint = h('span', 'board-btn-hint');

    // Unten
    private bottomRow = h('div', 'board-row board-row--bottom');
    private taintPanel = h('section', 'board-panel board-panel--small');
    private supplyTitle = h('div', 'board-section-title');
    private supplyList = h('div', 'board-list');
    private storageTitle = h('div', 'board-section-title');
    private storageList = h('div', 'board-list');
    private taintTitle = h('div', 'board-section-title');
    private taintList = h('div', 'board-list');

    private essenceFeedback: { text: string; kind: string } | null = null;
    private distillFeedback: { text: string; kind: string } | null = null;
    private essenceFeedbackTimer = 0;
    private distillFeedbackTimer = 0;

    constructor(private container: HTMLElement) {
        this.build();
        boardState.onChange(() => this.update());
        onLanguageChange(() => {
            this.applyLabels();
            this.update();
        });
        this.applyLabels();
        this.update();
    }

    // ── Aufbau ──────────────────────────────────────────────────────

    private build(): void {
        this.container.innerHTML = '';
        this.container.classList.add('board-view');

        const top = h('div', 'board-row board-row--top');

        const essence = h('section', 'board-panel board-panel--essence');
        const essenceActions = h('div', 'board-actions');
        this.reshuffleBtn.type = 'button';
        this.reshuffleBtn.addEventListener('click', () => {
            essenceBoard.reshuffle();
            this.setEssenceFeedback(null);
        });
        this.confirmBtn.type = 'button';
        this.confirmBtn.addEventListener('click', () => {
            const result = essenceBoard.confirmChain();
            if (result) this.showChainResult(result);
        });
        const reshuffleGroup = h('div', 'board-action-group');
        reshuffleGroup.append(this.reshuffleBtn, this.reshuffleHint, this.freeHint);
        essenceActions.append(this.confirmBtn, reshuffleGroup);
        essence.append(this.essenceTitle, this.essenceHint, this.essenceGrid, this.essenceStreak, this.essenceStatus, essenceActions);
        new ChainDragInput(this.essenceGrid, {
            add: (r, c) => this.onEssenceClick(r, c),
            removeLast: () => {
                const sel = essenceBoard.getSelection();
                const last = sel[sel.length - 1];
                if (last) essenceBoard.click(last.r, last.c); // erneuter Klick = abwählen
            },
            selection: () => essenceBoard.getSelection(),
            release: () => {
                if (!essenceBoard.canConfirm()) return;
                const result = essenceBoard.confirmChain();
                if (result) this.showChainResult(result);
            },
        });

        const distill = h('section', 'board-panel board-panel--distill');
        this.distillSwipe = new SwapDragInput(this.distillGrid, {
            canStart: (r, c) => formulas.distillSwapAllowed() && isStone(distillBoard.getGrid()[r]?.[c] ?? null),
            swap: (from, to) => this.onDistillSwipe(from, to),
        });
        const distillActions = h('div', 'board-actions');
        this.storeBtn.type = 'button';
        this.storeBtn.addEventListener('click', () => {
            const sel = distillBoard.getSelected();
            if (sel) distillBoard.store(sel.r, sel.c);
        });
        this.flushBtn.type = 'button';
        this.flushBtn.addEventListener('click', () => {
            distillBoard.flush();
            this.setDistillFeedback(null);
        });
        const storeGroup = h('div', 'board-action-group');
        storeGroup.append(this.storeBtn, this.storeHint);
        const flushGroup = h('div', 'board-action-group');
        flushGroup.append(this.flushBtn, this.flushHint);
        distillActions.append(storeGroup, flushGroup);
        this.distillNext.append(this.distillNextLabel, this.distillNextIcon);
        distill.append(this.distillTitle, this.distillHint, this.distillNext, this.distillGrid, this.distillStatus, distillActions);

        top.append(essence, distill);

        const bottom = this.bottomRow;
        const supply = h('section', 'board-panel board-panel--small');
        supply.append(this.supplyTitle, this.supplyList);
        const storage = h('section', 'board-panel board-panel--small');
        storage.append(this.storageTitle, this.storageList);
        const taintPanel = this.taintPanel;
        taintPanel.append(this.taintTitle, this.taintList);
        bottom.append(supply, storage, taintPanel);

        this.container.append(top, bottom);
    }

    private applyLabels(): void {
        this.essenceTitle.textContent = t('board.essence.title');
        const k = formulas.chainLength();
        const max = formulas.chainLengthMax();
        this.essenceHint.textContent = max > k
            ? t('board.essence.hintLong', { n: k, max })
            : t('board.essence.hint', { n: k });
        this.reshuffleBtn.textContent = t('board.essence.reshuffle');
        this.confirmBtn.textContent = t('board.essence.confirm');
        this.distillTitle.textContent = t('board.distill.title');
        this.distillHint.textContent = formulas.distillPlaceMode()
            ? t('board.distill.hintPlace', { n: formulas.mergeCount() })
            : t('board.distill.hint', { n: formulas.mergeCount() });
        this.distillNextLabel.textContent = t('board.distill.next');
        this.storeBtn.textContent = t('board.distill.store');
        this.flushBtn.textContent = t('board.distill.flush');
        this.supplyTitle.textContent = t('board.supply.title');
        this.storageTitle.textContent = t('board.storage.title');
    }

    // ── Aktualisieren ───────────────────────────────────────────────

    private update(): void {
        this.applyLabels(); // Hinweise enthalten Parameter (änderbar per Upgrade)
        this.updateEssenceBoard();
        this.updateDistillBoard();
        this.updateSupply();
        this.updateStorage();
        this.updateTaint();
    }

    private ensureCells(grid: HTMLElement, cells: CellButton[], n: number, onClick: (r: number, c: number, e: MouseEvent) => void,
        onDbl?: (r: number, c: number) => void): void {
        if (cells.length === n * n) return;
        grid.innerHTML = '';
        cells.length = 0;
        grid.style.gridTemplateColumns = `repeat(${n}, var(--board-cell))`;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const btn = h('button', 'board-cell');
                btn.type = 'button';
                btn.dataset.r = String(r);
                btn.dataset.c = String(c);
                btn.addEventListener('click', e => onClick(r, c, e));
                if (onDbl) btn.addEventListener('dblclick', () => onDbl(r, c));
                grid.appendChild(btn);
                cells.push({ btn, key: '\u0000' });
            }
        }
    }

    private updateEssenceBoard(): void {
        const grid = essenceBoard.getGrid();
        const n = grid.length;
        // Maus/Touch laufen über ChainDragInput; der click-Handler bedient nur noch die Tastatur (detail 0)
        this.ensureCells(this.essenceGrid, this.essenceCells, n, (r, c, e) => {
            if (e.detail === 0) this.onEssenceClick(r, c);
        });
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cell = this.essenceCells[r * n + c];
                const id = grid[r][c];
                if (cell.key !== id) {
                    cell.key = id;
                    cell.btn.replaceChildren(renderEssenceIcon(id, undefined, CELL_ICON_SIZE));
                    cell.btn.title = essenceName(id);
                }
                cell.btn.classList.toggle('board-cell--selected', essenceBoard.isSelected(r, c));
                cell.btn.classList.toggle('board-cell--void', id === VOID_ID);
            }
        }

        const voidCells = grid.flat().filter(e => e === VOID_ID).length;
        const validChains = essenceBoard.countValidChains();
        const cost = formulas.essenceResetTaint({ cells: n * n, voidCells, validChainsLeft: validChains });
        // Kostenloses Neu-Mischen bereit → kein Kostenhinweis
        if (essenceBoard.isFreeReshuffleReady()) this.setHint(this.reshuffleHint, '');
        else this.setCostHint(this.reshuffleHint, 'board.essence.reshuffleVague', 'board.essence.reshuffleHint', cost);
        this.setHint(this.freeHint, !formulas.freeReshuffleEnabled() ? ''
            : essenceBoard.isFreeReshuffleReady() ? t('board.essence.freeReady')
                : t('board.essence.freeIn', { time: fmtTime(essenceBoard.freeReshuffleRemaining()) }));

        // Ruhe-Bonus: Ketten seit dem letzten Neu-Mischen und der Bonus der nächsten Kette
        const streak = essenceBoard.getCalmStreak();
        const bonus = formulas.calmStreakFactor(streak) - 1;
        this.setHint(this.essenceStreak, streak > 0 && bonus > 0
            ? t('board.essence.streak', { n: streak, bonus: Math.round(bonus * 100) })
            : '');
        this.essenceStreak.classList.toggle('board-streak--hot', bonus >= formulas.calmStreakFactor(Infinity) - 1 - 1e-9 && bonus > 0);

        // „Kette werten“ nur, wenn längere Ketten erlaubt sind
        this.confirmBtn.hidden = formulas.chainLengthMax() <= formulas.chainLength();
        this.confirmBtn.disabled = !essenceBoard.canConfirm();

        if (this.essenceFeedback) {
            this.setStatus(this.essenceStatus, this.essenceFeedback.text, this.essenceFeedback.kind);
        } else if (validChains === 0) {
            this.setStatus(this.essenceStatus, t('board.essence.noChain'), 'warn');
        } else {
            this.setStatus(this.essenceStatus, '', '');
        }
    }

    private updateDistillBoard(): void {
        const grid = distillBoard.getGrid();
        const n = grid.length;
        const sel = distillBoard.getSelected();
        const minTier = formulas.minStoreTier();
        this.ensureCells(this.distillGrid, this.distillCells, n,
            (r, c) => this.onDistillClick(r, c),
            (r, c) => this.onDistillStore(r, c));

        let empty = 0;
        // Animationen: Ereignisse der Destillation (Verschmelzen, Fallen) laufen nacheinander ab
        const events = distillBoard.takeEventLog();
        const mergeTargets = new Set(events.flatMap(e => (e.kind === 'merge' ? e.info.created.map(p => `${p.r},${p.c}`) : [])));
        const merged: HTMLElement[] = [];
        const dropped: HTMLElement[] = [];
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const cell = this.distillCells[r * n + c];
                const data: DistillCell = grid[r][c];
                const key = isStone(data) ? `${data.essence}:${data.tier}` : isSlag(data) ? SLAG_ID : '';
                if (cell.key !== key) {
                    const prev = cell.key;
                    if (prev !== '\u0000' && key !== '') {
                        const [pe, pt] = prev.split(':');
                        const tierUp = isStone(data) && pe === data.essence && Number(pt) < data.tier;
                        if (tierUp || mergeTargets.has(`${r},${c}`)) merged.push(cell.btn);
                        else dropped.push(cell.btn);
                    }
                    cell.key = key;
                    if (isStone(data)) {
                        cell.btn.replaceChildren(renderEssenceIcon(data.essence, data.tier, CELL_ICON_SIZE));
                        cell.btn.title = `${essenceName(data.essence)} · ${t('board.tier', { tier: data.tier })}`;
                    } else if (isSlag(data)) {
                        cell.btn.replaceChildren(renderEssenceIcon(SLAG_ID, undefined, CELL_ICON_SIZE));
                        cell.btn.title = essenceName(SLAG_ID);
                    } else {
                        cell.btn.replaceChildren();
                        cell.btn.title = '';
                    }
                }
                if (data === null) empty++;
                cell.btn.classList.toggle('board-cell--selected', !!sel && sel.r === r && sel.c === c);
                cell.btn.classList.toggle('board-cell--empty', data === null);
                cell.btn.classList.toggle('board-cell--storable', isStone(data) && formulas.canStoreTier(data.tier));
            }
        }

        if (events.length > 0) this.playDistillEvents(events, n);
        else {
            // Änderungen ohne Ereignis (z. B. Laden): Ziel aufleuchten, Rest fällt nach
            for (const btn of merged) animateCell(btn, 'merge');
            dropped.forEach((btn, i) => animateCell(btn, 'drop', dropDelay(i)));
        }

        const selCell = sel ? grid[sel.r][sel.c] : null;
        this.storeBtn.disabled = !(isStone(selCell) && formulas.canStoreTier(selCell.tier));
        const maxTier = formulas.maxStoreTier();
        this.storeHint.textContent = maxTier >= MAX_SHOWN_TIER
            ? t('board.distill.storeHintAll', { min: minTier })
            : maxTier <= minTier
                ? t('board.distill.storeHintOne', { min: minTier })
                : t('board.distill.storeHint', { min: minTier, max: maxTier });
        const preview = distillBoard.flushPreview();
        const cost = formulas.distillFlushTaint({ wastedValue: preview.wastedValue, slagCells: preview.slagCells });
        this.setCostHint(this.flushHint, 'board.distill.flushVague', 'board.distill.flushHint', cost);
        if (this.flushHint.hidden) this.setHint(this.flushHint, t('board.distill.flushRefund'));
        this.flushBtn.disabled = empty === n * n;

        // Platzier-Modus: Vorschau des nächsten Steins
        const placeMode = formulas.distillPlaceMode();
        const next = distillBoard.getNext();
        this.distillNext.hidden = !placeMode;
        const nextKey = isStone(next) ? `${next.essence}:${next.tier}` : isSlag(next) ? SLAG_ID : '';
        if (nextKey !== this.distillNextKey) {
            this.distillNextKey = nextKey;
            this.distillNextIcon.replaceChildren(
                isStone(next) ? renderEssenceIcon(next.essence, next.tier, CELL_ICON_SIZE)
                    : isSlag(next) ? renderEssenceIcon(SLAG_ID, undefined, CELL_ICON_SIZE) : document.createTextNode('–'));
            if (nextKey) animateCell(this.distillNextIcon, 'drop');
        }

        if (this.distillFeedback) {
            this.setStatus(this.distillStatus, this.distillFeedback.text, this.distillFeedback.kind);
        } else if (placeMode) {
            if (empty === 0) this.setStatus(this.distillStatus, t('board.distill.noSpace'), 'warn');
            else if (!next) this.setStatus(this.distillStatus, t('board.distill.waiting'), 'muted');
            else this.setStatus(this.distillStatus, '', '');
        } else if (empty === n * n) {
            this.setStatus(this.distillStatus, t('board.distill.waiting'), 'muted');
        } else if (!distillBoard.hasPossibleMerge()) {
            this.setStatus(this.distillStatus, t('board.distill.noMerge'), 'warn');
        } else {
            this.setStatus(this.distillStatus, '', '');
        }
    }

    private updateSupply(): void {
        const rows = collectibleEssences().map(def => {
            const row = h('div', 'board-list-row');
            row.title = essenceName(def.id);
            row.append(
                renderEssenceIcon(def.id, undefined, LIST_ICON_SIZE),
                h('span', 'board-list-name', essenceName(def.id)),
                h('span', 'board-list-value', fmtAmount(essenceStore.get(def.id))),
            );
            return row;
        });
        this.supplyList.replaceChildren(...rows);
    }

    private updateStorage(): void {
        const items = essenceStore.distillates.all();
        if (items.length === 0) {
            this.storageList.replaceChildren(h('div', 'board-empty', t('board.storage.empty')));
            return;
        }
        const rows = items.map(d => {
            const row = h('div', 'board-list-row');
            row.title = `${essenceName(d.id)} · ${t('board.tier', { tier: d.tier })}`;
            row.append(
                renderEssenceIcon(d.id, d.tier, LIST_ICON_SIZE + 6),
                h('span', 'board-list-name', `${essenceName(d.id)} · ${t('board.tier', { tier: d.tier })}`),
                h('span', 'board-list-value', `×${d.count}`),
            );
            return row;
        });
        this.storageList.replaceChildren(...rows);
    }

    /**
     * Kostenhinweis an „Neu mischen“ / „Kolben leeren“ je nach Erkenntnis-Stufe:
     * 0 = kein Hinweis, 1 = vager Text ohne Zahl, ab 2 = genaue Taint-Kosten.
     */
    /**
     * Spielt die Ereignisse der Destillation als Zeitleiste ab: Merge → Steine fliegen zusammen, Ziel leuchtet;
     * Fallen → Steine rutschen von ihrer alten Reihe (oder von oberhalb des Bretts) an ihr neues Feld.
     * Das Brett zeigt schon den Endzustand; die Icons werden bis zu ihrem Einsatz an der alten Stelle gehalten.
     */
    private playDistillEvents(events: DistillEvent[], n: number): void {
        const btnAt = (p: { r: number; c: number }) => this.distillCells[p.r * n + p.c]?.btn;
        const key = (p: { r: number; c: number }) => `${p.r},${p.c}`;
        const first = this.distillCells[0]?.btn;
        const second = n > 1 ? this.distillCells[n]?.btn : undefined;
        const pitch = first && second
            ? second.getBoundingClientRect().top - first.getBoundingClientRect().top
            : (first?.getBoundingClientRect().height ?? 0);
        // Wo landet ein Feld am Ende? (für Merge-Leuchten und verkettete Fälle)
        type Arrival = { startRow: number; t: number; duration: number; outside: boolean };
        const arrivals = new Map<string, Arrival>();
        const glows = new Map<string, number>(); // aktuelle Position → Zeitpunkt des Aufleuchtens
        let t = 0;
        for (const ev of events) {
            if (ev.kind === 'merge') {
                const m = ev.info;
                const target = m.created[0] ? btnAt(m.created[0]) : undefined;
                if (target) {
                    for (const p of m.group) {
                        if (m.created.some(c => c.r === p.r && c.c === p.c)) continue;
                        const from = btnAt(p);
                        if (from) flyGhost(this.distillGrid, from, target, renderEssenceIcon(m.essence, m.fromTier, CELL_ICON_SIZE), t);
                    }
                }
                for (const c of m.created) glows.set(key(c), t + UI_TIMING.mergeFlyMs);
                t += UI_TIMING.mergeStepMs;
                continue;
            }
            // Fallen: alle Züge eines Schritts gleichzeitig (erst alte Einträge einsammeln, dann neu setzen)
            const maxRows = Math.max(0, ...ev.moves.map(m => m.to.r - m.from.r));
            const duration = UI_TIMING.fallMs + maxRows * UI_TIMING.fallRowMs;
            const movedArr = ev.moves.map(m => ({ m, prev: arrivals.get(key(m.from)), glow: glows.get(key(m.from)) }));
            for (const { m } of movedArr) { arrivals.delete(key(m.from)); glows.delete(key(m.from)); }
            for (const { m, prev, glow } of movedArr) {
                const outside = m.from.r < 0;
                arrivals.set(key(m.to), {
                    startRow: prev ? prev.startRow : m.from.r,
                    t,
                    duration,
                    outside: prev ? prev.outside : outside,
                });
                if (glow !== undefined) glows.set(key(m.to), glow);
            }
            t += maxRows > 0 ? duration : UI_TIMING.dropStaggerMs;
        }
        for (const [k, g] of glows) {
            const [r, c] = k.split(',').map(Number);
            const btn = btnAt({ r, c });
            if (btn) animateCell(btn, 'merge', g);
        }
        let i = 0;
        for (const [k, a] of arrivals) {
            const [r, c] = k.split(',').map(Number);
            const btn = btnAt({ r, c });
            if (!btn) continue;
            const rows = r - a.startRow;
            if (rows > 0 && pitch > 0) fallCell(btn, rows, pitch, a.t, a.duration, a.outside);
            else animateCell(btn, 'drop', dropDelay(i++, a.t));
        }
    }

    private setCostHint(el: HTMLElement, vagueKey: string, exactKey: string, cost: number): void {
        const insight = formulas.taintInsight();
        const text = insight <= 0 ? '' : insight === 1 ? t(vagueKey) : t(exactKey, { amount: fmtTaint(cost) });
        if (el.textContent !== text) el.textContent = text;
        el.hidden = text === '';
    }

    private setHint(el: HTMLElement, text: string): void {
        if (el.textContent !== text) el.textContent = text;
        el.hidden = text === '';
    }

    /** Taint-Panel: Stufe 0 ausgeblendet, 1 nur Gesamt, 2 alle Zähler, 3 zusätzlich Wirkung. */
    private updateTaint(): void {
        const insight = formulas.taintInsight();
        const visible = insight >= 1;
        this.taintPanel.hidden = !visible;
        this.bottomRow.classList.toggle('board-row--no-taint', !visible);
        // Unerkannt: auch versteckt kein Taint-Wort im DOM
        this.taintTitle.textContent = visible ? t('board.taint.title') : '';
        if (!visible) {
            this.taintList.replaceChildren();
            return;
        }

        const entries: [string, string, string][] = [];
        if (insight >= 2) {
            entries.push(
                ['board.taint.essence', fmtTaint(taint.essence), ''],
                ['board.taint.distill', fmtTaint(taint.distill), ''],
                ['board.taint.rune', fmtTaint(taint.rune), ''],
            );
        }
        entries.push(['board.taint.total', fmtTaint(taint.total), 'board-list-row--total']);
        if (insight >= 3) {
            entries.push(
                ['board.taint.blackChance', fmtPercent(formulas.blackChance(taint.essence)), 'board-list-row--effect'],
                ['board.taint.slagChance', fmtPercent(formulas.slagChance(taint.distill)), 'board-list-row--effect'],
            );
        }
        const rows = entries.map(([key, value, extra]) => {
            const row = h('div', `board-list-row board-list-row--taint ${extra}`.trim());
            row.append(h('span', 'board-list-name', t(key)), h('span', 'board-list-value', value));
            return row;
        });
        this.taintList.replaceChildren(...rows);
    }

    private setStatus(el: HTMLElement, text: string, kind: string): void {
        if (el.textContent !== text) el.textContent = text;
        el.className = `board-status${kind ? ` board-status--${kind}` : ''}`;
    }

    // ── Aktionen ────────────────────────────────────────────────────

    private onEssenceClick(r: number, c: number): void {
        const result = essenceBoard.click(r, c);
        if (result) this.showChainResult(result);
    }

    private showChainResult(result: ChainResult): void {
        if (!result.valid) {
            this.setEssenceFeedback({ text: t('board.essence.chainInvalid'), kind: 'bad' });
            this.essenceGrid.classList.remove('board-grid--shake');
            void this.essenceGrid.offsetWidth; // Animation neu starten
            this.essenceGrid.classList.add('board-grid--shake');
            return;
        }
        const n = essenceBoard.getSize();
        [...result.cells, ...result.cleansedVoid].forEach((p, i) => {
            const cell = this.essenceCells[p.r * n + p.c];
            if (cell) animateCell(cell.btn, 'drop', dropDelay(i));
        });
        const parts = Object.entries(result.yields).map(([id, n]) => `+${fmtAmount(n)} ${essenceName(id)}`);
        if (result.cleansedVoid.length > 0) parts.push(t('board.essence.cleansed'));
        const text = parts.length > 0 ? `${t('board.essence.chainValid')}: ${parts.join(', ')}` : t('board.essence.chainValid');
        this.setEssenceFeedback({ text, kind: 'good' });
    }

    /** Wischen in der Destillation: Stein mit dem Nachbarn in Wischrichtung tauschen. */
    private onDistillSwipe(from: { r: number; c: number }, to: { r: number; c: number }): void {
        const n = distillBoard.getGrid().length;
        if (to.r < 0 || to.c < 0 || to.r >= n || to.c >= n) return;
        const sel = distillBoard.getSelected();
        if (!sel || sel.r !== from.r || sel.c !== from.c) distillBoard.select(from.r, from.c);
        this.onDistillMove(to.r, to.c);
    }

    private onDistillClick(r: number, c: number): void {
        if (this.distillSwipe?.swallowClick()) return;
        this.onDistillMove(r, c);
    }

    private onDistillMove(r: number, c: number): void {
        const result: MoveResult = distillBoard.select(r, c);
        if ((result.kind === 'swapped' || result.kind === 'placed') && result.merges.length > 0) {
            const parts = result.merges.map(m =>
                `${essenceName(m.essence)} ${t('board.tier', { tier: m.fromTier + 1 })}${m.produced > 1 ? ` ×${m.produced}` : ''}`);
            this.setDistillFeedback({ text: `${t('board.distill.merged')}: ${parts.join(', ')}`, kind: 'good' });
        }
    }

    private onDistillStore(r: number, c: number): void {
        distillBoard.store(r, c);
    }

    private setEssenceFeedback(fb: { text: string; kind: string } | null): void {
        this.essenceFeedback = fb;
        window.clearTimeout(this.essenceFeedbackTimer);
        if (fb) {
            this.essenceFeedbackTimer = window.setTimeout(() => {
                this.essenceFeedback = null;
                this.update();
            }, FEEDBACK_MS);
        }
        this.update();
    }

    private setDistillFeedback(fb: { text: string; kind: string } | null): void {
        this.distillFeedback = fb;
        window.clearTimeout(this.distillFeedbackTimer);
        if (fb) {
            this.distillFeedbackTimer = window.setTimeout(() => {
                this.distillFeedback = null;
                this.update();
            }, FEEDBACK_MS);
        }
        this.update();
    }
}
