# GOLEM2_SPEC — Werkstatt-Golems (Phase 2, golem-dev)
> Vertrag: `specs/PHASE2_CONTRACTS.md` §3, Typen `src/golems/workshop/GolemTypes.ts`. Annahmen: `specs/assumptions/golems.md` (G-01 … G-13, nicht bestätigt).
> Altbestand `src/golems/GolemManager.ts`/`GolemFactory.ts` bleibt unangetastet.

## Regeln
- Bauen erst mit Flag `golems` („Golemkunst“). Kosten in Runen (`runeStore.pay`, alles oder nichts) + ggf. Material (G-08, Standard 0).
- Arten folgen live der Runen-Variante: A → nur Lehmgolem (3 beliebige Runen); B → Lehmgolem, Läufer, Träger, Hüter, Gärtner (Rezepte aus 3 Runen, G-03).
  Golems einer nicht mehr baubaren Art bleiben (G-11).
- Plätze: `idle` (ruhen), `essence` (Werkstatt), `world:<res>` (Ringwelt, Hinschicken nur mit Flag `gate`). Neu → Werkstatt (G-07).
- Werkstatt: je Golem 1 Kette alle `golem.essence.interval` s (10) über `essenceBoard.findFirstValidChain()` + `playChain()`;
  nie neu mischen (kein Taint). Ohne gültige Kette passiert nichts (G-06); große dt begrenzt (G-05).
- Welt: `workforceFor(res)` = absolute Workforce aus `ring.base*` × Art-Werten (G-09); Gärtner → Modifikator auf `ring.res.<res>.growthMult` (G-10).

## Dateien
| Datei | Inhalt |
|---|---|
| `GolemBalance.ts` | alle Zahlen `golem.*` (Rezepte, Werte je Art, Werkstatt-Takt, Material) |
| `GolemFormulas.ts` | alle Formeln (Übersicht im Kopf) |
| `GolemKinds.ts` | Arten-Liste, baubare Arten je Runen-Variante |
| `GolemWorkshop.ts` | Zustand + Logik (`golemWorkshop`) |
| `index.ts` | öffentliche Schnittstelle |
| `src/ui/GolemWorkshopView.ts` | `new GolemWorkshopView(container)`, CSS `src/ui/styles/golem-workshop.css` |
| `scripts/golem-check.ts` | `npx tsx scripts/golem-check.ts` |

## API (`src/golems/workshop/index.ts`)
```ts
golemWorkshop.kinds(): GolemKindDef[]                    // baubar unter aktiver Variante
golemWorkshop.kindDef(kind) / ownedKinds(): string[] / materialCost(kind)
golemWorkshop.canCraft(kind) / craft(kind): boolean       // Flag 'golems', alles oder nichts
golemWorkshop.count(task?, kind?, resourceId?): number    // task 'idle'|'essence'|'world'
golemWorkshop.countAt(kind, slot: GolemSlot): number
golemWorkshop.assign(kind, from: GolemSlot, to: GolemSlot, n = 1): boolean   // GolemSlot = 'idle'|'essence'|`world:${res}`
worldSlot(res): WorldSlot; parseSlot(slot)
golemWorkshop.tick(dt): number                            // gespielte Ketten
golemWorkshop.playedChains(); essenceProgress()
golemWorkshop.workforceFor(res): Workforce | null; syncWorkforce(): void
golemWorkshop.setFlagSource(fn?); setMaterialStore(store?); hasFlag(flag)
golemWorkshop.serialize(): GolemSave / deserialize(data) / reset() / onChange(cb)
```

## Integration
Ticker → `golemWorkshop.tick(dt)`; SaveManager-Feld `golems2` = `serialize()`; `deserialize()` ruft `syncWorkforce()` selbst
(Reihenfolge egal, Ringwelt speichert keine Workforce). Optional `setMaterialStore(...)`, sobald es ein Welt-Lager gibt.

*Version 0.1.0 | 2026-12-20*
