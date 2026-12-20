# RUNE_SPEC — Runenschmiede (Phase 2)
> Owner: `rune-dev`. Lies zuerst `INCREMAGIC_MASTER.md`, `specs/BOARD_SPEC.md` (§0, §5), `specs/PHASE2_CONTRACTS.md` (§0, §1).
> Offene Annahmen: `specs/assumptions/runes.md` (R-01 … R-17, nicht bestätigt).

## 1. Regeln
- Runen sind ein allgemeines Material (zuerst Forschung, später Golems). Eingang: Destillate aus `essenceStore.distillates`
  (nur Erde/Wasser/Feuer). Wert eines Destillats = `tierValue(n)` = 3^(n−1) Essenzen.
- Zwei austauschbare Varianten, live umschaltbar über `param('rune.strategy')` (0 = A, 1 = B; Standard B, R-01):
  - **A Dreiklang** (`TriadStrategy.ts`): je 1 Destillat Erde, Wasser, Feuer (je eine Stufe) → 1 Rune `plain` auf der
    niedrigsten Stufe. Stufen-Differenz (in Essenz-Wert) → Taint `rune`. Kosten: jede Art passt.
  - **B Rezept-Verhältnis** (`RatioStrategy.ts`): beliebige Destillate in der Waagschale. Art = höchste Güte gegen die
    Wunschverhältnisse (Körper 2:1:0, Antrieb 0:1:2, Bindung 1:1:1, Wachstum 1:2:0). Stufe aus dem passenden Wert.
    Unausgewogenheit und Überschuss → Taint `rune`. Kosten: Art muss passen (ohne Art = beliebig).
- Schmieden ist alles oder nichts: erst Vorschau + Bestandsprüfung, dann Destillate entnehmen, Rune(n) ins Lager, Taint.
- Taint wird immer gezählt; Anzeige nur gemäß `formulas.taintInsight()` (0 nichts, 1 vager Text, ≥ 2 Zahl).

## 2. Formeln (`src/runes/RuneFormulas.ts`, Zahlen in `RuneBalance.ts`)
| Formel | Definition (Start) |
|---|---|
| `strategyIndex()` | round(rune.strategy) ∈ {0,1} |
| `outputCount()` | rune.output.count (1) |
| `triadTier(tiers)` | min(tiers) |
| `triadTaint(tiers)` | perEssence · Σ(value(t_i) − value(min)) · rune.triad.taintPerWastedValue (0.1) |
| `triadQuality(tiers)` | 1 − verschwendet / gesamt |
| `ratioQuality(mix, ratio)` | Σ_e min(mix_e/Σmix, ratio_e/Σratio)  (Mischung in Essenz-Wert) |
| `runeValue(n)` | rune.ratio.distillatesPerRune (3) · value(n) |
| `ratioTier(matched)` | größtes n mit runeValue(n) ≤ matched = gesamt · Güte; 0 → „zu wenig“ |
| `ratioTaint(off, excess)` | off · taintPerOffValue (0.1) + excess · taintPerExcessValue (0.1) |
Güte < `rune.ratio.minQuality` (0.5) → keine Rune. Verhältnisse: `rune.kind.<art>.<essenz>` (per `setModifier` änderbar).

## 3. API (`src/runes/index.ts`)
```ts
runeStore.get(kind, tier): number; add(kind, tier, n): void; all(): RuneEntry[]; total(kind?): number
runeStore.canAfford(cost: RuneCost): boolean; pay(cost: RuneCost): boolean   // alles oder nichts, niedrigste Stufe zuerst
runeForge.strategy(): RuneForgeStrategy; kinds(): RuneKindDef[]
runeForge.preview(input: ForgeInput): ForgePreview   // inkl. Bestandsprüfung (reasonKey 'rune.reason.missing')
runeForge.forge(input: ForgeInput): ForgeResult; hasInput(input): boolean
runeState.serialize(): RuneSave; deserialize(data); reset(); onChange(cb): () => void   // auch bei Varianten-Wechsel
runeFormulas.*, triadStrategy, ratioStrategy, BASE_ESSENCES, TRIAD_KIND_ID, RATIO_KIND_IDS, isBaseEssence, RUNE_BALANCE
```
Gründe (`reasonKey`): `rune.reason.empty | invalid | badEssence | triadShape | tooFar | tooLittle | missing`.
SaveManager-Feld `runes` = `runeState.serialize()` (`{ store: RuneEntry[] }`).

## 4. UI
`new RuneForgeView(container)` (`src/ui/RuneForgeView.ts`, CSS `src/ui/styles/rune-forge.css`, Icons `src/ui/RuneIcons.ts`):
Destillate | Waagschale bzw. Dreiklang-Slots + Vorschau (Art, Stufe, Güte) + Schmieden/Leeren + bekannte Verhältnisse (B) | Runenlager.
Texte `rune.*` in `src/i18n/modules/runes.{de,en}.json`. Nutzt Essenz-Namen `board.essenceName.*`.

## 5. Prüfung
`npx tsx scripts/rune-check.ts` — beide Varianten, Kosten alles-oder-nichts, Taint, Umschalten, Speichern.

*Version 0.1.0 | 2026-12-20*
