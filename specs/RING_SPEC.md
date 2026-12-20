# RING_SPEC — Ringwelt (Phase 2, world-dev)
> Vertrag: `specs/PHASE2_CONTRACTS.md` §4, Typen `src/world/ring/RingTypes.ts`. Annahmen: `specs/assumptions/world.md`.
> Altes `HarvestArea` bleibt unangetastet, bis die Integration umstellt.

## Modell
- Welt = Ringe r = 0..R−1 (`ring.count`), je 1 breit. Fläche A(r) = π(2r+1). Kapazität Cap_k(r) = K_k(r)·A(r); Start S = Cap.
- Dichteprofil K_k(r) je Ressource (`RingResources.ts`): `flat`, `linear` (+ slope·r), `river` (+ Zusatz in Ring `ring.river.from..to`).
- Nachwuchs: dS/dt = g_k·M_k(r)·(S + ε·Cap)·(1 − S/Cap), exakt integriert (`logisticStep`).
  g_k = G·(1/√p_k)^primeGrowth·growthMult_k. M_k(r) = growthFactor()·Π(1 − w + w·Füllung_quelle(r)).
- Ernte je Teilschritt h: Pool N·h Golem-Sekunden, von innen nach außen, T(r) = 2(r+0,5)/v + t_ernte,
  ernte = min(S − θ·Cap, rest/T·c). Ergebnis ≈ N^(2/3) (abnehmender Grenzertrag).
- Große dt → Teilschritte ≤ `ring.maxStep`, höchstens `ring.maxSteps` (Offline).

## Dateien
| Datei | Inhalt |
|---|---|
| `RingBalance.ts` | alle Zahlen `ring.*` (eingemischt in BoardBalance → `param`/`setModifier`) |
| `RingFormulas.ts` | alle Formeln (Übersicht im Kopf) |
| `RingResources.ts` | Ressourcenliste, Profiltyp, Abhängigkeiten |
| `RingWorld.ts` | Zustand + Simulation (`ringWorld`) |
| `index.ts` | öffentliche Schnittstelle |
| `src/ui/RingWorldView.ts` | Ansicht (`new RingWorldView(container)`), CSS `src/ui/styles/ring-world.css` |
| `scripts/ring-check.ts` | Prüfskript (`npx tsx scripts/ring-check.ts`) |

## API (`import { ringWorld, ringFormulas } from 'src/world/ring/index.js'`)
```ts
ringWorld.resourceIds(): string[]
ringWorld.rings(id): RingState[]                    // { r, cap, stock }
ringWorld.setWorkforce(id, wf: Workforce | null)    // absolute c, v, θ (W-17); ringFormulas.defaultWorkforce(n)
ringWorld.workforce(id): Workforce | null
ringWorld.setGrowthFactor(fn?: () => number)        // z. B. () => worldMana.getWorldManaFactor()
ringWorld.tick(dt): HarvestReport[]                 // { resourceId, amount, outermostRing } — nur Meldung (W-08)
ringWorld.onHarvest(cb) / onChange(cb): () => void
ringWorld.stats(id): RingStats                      // ratePerSecond (geglättet), lastRate, outermostRing, totalStock, totalCap, harvestedTotal
ringWorld.serialize(): RingWorldSave / deserialize(data) / reset()   // Workforce wird nicht gespeichert (W-14)
```

## Forschungshebel (Beispiele)
`ring.thetaAdd` (Selektive Ernte), `ring.speedMult`, `ring.carryMult`, `ring.res.<id>.growthMult`, `ring.res.<id>.density`, `ring.count`.

## Integration (Orchestrator)
Ticker → `ringWorld.tick(dt)`; `onHarvest` → Ziel-Lager; `setGrowthFactor(worldManaFactor)`; golemWorkshop → `setWorkforce`;
SaveManager-Feld `ringWorld`; View in einen Tab-Container.
