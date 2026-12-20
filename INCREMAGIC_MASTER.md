# INCREMAGIC — Master Design Document
> Verbindliche Übersicht. Details → `/specs/`. Jeder Agent liest dies zuerst.
> **Deployment:** Statische Web-App → GitHub Pages. Kein Server. Alles läuft im Browser.

---

## 1. Vision

Römerzeit-Magier, in eine Taschendimension verbannt. Du erschaffst Golems, schickst sie mit schriftlichen Aufträgen los — sie plündern die Welt für dich. Das Spiel ist ein **Optimierspiel**: Produktionsraten basieren auf Wurzeln von Primzahlen, es gibt keine perfekte Lösung. Die Welt hat endlich Magie. Wenn sie erschöpft ist, wechselst du die Dimension — und hinterlässt die Ruinen deiner Gier.

**Metanarrative:** Der Spieler *ist* das Monster. Man merkt es erst, wenn man in einer neuen Welt auf eigene Golems aus alten Runs trifft.

---

## 2. Kern-Mechaniken

**Phase 1 — Werkstatt** (Start): Essenzbrett (Don't Play Me-Regeln) → Essenzen → Destillation (Merge, je 3 gleiche → Stufe +1) → Destillate → Runen (Material, A Dreiklang / B Rezept-Verhältnis umschaltbar) → Werkstatt-Forschung. Board-Taint steigt bei Verschwendung, je Stufe + gesamt, sichtbar erst über Taint-Erkenntnis. → `specs/BOARD_SPEC.md`, `specs/RUNE_SPEC.md`, `specs/RESEARCH2_SPEC.md`

**Phase 2 — Golems & Ringwelt:** Forschung „Golemkunst“ → Golems aus Runen, spielen zuerst das Essenzbrett; „Pforte“ → Golems sammeln in der Ringwelt (konzentrische Ringe, logistischer Nachwuchs, Laufwege). → `specs/GOLEM2_SPEC.md`, `specs/RING_SPEC.md`, Schnittstellen `specs/PHASE2_CONTRACTS.md`. Unbestätigte Annahmen: `ANNAHMEN.md`.

**Golems** ernten Ressourcen oder produzieren (verbrauchen Ressourcen).
**Erntegebiete:** Jeder Golem-Pool hat einen eigenen `harvest_radius` der automatisch wächst wenn die lokale Ressourcendichte unter einen Schwellwert fällt. Bei kritischem WorldMana schrumpft der Radius. Die Verwüstung breitet sich zwangsläufig aus. Details → `AREA_SPEC.md`
**Logistisches Wachstum:** Alle Ressourcen und WorldMana haben einen Deckel — Wachstum ist am stärksten bei halber Kapazität. Details → `AREA_SPEC.md`
**Scribe-Gebäude** produziert alle Golem-Arten automatisch aus `fired-golem` + `paper`. Spieler steuert Anteile mit absoluten Zahlen.
**WorldMana** wird von allen Entitäten verbraucht — anfangs Sigmoid-Kurve (Einbruch kommt überraschend), durch Forschung zunehmend linear.
**Taint** entsteht bei WorldMana-Erschöpfung, korrumpiert Golems. Später als Ressource erntbar.
**Prestige** — Dimension erschöpft → Neustart, Forschung + Artefakte bleiben.
**Flüchtigkeit** — bestimmte Ressourcen (breath-of-life, water) verflüchtigen sich ohne Lager. Details → `RESOURCE_SPEC.md`
**Temperatur** — Gebäude haben eigene Temperaturen, abhängig von Brennmaterial und Bauart. Details → `TEMPERATURE_SPEC.md`

---

## 3. Magie-Ebenen

| # | Ebene | Freischaltung | Details |
|---|-------|---------------|---------|
| 0 | **Runen** | Von Anfang an | Bindegewebe, Forschung → `RESEARCH_SPEC.md` |
| 1 | **Golems** | Start | Kern-Mechanik → `GOLEM_SPEC.md` |
| 2 | **Nekromantie** | Taint-Schwelle | Seelen, erste dunkle Mechanik, TBD |
| 3 | **Rituale** | Nekromantie | Komplexe Magie, Brücke, TBD |
| 4 | **Chimären** | Ritual-Unfall | RPG-System, TBD |
| 5 | **Dschinn** | Neue Dimensionen | TBD |
| 6 | **Götter** | Endspiel | TBD |

---

## 4. Ressourcen-Übersicht

| Ressource | Herkunft | Details |
|-----------|----------|---------|
| earth, water, wood, reed | Ernte-Golem | Frühspiel → `RESOURCE_SPEC.md` |
| clay, paper, fired-golem | Produktion | Zwischenprodukte → `RESOURCE_SPEC.md` |
| membrane | Papier + Spieler-Magie | Crafting → `BREATH_SPEC.md` |
| breath-of-life | Spieler / Membran / Pulmo Vitarum | Flüchtig → `BREATH_SPEC.md` |
| idle-golem | Scribe ohne Auftrag | → `BUILDING_SPEC.md` |
| ink | Spätspiel | Scribe-Verbrauch → `RESOURCE_SPEC.md` |
| mana, stone | Ernte | Mittelspiel → `RESOURCE_SPEC.md` |
| knowledge, souls, taint | Forschung/Taint | Spätspiel, TBD |

---

## 5. Modul-Struktur

```
incremagic/
├── src/
│   ├── board/          → BOARD_SPEC.md (Phase 1, Balance in BoardBalance.ts)
│   ├── i18n/           → I18N_SPEC.md
│   ├── core/           → CORE_SPEC.md
│   ├── resources/      → RESOURCE_SPEC.md, BREATH_SPEC.md
│   ├── golems/         → GOLEM_SPEC.md
│   ├── buildings/      → BUILDING_SPEC.md, TEMPERATURE_SPEC.md
│   ├── world/          → WORLD_SPEC.md, AREA_SPEC.md
│   ├── research/       → RESEARCH_SPEC.md
│   ├── ui/             → UI_SPEC.md
│   └── lore/           → LORE_SPEC.md
├── specs/
├── CLAUDE.md
├── SPEC_LIST.md
├── MILESTONES.md
└── STATUS.md
```

### Modul-Abhängigkeiten (Blackbox)

```mermaid
graph TD
    Ticker --> GameState
    Ticker --> ResourceManager
    Ticker --> GolemManager
    Ticker --> WorldMana
    Ticker --> ScribeBuilding
    Ticker --> HarvestArea

    HarvestArea --> ResourceManager
    HarvestArea --> GolemManager
    HarvestArea --> WorldMana

    BreathSystem --> HarvestArea
    BreathSystem --> ResourceManager
    BreathSystem --> GolemManager

    HeatedBuilding --> ResourceManager
    HeatedBuilding --> WorldMana

    GolemManager --> ResourceManager
    GolemManager --> WorldMana
    ScribeBuilding --> ResourceManager
    ScribeBuilding --> GolemManager
    ScribeBuilding --> WorldMana
    ScribeBuilding --> ResearchTree

    WorldMana --> EventBus
    EventBus --> UI
    EventBus --> Journal

    ResearchTree --> RuneSystem
    DimensionManager --> GameState
    DimensionManager --> SaveManager
    ResourceManager --> WorldMap
    WorldMap --> UI
```

---

## 6. Ästhetik

Erdtöne (Ocker, Lehm, Dunkelbraun) + Runen-Glühen (Türkis/Amber). Keine harten Warnungen — alles subtil. Details → `UI_SPEC.md`

---

## 7. Offene Fragen

- [ ] Gebäude als Golem-Teile (v0.2)
- [ ] Taint-Runs: eigene Spielregeln
- [ ] Balance: WorldMana-Schwellenwerte, Sigmoid-Parameter
- [ ] Ink: genaue Produktionskette
- [ ] Runen aus Destillaten: A Dreiklang oder B Rezept-Verhältnis
- [ ] Wofür der gemeinsame Board-Taint-Zähler genutzt wird
- [ ] AREA_SPEC: Balance EXPANSION_RATE vs. growth_rate (Playtesting)
- [ ] TEMPERATURE_SPEC: Nachheizen als Aktivmechanik oder passiv?
- [ ] BREATH_SPEC: Name für Membran-Golem (Lateinisch?)
- [ ] RESOURCE_SPEC: reed — eigener Golem-Typ oder Teil des water-gatherer-Gebiets?

---

*Version: 0.3.0 | Zuletzt aktualisiert: 2026-03-31*
