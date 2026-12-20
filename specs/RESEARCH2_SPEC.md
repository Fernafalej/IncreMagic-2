# RESEARCH2_SPEC — Werkstatt-Forschung (Phase 2)
> Owner: `research-dev`. Lies zuerst `INCREMAGIC_MASTER.md`, `specs/BOARD_SPEC.md` (§0, §5.1), `specs/PHASE2_CONTRACTS.md` (§0, §2).
> Getrennt vom alten `ResearchTree` (scribe-automation). Offene Annahmen: `specs/assumptions/research.md` (F-01 … F-16, nicht bestätigt).

## 1. Regeln
- Forschung kostet Runen (`runeStore.pay`, alles oder nichts). Kosten stehen als Zahlen in `ResearchBalance.ts`:
  `research.<id>.cost.<any|body|drive|binding|growth>` + `research.<id>.minTier`. Unter Variante A zahlt jede Rune jede Art.
- Wirkung nur über `setModifier('research.<id>', key, mod)`; Stärken aus `research.<id>.*`. Modifikatoren werden nicht
  gespeichert: `deserialize` setzt alle neu, `reset` entfernt alle.
- Sichtbar ab `minInsight` (Taint-Erkenntnis, BOARD_SPEC §5.1). Bei Erkenntnis 0 kein „Taint“ in sichtbaren Texten.
  Gesperrte Forschungen (Voraussetzung fehlt) sind sichtbar, Namen unsichtbarer Voraussetzungen werden verdeckt.
- Spieler-Wahl (gespeichert): Sieb-Farbe, Nachfüll-Essenz, Reinigungs-Stufe. Ohne Wahl keine Wirkung (F-13).

## 2. Forschungen (`ResearchDefs.ts`)
| id | Bereich | Voraussetzung | minInsight | Wirkung |
|---|---|---|---|---|
| calmMix | Essenzbrett | – | 0 | `essence.freeReshuffle` +1 → Neu mischen alle `essence.freeReshuffleCooldown` s (300) einmal ohne Taint |
| sieve | Essenzbrett | calmMix | 0 | `essence.weight.<Wahl>` ×2 |
| longChains | Essenzbrett | calmMix | 0 | `essence.chainLengthExtra` +1 (Ketten 3–4, Bonus `essence.longChainBonus`) |
| biggerFlask | Destillation | – | 0 | `distill.size` +1 |
| targetedRefill | Destillation | biggerFlask | 0 | `distill.refillPref.<Wahl>` ×3 |
| insight1 „Unreinheit spüren“ | Erkenntnis | – | 0 | `taint.insight` +1 |
| insight2 | Erkenntnis | insight1 | 1 | `taint.insight` +1 |
| insight3 | Erkenntnis | insight2 | 2 | `taint.insight` +1 |
| purification | Erkenntnis | insight2 | 2 | `taint.purifyRate` +0,01/s auf gewählter Stufe (über `tick`) |
| golemcraft | Freischaltung | – | 0 | Flag `golems` |
| gate | Freischaltung | golemcraft | 0 | Flag `gate` |
| selectiveHarvest | Welt | gate | 0 | `ring.thetaAdd` +0,5 |

## 3. API (`src/research/workshop/index.ts`)
```ts
workshopResearch.all(): ResearchDef[]; get(id); isVisible(id); isDone(id); canBuy(id); buy(id): boolean
workshopResearch.hasFlag(flag: ResearchFlag): boolean          // 'golems', 'gate'
workshopResearch.cost(id): RuneCost; missingRequirements(id): string[]
workshopResearch.choiceOptions(id): string[]; choice(id): string | null; setChoice(id, value | null): boolean
workshopResearch.effectiveModifiers(def); refresh()            // refresh = Modifikatoren neu setzen
workshopResearch.tick(dt)                                      // Reinigung (Sekunden)
workshopResearch.serialize(): WorkshopResearchSave; deserialize(data); reset(); onChange(cb): () => void
researchFormulas.researchCost(id) / isVisibleAt(minInsight) / purifyAmount(dt) / descVars(id, done)
RESEARCH_IDS, choiceOptions(kind), researchSource(id), RESEARCH_BALANCE
```
Save (SaveManager-Feld `research2`): `{ done: string[], choices: Record<id, option> }`.
`onChange` feuert bei Kauf, Wahl, Laden, Reset (nicht bei Runen-/Modifikator-Änderungen — Views abonnieren diese selbst).

## 4. Integration
- Ticker: `workshopResearch.tick(dt)` und `essenceBoard.tick(dt)` (Abklingzeit Ruhiges Mischen), dt in Sekunden.
- Laden: `boardState.deserialize` und `runeState.deserialize` vor/nach `workshopResearch.deserialize` egal; Modifikatoren
  greifen sofort (Brettgrößen passen sich an).
- View: `new ResearchView(container)` (`src/ui/ResearchView.ts`, CSS `src/ui/styles/research.css`), Texte `research.*`.

## 5. Prüfung
`npx tsx scripts/research-check.ts` — Kauf alles-oder-nichts, Voraussetzungen, Modifikatoren + Speichern, Reset,
Sichtbarkeit/Erkenntnis, kein „Taint“ bei Erkenntnis 0, Reinigung, Ruhiges Mischen, Lange Ketten, Gezieltes Nachfüllen.

*Version 0.1.0 | 2026-12-20*
