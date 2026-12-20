/**
 * Phase2Wiring — verbindet Runen, Werkstatt-Forschung, Golems und Ringwelt mit dem Rest des Spiels.
 * Einzige Stelle, an der die Module „aneinander gesteckt“ werden (Orchestrator-Integration).
 *
 *  - tickPhase2(dt): alle tick-basierten Teile der neuen Module (Ticker und Offline-Zeit).
 *  - wirePhase2(): einmalig beim Start — Wachstumsfaktor und Ernte-Ziel der Ringwelt, Material für Golems.
 */
import { essenceBoard } from '../board/index.js';
import { workshopResearch } from '../research/workshop/index.js';
import { golemWorkshop } from '../golems/workshop/index.js';
import { ringWorld } from '../world/ring/index.js';
import { worldMana } from '../resources/WorldMana.js';
import { resourceManager } from '../resources/ResourceManager.js';

let wired = false;

export function wirePhase2(): void {
    if (wired) return;
    wired = true;
    // ANNAHME(I-06): Ringwelt wächst langsamer, wenn die Weltmagie erschöpft ist (Konzept: M *= worldManaFactor).
    ringWorld.setGrowthFactor(() => worldMana.getWorldManaFactor());
    // ANNAHME(I-01): Ernte aus der Ringwelt landet im bestehenden Welt-Ressourcenlager (gameState.resources),
    // nicht im Essenz-Vorrat der Werkstatt. Dasselbe Lager liefert Material für neue Golems (Standard-Kosten 0).
    ringWorld.onHarvest(rep => {
        if (rep.amount > 0) resourceManager.addAmount(rep.resourceId, rep.amount);
    });
    golemWorkshop.setMaterialStore({
        get: id => resourceManager.getAmount(id),
        add: (id, n) => resourceManager.addAmount(id, n),
    });
}

/** Ein Schritt aller neuen Module; dt in Sekunden. */
export function tickPhase2(dt: number): void {
    essenceBoard.tick(dt);        // Abklingzeit „Ruhiges Mischen“
    workshopResearch.tick(dt);    // „Reinigung“
    golemWorkshop.tick(dt);       // Werkstatt-Golems spielen Ketten
    ringWorld.tick(dt);           // Nachwuchs + Ernte
}

/**
 * Offline-Zeit für die neuen Module.
 * ANNAHME(I-02): Offline läuft alles wie online weiter (Ringwelt exakt, Werkstatt-Golems mit ihrer
 * eigenen Obergrenze pro Tick, G-05), gedeckelt durch die bestehende Offline-Grenze (48 h).
 */
export function offlinePhase2(seconds: number): void {
    if (seconds > 0) tickPhase2(seconds);
}
