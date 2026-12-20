# BOARD_SPEC — Essenzbrett, Destillation, Taint (Phase 1)
> Detail-Dokument für `board-dev` + `ui-dev`. Lies zuerst `INCREMAGIC_MASTER.md`.
> Konzept: Claude-Doc „IncreMagic 2 – Designvorschlag: Merge-Einstieg und Golem-Sammelsystem“.

---

## 0. Leitprinzip: Alles nachträglich änderbar

Jede Zahl und jede Formel steht an **genau einer Stelle**:

- `src/board/BoardBalance.ts` — alle Parameter (Zahlen) als ein Objekt `BALANCE`.
- `src/board/BoardFormulas.ts` — alle Formeln als benannte, reine Funktionen. Formeln lesen Parameter
  **nur** über `param(key)`, nie direkt aus `BALANCE`.
- `src/board/Modifiers.ts` — Upgrade-Schicht. Forschung/Upgrades ändern Parameter, ohne Code anzufassen:
  ```ts
  setModifier(sourceId: string, key: ParamKey, mod: { add?: number; mult?: number; set?: number }): void
  removeModifier(sourceId: string, key?: ParamKey): void
  param(key: ParamKey): number   // = (set ?? BALANCE[key]) * Π mult + Σ add
  ```
  `ParamKey` = flache Schlüssel wie `'essence.size'`, `'essence.weight.fire'`, `'taint.essence.resetBase'`.

Kein anderes Board-Modul enthält Magic Numbers. Die vollständige, kommentierte Parameterliste steht in `BoardBalance.ts`,
die Formel-Übersicht im Kopf von `BoardFormulas.ts`. Modifikatoren werden nicht gespeichert: die Quelle (Forschung) setzt sie beim Laden neu.

---

## 1. Essenzen (`src/board/Essences.ts`)

| id | Farbe | Form (Icon) | Spawn-Gewicht | ab |
|----|-------|-------------|---------------|----|
| earth | Grün `#5a9e4b` | Blatt | 35 | Start |
| water | Blau `#3f7fc4` | Tropfen | 30 | Start |
| fire | Rot `#c8452f` | Flamme | 25 | Start |
| aether | Weiß `#ece6d6` | Stern (Joker) | 10 | Start |
| void | Schwarz `#141010` | Riss (unsammelbar) | durch Taint | Start |
| cyan / yellow / pink | — | — | 0 | später (nur als gesperrte Einträge definiert) |

`EssenceDef { id, color, shape, collectible: boolean, joker: boolean, unlocked: boolean }`.
Neue Farben = neuer Eintrag + Gewicht in `BALANCE`. Sammelregeln für Mischfarben kommen später.

---

## 2. Essenzbrett (`src/board/EssenceBoard.ts`) — Regeln von Don't Play Me

- Gitter `param('essence.size')` × gleich (Start 5).
- Eingabe: Antippen einzelner Felder **oder Wischen/Ziehen** über das Brett (`src/ui/ChainDragInput.ts`): gedrückt halten und über benachbarte Felder ziehen markiert sie, zurück aufs vorletzte Feld nimmt das letzte heraus, Loslassen wertet eine längere Kette (Lange Ketten).
- Spieler markiert nacheinander Felder; jedes neue Feld muss orthogonal an ein bereits markiertes grenzen.
  Erneuter Klick auf markiertes Feld → abwählen. `void` ist nicht markierbar.
- Kettenlänge `chainLength()` (3) bis `chainLengthMax()` = chainLength + `essence.chainLengthExtra` (Start 0, „Lange Ketten“ +1).
  Gültig, wenn alle nicht-Joker-Farben verschieden sind. Gültig → Ertrag, Felder neu würfeln. Ungültig → Markierung verwerfen.
  Auswertung: bei `chainLengthMax()` Feldern automatisch; ab `chainLength()` Feldern per `confirmChain()` („Kette werten“);
  eine ungültige Markierung ab `chainLength()` wird sofort gewertet. Ohne Forschung (max = k) wie bisher bei genau k Feldern.
- Ertrag einer gültigen Kette: `yieldFor(id) · chainYieldFactor(len)`, `chainYieldFactor = 1 + (len − k) · essence.longChainBonus` (0.5).
- Ertrag pro Feld: `yieldFor(essenceId)` (Formel; Start: 1 für Farben, `param('essence.aetherYield')`=1 für Äther nur in reinen Äther-Ketten; in gemischten Ketten wird Äther zur fehlenden Farbe, `chainYieldIds(chain)` (I-07 bestätigt, I-15)).
- Neu würfeln: `rollCell()` — `void` mit Wahrscheinlichkeit `blackChance(taint.essence)`, sonst gewichtet nach `essence.weight.*`.
- Kette aus nur Äther (Joker): löst bis zu `param('essence.aetherCleansVoid')` (1) benachbarte `void`-Felder auf (werden neu gewürfelt).
- **Ruhe-Bonus** (ANNAHME I-11): jede gültige Kette seit dem letzten Neu-Mischen erhöht den Ertrag der nächsten (`calmStreakFactor(n)`), `getCalmStreak()`, im Save als `calmStreak`; Neu mischen setzt zurück.
- **Neu mischen** (`reshuffle()`): ganzes Brett neu würfeln → `taint.add('essence', essenceResetTaint(ctx))`.
  `ctx = { cells, voidCells, validChainsLeft }`. Start-Formel: `resetBase` (1) + `resetPerValidChain` (0) · validChainsLeft.
  **Kostenlos** (Forschung „Ruhiges Mischen“, `essence.freeReshuffle` ≥ 1): ist die Ladung bereit, kostet Neu mischen 0 Taint
  und startet die Abklingzeit `essence.freeReshuffleCooldown` (300 s). Zeit über `essenceBoard.tick(dt)`; Restzeit wird
  gespeichert (`EssenceBoardSave.freeReshuffleTimer`, fehlt in alten Ständen → bereit).

Interface:
```ts
essenceBoard.getGrid(): (string)[][]           // essenceId pro Zelle
essenceBoard.getSelection(): {r,c}[]
essenceBoard.click(r, c): ChainResult | null  // null = nur Markierung geändert
essenceBoard.reshuffle(): number              // gibt erzeugten Taint zurück (0, wenn kostenlos)
essenceBoard.hasValidChain(): boolean
essenceBoard.canConfirm(): boolean; confirmChain(): ChainResult | null   // Lange Ketten
essenceBoard.isFreeReshuffleReady(): boolean; freeReshuffleRemaining(): number; tick(dt: number): void
essenceBoard.findFirstValidChain(): Pos[] | null   // Länge chainLength(); playChain(cells) nimmt chainLength…chainLengthMax
```

---

## 3. Essenz-Vorrat (`src/board/EssenceStore.ts`)

Eigener Vorrat, **getrennt von `gameState.resources`** (Welt-Ressourcen `earth/water/fire` bleiben unberührt).
```ts
essenceStore.get(id) / add(id, n) / take(id, n): boolean / all(): Record<string, number>
distillates: get(id, tier) / add(id, tier, n) / all(): {id, tier, count}[]
```

---

## 4. Destillation (`src/board/DistillBoard.ts`) — Merge

**Modus** `distill.mode` (bestätigt: 0 = Tauschen ist Standard): **1 = Platzieren (optional)** — kein automatisches Nachfüllen, `getNext()` zeigt den aus dem Vorrat gezogenen Vorschau-Stein (Essenz beim Ziehen verbraucht, im Save als `next`), leeres Feld antippen legt ihn (`MoveResult.kind = 'placed'`), Merges entstehen am gelegten Feld, Kaskaden ohne Nachfüllen; Tauschen nur mit `distill.placeAllowSwap`. `hasPossibleMerge()` = freies Feld vorhanden. **0 = Tauschen (Standard)** — wie unten beschrieben.
In beiden Modi: „Ins Lager“ hinterlässt Schlacke (`distill.storeLeavesSlag`, I-09); ein Merge löst bis zu `distill.mergeCleansSlag` angrenzende Schlacke-Felder (I-10).

- Gitter `param('distill.size')` (Start 5). Zelle = `null | { essence, tier } | { slag: true }`.
- **Nachfüllen (Vorgabe Dennis):** Leere Zellen werden automatisch aus dem gesamten Essenz-Vorrat gefüllt,
  zufällig gewichtet nach Menge · Vorliebe (`refillWeight(amount) · refillPreference(id)`, Start: amount · 1;
  `distill.refillPref.<id>`, Forschung „Gezieltes Nachfüllen“ ×3 auf die gewählte Essenz). Jeder Stein verbraucht 1 Essenz.
  Nur sammelbare Essenzen, Äther nur wenn `param('distill.allowAether')`=1 (Start 0).
  Statt Stein kann Schlacke entstehen: `slagChance(taint.distill)`.
- **Zug:** Stein antippen, dann ein orthogonal benachbartes Feld (Stein oder leer) → tauschen.
- **Merge:** Zusammenhängende Gruppe gleicher Essenz + gleicher Stufe mit Größe ≥ `param('distill.mergeCount')` (3)
  → `floor(n / mergeCount)` Steine der Stufe +1, der erste auf dem zuletzt bewegten Feld (sonst erstes Gruppenfeld),
  weitere auf anderen Gruppenfeldern; Rest bleibt. Danach nachfüllen; Kaskaden bis stabil.
- **Schwerkraft** (Tausch-Modus, `distill.gravity` = 1, I-12): nach jedem Merge rutschen Steine und Schlacke je Spalte
  nach unten, Nachschub kommt von oben. `distillBoard.takeEventLog()` liefert die Abfolge
  `{kind:'merge',info} | {kind:'fall',moves:[{from,to}]}` (Nachschub: `from.r < 0`) für die Animation.
- Keine Obergrenze für Stufen. Wert einer Stufe in Essenzen: `tierValue(tier)` = `mergeCount^(tier-1)`.
- **Ins Lager:** Stein mit `canStoreTier(tier)` = `minStoreTier` (2) ≤ Stufe ≤ `maxStoreTier` (2; Forschung
  „Feines Abfüllen“ → alle Stufen, I-14) → `distillates.add`.
- **Kolben leeren** (`flush()`, I-13): jeder Stein gibt `flushRefund(tier)` = `tierValue · stoneCost · distill.flushRefund` (1)
  Essenzen in den Vorrat zurück, Schlacke verfällt. Taint: `distillFlushTaint({ wastedValue: nicht Erstattetes, slagCells })`.
  `flushPreview()` liefert dieselben Zahlen für die Anzeige.

Interface:
```ts
distillBoard.getGrid(); distillBoard.select(r, c): MoveResult; distillBoard.store(r, c): boolean;
distillBoard.flush(): number; distillBoard.flushPreview(); distillBoard.takeEventLog(); distillBoard.refill(): void; distillBoard.hasPossibleMerge(): boolean
```
`refill()` wird jeden Tick und nach jeder Aktion aufgerufen (neue Essenzen landen sofort auf freien Feldern).

---

## 5. Taint (`src/board/Taint.ts`)

Grundsatz: **Taint steigt bei Verschwendung.**
- Zähler pro Stufe: `essence`, `distill`, `rune` (rune vorbereitet, noch ohne Auslöser) + gemeinsamer `total`.
- `taint.add(stage, amount)` erhöht Stufe **und** `total` (`totalShare(stage)`, Start 1.0).
- `taint.reduce(stage, amount)` baut ab (Forschung „Reinigung“): Stufe nie unter 0, `total` sinkt um Abbau · totalShare.
  Rate `taint.purifyRate` (Start 0), angewendet über `workshopResearch.tick(dt)` auf die gewählte Stufe.
- Getrennt von `gameState.taint` (Welt-Taint/WorldMana). Verknüpfung später.
- Wirkung (Formel, gleiche Form für beide):
  `blackChance(T) = pMax · T / (T + tHalf)` mit `taint.essence.pMax`=0.30, `tHalf`=20
  `slagChance(T)` analog mit `taint.distill.pMax`=0.20, `tHalf`=30
- Event: `TAINT_RISING` bleibt Welt-Event; Board emittiert `BOARD_TAINT { stage, value }` (in `EventBus.ts`).
- Schlacke ist weder wählbar noch Tauschziel; sie verschwindet nur durch „Kolben leeren“ und verbraucht beim Entstehen die gezogene Essenz.

### 5.1 Erkenntnis-Stufen (Taint wird erforscht)

Der Spieler kennt Taint anfangs nicht. **Taint wird immer gezählt und wirkt immer** (Risse/Schlacke entstehen
auch unerkannt) — freigeschaltet wird nur die Sichtbarkeit.
- Parameter `taint.insight` (Start 0), Formel `taintInsight() = floor(taint.insight)`, begrenzt auf 0..3.
- Forschung erhöht ihn per Modifikator, z. B. `setModifier('research-taint-1', 'taint.insight', { add: 1 })`.

| Stufe | Name | Anzeige |
|---|---|---|
| 0 | unsichtbar | kein Taint-Panel, keine Kostenhinweise, kein Taint-Wort in der Werkstatt |
| 1 | Ahnung | Panel nur mit Gesamt; Buttons mit vagem Hinweis ohne Zahl |
| 2 | Zähler | Panel: Essenzbrett / Destillation / Runen / Gesamt; Buttons mit genauen Kosten |
| 3 | Wirkung | zusätzlich Riss-Chance (`blackChance`) und Schlacke-Chance (`slagChance`) in % |

---

## 6. Runen (Platzhalter)

Noch nicht gebaut — Entscheidung A (Dreiklang) / B (Rezept-Verhältnis) offen. Destillate im Lager sind das Eingangsmaterial.

---

## 7. Speichern

`boardState.serialize()/deserialize()/reset()` bündelt Store, beide Bretter und Taint. SaveManager-Feld `board`.

---

## 8. UI (`src/ui/BoardView.ts`, `src/ui/EssenceIcons.ts`)

- Tab-Leiste oben: **Werkstatt** (Standard, Phase 1) | **Welt** (bisheriges Golem-UI).
- Werkstatt: links Essenzbrett, rechts Destillation, darunter Vorrat, Lager, Taint (je Stufe + gesamt).
- Taint-Anzeige richtet sich nach `formulas.taintInsight()` (§5.1) und reagiert live auf Modifikator-Änderungen
  (über `boardState.onChange`). Stufe 0: Taint-Panel ausgeblendet, untere Zeile nur Vorrat + Lager (2 Spalten).
  Kostenhinweise an „Neu mischen“/„Kolben leeren“: 0 = keiner, 1 = vage (`board.*.…Vague`), ab 2 = genaue Kosten.
- `renderEssenceIcon(id, tier?: number, size?: number): SVGSVGElement` — Farbe + Form, Mitte frei für Stufen-Zahl
  (auf dem Essenzbrett leer, in Destillation/Lager die Stufe).
- „Kette werten“-Knopf nur sichtbar, wenn `chainLengthMax() > chainLength()`; aktiv ab `chainLength()` markierten Feldern.
- Am „Neu mischen“ bei Ruhigem Mischen: „bereit – kostenlos“ bzw. Restzeit m:ss; bereit → kein Kostenhinweis.
- Alle Texte via `t('board.*')`.

---

*Version: 0.1.2 | 2026-12-20 — Forschungs-Eingriffe (Lange Ketten, Ruhiges Mischen, Nachfüll-Vorliebe, Reinigung); Prüfskripte: `scripts/board-check.ts`, `scripts/research-check.ts`*
