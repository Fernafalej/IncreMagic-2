/**
 * main.ts — Bootstrap
 * Startet den Ticker, registriert EventBus-Handler, initialisiert UI.
 */
import { gameState } from './core/GameState.js';
import { ticker } from './core/Ticker.js';
import { eventBus } from './core/EventBus.js';
import { calculateOffline } from './core/OfflineCalc.js';
import { worldMana } from './resources/WorldMana.js';
import { ResourceCircleView } from './ui/ResourceCircleView.js';
import { HUD } from './ui/HUD.js';
import { GolemView } from './ui/GolemView.js';
import { OrderQueueView } from './ui/OrderQueueView.js';
import { SavePanel } from './ui/panels/SavePanel.js';
import { ScribeListPanel } from './ui/panels/ScribeListPanel.js';
import { golemManager } from './golems/GolemManager.js';
import { createOrder } from './golems/OrderSystem.js';
import { saveManager } from './saves/SaveManager.js';
import { BoardView } from './ui/BoardView.js';
import { TabBar } from './ui/TabBar.js';
import './golems/ScribeGolem.js'; // Singleton initialisieren — läuft dann via Ticker
import './world/HarvestArea.js';  // HarvestArea-Singleton initialisieren
import { distillBoard } from './board/index.js';
import { RuneForgeView } from './ui/RuneForgeView.js';
import { mountVersionBadge } from './ui/VersionBadge.js';
import { ResearchView } from './ui/ResearchView.js';
import { GolemWorkshopView } from './ui/GolemWorkshopView.js';
import { RingWorldView } from './ui/RingWorldView.js';
import { workshopResearch } from './research/workshop/index.js';
import { wirePhase2, tickPhase2 } from './core/Phase2Wiring.js';

// Phase 2 verdrahten, bevor der Spielstand geladen wird (Offline-Ernte braucht das Ernte-Ziel)
wirePhase2();

// --- Spielstand laden (HarvestAreas VOR GolemPools) ---
const hasSave = saveManager.load();

if (hasSave) {
    // Offline-Zeit berechnen: lastSaved aus dem geladenen GameState
    const lastSaved = (gameState as any).lastSaved as number | undefined;
    if (lastSaved) {
        const secondsOffline = Math.floor((Date.now() - lastSaved) / 1000);
        if (secondsOffline > 0) {
            calculateOffline(gameState, secondsOffline);
        }
    }
} else {
    // Bestätigt (Dennis, 2026-12-20, I-05): keine Start-Golems mehr — Golems gibt es erst nach „Golemkunst“.
    // Der alte Start (je 1 Sammler für Erde/Wasser/Holz) bleibt als Funktion für den alten Welt-Tab erhalten.
    void startLegacyWorldGolems;
}

/** Alter Spielstart (Welt-Tab mit HarvestArea): je 1 Sammler-Golem für Erde, Wasser, Holz. Derzeit ungenutzt. */
function startLegacyWorldGolems(): void {
    golemManager.addToPool('earth-gatherer', '', 1);
    golemManager.assignPool('earth-gatherer', createOrder('HARVEST', 'earth', 0, 5));
    golemManager.addToPool('water-gatherer', '', 1);
    golemManager.assignPool('water-gatherer', createOrder('HARVEST', 'water', 0, 5));
    golemManager.addToPool('wood-gatherer', '', 1);
    golemManager.assignPool('wood-gatherer', createOrder('HARVEST', 'wood', 0, 5));
}

// --- Werkstatt: Destillation jeden Tick aus dem Essenz-Vorrat nachfüllen ---
ticker.register((delta) => {
    distillBoard.refill();
    tickPhase2(delta);
});

// --- Autosave alle 5 Sekunden ---
setInterval(() => {
    saveManager.save();
}, 5000);

// --- EventBus: MANA_LOW Handler ---
eventBus.on('MANA_LOW', (event) => {
    console.log(`[EventBus] MANA_LOW empfangen — Level: ${event.level}`);
});

eventBus.on('TAINT_RISING', (event) => {
    console.log(`[EventBus] TAINT_RISING — Amount: ${event.amount}`);
});

eventBus.on('RESEARCH_UNLOCKED', (event) => {
    console.log(`[EventBus] RESEARCH_UNLOCKED empfangen — ID: ${event.nodeId}`);
});

// --- UI initialisieren ---

// 1. ResourceCircleView als Panel (hängt sich an <body>; danach in die Welt-Ansicht verschieben)
const worldView = document.getElementById('world-view') as HTMLElement | null;
const lastBeforeCircles = document.body.lastElementChild;
new ResourceCircleView();
const circlePanel = document.body.lastElementChild as HTMLElement | null;
if (worldView && circlePanel && circlePanel !== lastBeforeCircles) {
    worldView.appendChild(circlePanel);
}

// 2. HUD im Container
const hudContainer = document.getElementById('hud-container') as HTMLElement | null;
if (hudContainer) {
    new HUD(hudContainer);
} else {
    console.error('[IncreMagic] HUD-Container #hud-container nicht gefunden.');
}

// 3. GolemView im Container
const golemContainer = document.getElementById('golem-container') as HTMLElement | null;
if (golemContainer) {
    new GolemView(golemContainer);
} else {
    console.error('[IncreMagic] GolemView-Container #golem-container nicht gefunden.');
}

// 4. OrderQueueView im Container
const orderQueueContainer = document.getElementById('order-queue-container') as HTMLElement | null;
if (orderQueueContainer) {
    new OrderQueueView(orderQueueContainer);
} else {
    console.error('[IncreMagic] OrderQueueView-Container #order-queue-container nicht gefunden.');
}

// 5. SavePanel im Container
const savePanelContainer = document.getElementById('save-panel-container') as HTMLElement | null;
if (savePanelContainer) {
    new SavePanel(savePanelContainer);
} else {
    console.error('[IncreMagic] SavePanel-Container #save-panel-container nicht gefunden.');
}

// 6. ScribeListPanel im Container
const scribeListContainer = document.getElementById('scribe-list-container') as HTMLElement | null;
if (scribeListContainer) {
    new ScribeListPanel(scribeListContainer);
} else {
    console.error('[IncreMagic] ScribeListPanel-Container #scribe-list-container nicht gefunden.');
}

// 7. Werkstatt (Essenzbrett + Destillation + Runenschmiede), Forschung, Golems, Ringwelt und Tab-Leiste
const workshopView = document.getElementById('workshop-view') as HTMLElement | null;
const researchView = document.getElementById('research-view') as HTMLElement | null;
const golemView = document.getElementById('golems-view') as HTMLElement | null;
const ringView = document.getElementById('ring-view') as HTMLElement | null;
const tabBarContainer = document.getElementById('tab-bar') as HTMLElement | null;
if (workshopView && worldView && researchView && golemView && ringView && tabBarContainer) {
    new BoardView(workshopView);
    // ANNAHME(I-04): Runenschmiede im Werkstatt-Tab unter Vorrat/Lager, kein eigener Tab.
    const runeContainer = document.createElement('div');
    runeContainer.className = 'phase2-section';
    workshopView.appendChild(runeContainer);
    new RuneForgeView(runeContainer);
    new ResearchView(researchView);
    new GolemWorkshopView(golemView);
    new RingWorldView(ringView);
    const tabBar = new TabBar(tabBarContainer, [
        { id: 'workshop', labelKey: 'ui.tab.workshop', views: [workshopView] },
        { id: 'research', labelKey: 'ui.tab.research', views: [researchView] },
        { id: 'golems', labelKey: 'ui.tab.golems', views: [golemView] },
        { id: 'ring', labelKey: 'ui.tab.ring', views: [ringView] },
        { id: 'world', labelKey: 'ui.tab.world', views: [worldView] },
    ], 'workshop');
    // ANNAHME(I-03): Golem-Tab erst nach „Golemkunst“, Ringwelt-Tab erst nach „Pforte“ sichtbar.
    // Bestätigt (Dennis, 2026-12-20, I-05): alter Welt-Tab (Golem-UI mit HarvestArea) ausgeblendet.
    // Code und Tab bleiben definiert; zum Wiederherstellen diese Zeile entfernen.
    tabBar.setVisible('world', false);
    const updateTabs = (): void => {
        tabBar.setVisible('golems', workshopResearch.hasFlag('golems'));
        tabBar.setVisible('ring', workshopResearch.hasFlag('gate'));
    };
    updateTabs();
    workshopResearch.onChange(updateTabs);
} else {
    console.error('[IncreMagic] Werkstatt-/Tab-Container nicht gefunden.');
}

// --- Versionsnummer (immer sichtbar) ---
mountVersionBadge(document.body);

// --- Debug-UI (klein, Ecke) ---
const debugEl = document.getElementById('debug');

function updateDebugUI(): void {
    if (!debugEl) return;
    debugEl.innerHTML = `
        <span class="label">Tick: </span><span class="value">${gameState.tick}</span>
        <span class="label"> | Dim: </span><span class="value">${gameState.dimension}</span><br>
        <span class="label">MF: </span><span class="value">${worldMana.getWorldManaFactor().toFixed(2)}</span>
        <span class="label"> | Taint: </span><span class="value">${gameState.taint.toFixed(3)}</span>
    `;
}

ticker.register((_delta) => {
    updateDebugUI();
});

// --- Start ---
updateDebugUI();
ticker.start();

console.log('[IncreMagic] Core gestartet. Ticker läuft. UI aktiv.');
