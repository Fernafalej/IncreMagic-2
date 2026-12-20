# PHASE2_CONTRACTS — Schnittstellen Runen · Forschung · Golems · Ringwelt
> Lies zuerst `INCREMAGIC_MASTER.md` und `specs/BOARD_SPEC.md` (§0 Leitprinzip gilt für alle Module).
> Konzept: Claude-Doc „IncreMagic 2 – Designvorschlag“ (Runen = Material, Forschung, Golemkunst, Ringwelt).

## 0. Regeln für alle Module (Vorgaben Dennis)
1. **Zahlen** nur in der eigenen Balance-Datei (`rune.*`, `research.*`, `golem.*`, `ring.*`), eingemischt in `BoardBalance.ts`.
   Lesen nur über `param(key)`; Forschung wirkt über `setModifier('research.<id>', key, mod)`.
2. **Formeln** nur in der eigenen Formel-Datei (`RuneFormulas.ts`, `ResearchFormulas.ts`, `GolemFormulas.ts`, `RingFormulas.ts`), benannte reine Funktionen mit Übersicht im Dateikopf.
3. **Texte** nur über `t('prefix.…')`, Schlüssel in `src/i18n/modules/<modul>.de.json` + `.en.json` (beide Sprachen gleiche Schlüssel).
4. **UI** getrennt von Logik: Logik-Module importieren nie aus `src/ui/`. Jede View ist eine Klasse `new XView(container: HTMLElement)`,
   liest nur die öffentliche `index.ts` ihres Moduls, abonniert `onChange`. CSS in `src/ui/styles/<view>.css` (per `import` in der View).
5. **Taint** wird immer gezählt und wirkt immer; was der Spieler sieht, richtet sich nach `formulas.taintInsight()` (0–3, BOARD_SPEC §5.1).
   Bei Insight 0 erscheint das Wort „Taint“ nirgends (auch nicht in Forschungstexten/Kostenhinweisen).
6. **Annahmen markieren:** Alles, was Dennis nicht bestätigt hat → `// ANNAHME(X-NN): …` im Code + Zeile in `specs/assumptions/<modul>.md`.
7. Zustand: jedes Modul hat `serialize()/deserialize(data)/reset()` und `onChange(cb)`. Zufall über `boardRandom()`.
8. Prüfskript `scripts/<modul>-check.ts` (Stil wie `scripts/board-check.ts`), Aufruf `npx tsx scripts/<modul>-check.ts`.

## 1. Runen — `src/runes/` (rune-dev)
Typen: `src/runes/RuneTypes.ts`. Export über `src/runes/index.ts`:
```ts
runeStore.get(kind, tier) / add(kind, tier, n) / all(): RuneEntry[]
runeStore.canAfford(cost: RuneCost): boolean
runeStore.pay(cost: RuneCost): boolean          // alles oder nichts; nimmt zuerst die niedrigste passende Stufe
runeForge.strategy(): RuneForgeStrategy         // folgt param('rune.strategy') live
runeForge.preview(input: ForgeInput): ForgePreview
runeForge.forge(input: ForgeInput): ForgeResult // nimmt Destillate aus essenceStore.distillates, Taint → taint.add('rune', …)
runeForge.kinds(): RuneKindDef[]
runeState.serialize(): RuneSave / deserialize / reset / onChange   // onChange feuert auch bei Varianten-Wechsel
runeStore.total(kind?); runeForge.hasInput(input)
```
Details: `specs/RUNE_SPEC.md`.
View: `src/ui/RuneForgeView.ts` (Waagschale/Dreiklang je nach Strategie, Runenlager).

## 2. Werkstatt-Forschung — `src/research/workshop/` (research-dev)
Typen: `ResearchTypes.ts`. Daten: `ResearchDefs.ts`. Export `src/research/workshop/index.ts`:
```ts
workshopResearch.all(): ResearchDef[]; isVisible(id); isDone(id); canBuy(id); buy(id): boolean
workshopResearch.hasFlag(flag: ResearchFlag): boolean      // 'golems', 'gate'
workshopResearch.serialize/deserialize/reset/onChange      // deserialize setzt alle Modifikatoren neu
workshopResearch.tick(dt)                                  // Reinigung
workshopResearch.cost(id); missingRequirements(id); choiceOptions(id); choice(id); setChoice(id, v|null)
```
Details: `specs/RESEARCH2_SPEC.md`. IDs: calmMix, sieve, longChains, biggerFlask, targetedRefill, insight1–3, purification, golemcraft, gate, selectiveHarvest.
Essenzbrett zusätzlich: `tick(dt)`, `canConfirm()`, `confirmChain()`, `isFreeReshuffleReady()`; Taint: `reduce(stage, amount)`.
Erste Forschungen: Ruhiges Mischen, Sieb, Lange Ketten, Größerer Kolben, Gezieltes Nachfüllen, Reinigung, Golemkunst, Pforte,
Taint-Erkenntnis I–III (setzen `taint.insight`). Eingriffe in `EssenceBoard.ts`/`DistillBoard.ts`, die Forschungs-Effekte brauchen,
gehören research-dev. View: `src/ui/ResearchView.ts`.

## 3. Golems — `src/golems/workshop/` (golem-dev)
Typen: `GolemTypes.ts`. Export `src/golems/workshop/index.ts`:
```ts
golemWorkshop.kinds(): GolemKindDef[]            // aus runeForge.kinds() abgeleitet (A: eine Art)
golemWorkshop.canCraft(kind) / craft(kind): boolean   // braucht workshopResearch.hasFlag('golems'), zahlt runeStore.pay
golemWorkshop.count(task?, kind?, resourceId?) / assign(kind, from: GolemSlot, to: GolemSlot, n = 1): boolean
//   GolemSlot = 'idle' | 'essence' | `world:${resourceId}`; Ziel 'world:*' braucht hasFlag('gate')
golemWorkshop.setFlagSource(fn?) / setMaterialStore(store?)
golemWorkshop.tick(dt)                           // Werkstatt-Golems: essenceBoard.findFirstValidChain() + playChain(), nie neu mischen
golemWorkshop.workforceFor(resourceId): Workforce | null  // für ringWorld.setWorkforce
golemWorkshop.serialize/deserialize/reset/onChange
```
Essenzbrett-Hilfen (schon vorhanden): `essenceBoard.findFirstValidChain(): Pos[] | null`, `essenceBoard.playChain(cells): ChainResult | null`.
View: `src/ui/GolemWorkshopView.ts`. Details: `specs/GOLEM2_SPEC.md`.

## 4. Ringwelt — `src/world/ring/` (world-dev)
Typen: `RingTypes.ts` (`RingWorldApi`). Export `src/world/ring/index.ts`: `ringWorld: RingWorldApi`.
Formeln aus dem Konzept: A(r)=π(2r+1); Cap=K(r)·A(r); dS/dt = g·M·(S+ε·Cap)·(1−S/Cap); T(r)=2(r+0,5)/v+t_ernte;
Ernte von innen nach außen mit Schonungsgrenze θ. Abhängigkeiten zwischen Ressourcen über M (z. B. Holz ← Wasser).
Altes `HarvestArea` bleibt vorerst unangetastet. View: `src/ui/RingWorldView.ts` (Ringe, Füllstand S/Cap, Arbeitsring-Marker).

## 5. Integration (Orchestrator) — umgesetzt
- `src/core/Phase2Wiring.ts`: `wirePhase2()` (Wachstumsfaktor = WorldMana, Ernte → Welt-Ressourcen, Material-Lager für Golems), `tickPhase2(dt)` (Essenzbrett, Forschung, Golems, Ringwelt), `offlinePhase2(s)`.
- `main.ts`: Tabs Werkstatt (inkl. Runenschmiede) | Forschung | Golems (ab Flag 'golems') | Ringwelt (ab Flag 'gate') | Welt; `TabBar.setVisible(id, bool)`.
- `SaveManager.ts`: Felder `runes`, `research2`, `ringWorld`, `golems2` (in dieser Lade-Reihenfolge).
- Offene Annahmen: `ANNAHMEN.md`.
