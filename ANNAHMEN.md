# ANNAHMEN — von Bots geraten, von Dennis noch nicht bestätigt
> Eine Liste zum Bestätigen in einem Rutsch. Antwort z. B.: „alles ok außer R-09, G-03 (so: …)“.
> Jede Annahme steht im Code als `// ANNAHME(ID): …` (`grep -rn "ANNAHME(" src`) und ist fast immer eine Zahl
> in einer Balance-Datei (`*Balance.ts`) oder eine benannte Formel (`*Formulas.ts`) — Ändern ist meist eine Zeile.
> Quellen je Modul: `specs/assumptions/*.md` (dort pflegen; diese Datei wird daraus zusammengestellt).

## Die wichtigsten zuerst

| ID | Annahme | Warum wichtig |
|---|---|---|
| R-01 | Runen-Variante B (Rezept-Verhältnis) ist Standard; A per `rune.strategy = 0` umschaltbar | deine offene Frage A/B |
| R-09 | Vier Runenarten: Körper 2:1:0, Antrieb 0:1:2, Bindung 1:1:1, Wachstum 1:2:0 (Erde:Wasser:Feuer) | bestimmt Golem-Arten und Forschungskosten |
| R-05/R-06 | Eine Rune Stufe n = Wert von 3 Destillaten Stufe n; unter Güte 50 % entsteht keine Rune | Grundtempo der Runen |
| F-03/F-12 | Forschungsbaum geraten; Golemkunst ohne Voraussetzung, Pforte nach Golemkunst | Spielablauf Phase 1 → 2 |
| F-07/F-08 | „Lange Ketten“: 4er-Kette per Knopf „Kette werten“, +50 % Ertrag | neue Bedienung am Essenzbrett |
| G-01/G-03 | Fünf Golem-Arten (Lehmgolem, Läufer, Träger, Hüter, Gärtner), je 3 Runen mit einer Bindung | Kern von Phase 2 |
| W-05/W-06 | Primzahl-Wurzeln für Nachwuchs behalten; jeder kahle Ring erholt sich (ε = 0,01) | deine offenen Fragen 3 und 4 |
| I-01 | Ernte der Ringwelt geht ins alte Welt-Ressourcenlager | wohin Phase 2 liefert |
| ~~I-05~~ | ✅ bestätigt: alter Welt-Tab ausgeblendet | erledigt |

## Alle Annahmen

### Runen (rune-dev)

- **R-01** — Variante B (Rezept-Verhältnis) ist Standard (`rune.strategy` = 1). *Warum:* Empfehlung im Konzept. *Wo:* src/runes/RuneBalance.ts. *Alternative:* A als Standard (`rune.strategy` = 0).
- **R-02** — Ein Schmiedevorgang ergibt genau 1 Rune. *Warum:* einfach, gut lesbar. *Wo:* RuneBalance.ts (`rune.output.count`). *Alternative:* Stapel-Schmieden (n Runen auf einmal).
- **R-03** — A braucht je 1 Destillat Erde/Wasser/Feuer pro Rune. *Warum:* Konzepttext „je 1“. *Wo:* RuneBalance.ts (`rune.triad.perEssence`). *Alternative:* mehr pro Rune.
- **R-04** — A: Stufen-Differenz wird in Essenz-Wert gemessen (Σ tierValue(Stufe) − tierValue(niedrigste)), Taint = Differenz · 0.1. *Warum:* gleicher Maßstab wie „Kolben leeren“. *Wo:* RuneBalance.ts, RuneFormulas.ts (`triadTaint`). *Alternative:* Differenz in Stufen zählen.
- **R-05** — B: Rune Stufe n ist 3 Destillate der Stufe n wert (`rune.ratio.distillatesPerRune` · tierValue(n)). *Warum:* gleiche Menge wie beim Dreiklang, A und B bleiben vergleichbar. *Wo:* RuneBalance.ts, RuneFormulas.ts (`runeValue`, `ratioTier`). *Alternative:* feste Destillat-Anzahl je Rezept.
- **R-06** — B: unter Güte 0.5 entsteht keine Rune. *Warum:* reine Einzel-Essenz (Güte ≈ 0.67) soll noch gehen, Zufallsmischungen nicht. *Wo:* RuneBalance.ts (`rune.ratio.minQuality`). *Alternative:* immer eine Rune, nur mehr Taint.
- **R-07** — B: Taint 0.1 je Essenz-Wert, der nicht zum Verhältnis passt. *Warum:* gleicher Faktor wie Destillation. *Wo:* RuneBalance.ts (`rune.ratio.taintPerOffValue`). *Alternative:* anderer Faktor.
- **R-08** — B: auch passender Überschuss über den Runenwert hinaus ist Verschwendung (Taint 0.1 je Essenz-Wert). *Warum:* „Taint steigt bei Verschwendung“; Überschuss verfällt sonst unbemerkt. *Wo:* RuneBalance.ts (`rune.ratio.taintPerExcessValue`). *Alternative:* Überschuss zurück ins Lager oder Faktor 0.
- **R-09** — B: vier Arten Körper 2:1:0, Antrieb 0:1:2, Bindung 1:1:1, Wachstum 1:2:0 (Erde:Wasser:Feuer); nur Körper stammt aus dem Konzept. *Warum:* deckt die vier Golem-Ideen (Träger, Läufer, Hüter, Gärtner) ab. *Wo:* RuneBalance.ts, RuneKinds.ts. *Alternative:* andere Arten/Verhältnisse.
- **R-10** — A: alle Runen heißen `plain`; beim Umschalten bleiben Runen erhalten, unter B passen `plain`-Runen nur zu Kosten ohne Art. *Warum:* kein Datenverlust beim Umschalten. *Wo:* RuneKinds.ts, RatioStrategy.ts (`kindMatches`). *Alternative:* Umrechnen beim Wechsel.
- **R-11** — A: je Essenz genau eine Stufe und genau die nötige Anzahl, sonst keine Rune (kein Teil-Verbrauch). *Warum:* eindeutig, keine versteckte Auswahl. *Wo:* TriadStrategy.ts. *Alternative:* automatisch die passendsten nehmen.
- **R-12** — Runen-Icons: Dreiklang-Rune runder Stein/Amber, Körper Block, Antrieb Dreieck, Bindung Sechseck, Wachstum Raute; Stufe als Zahl in der Mitte. *Warum:* Form je Art wie bei Essenzen. *Wo:* src/ui/RuneIcons.ts. *Alternative:* echte Runen-Glyphen.
- **R-13** — Beim Wechsel der Variante wird die Auswahl in der Schmiede geleert. *Warum:* Waagschale und Dreiklang sind nicht vergleichbar. *Wo:* src/ui/RuneForgeView.ts. *Alternative:* Auswahl übernehmen, soweit gültig.
- **R-14** — B: Güte = 1 − Totalvariation zwischen Mischung und Verhältnis, Mischung gemessen in Essenz-Wert (nicht Stückzahl). *Warum:* einfach, 0..1, „Anteil, der passt“. *Wo:* RuneFormulas.ts (`ratioQuality`). *Alternative:* Kosinus-Ähnlichkeit, Stückzahl statt Wert.
- **R-15** — B: es gewinnt die Art mit der höchsten Güte, bei Gleichstand die zuerst gelistete. *Warum:* Spieler muss nichts auswählen. *Wo:* RatioStrategy.ts. *Alternative:* Spieler wählt die Zielart.
- **R-16** — Runenlager-Bezahlung: gierige Zuteilung (Einträge mit Art zuerst, dann höhere Mindeststufe; je Eintrag niedrigste Stufe zuerst). *Warum:* einfach; reicht für übliche Kosten. *Wo:* src/runes/RuneStore.ts. *Alternative:* optimale Zuteilung.
- **R-17** — Bedienung per Antippen: Lager-Zeile legt 1 Destillat in die Waagschale (A: setzt den Slot), Antippen in der Waagschale nimmt 1 heraus (A: Slot leeren). *Warum:* gleiche Bedienung wie Werkstatt, mobil tauglich. *Wo:* src/ui/RuneForgeView.ts. *Alternative:* Drag & Drop, Mengen-Eingabe.

### Werkstatt-Forschung (research-dev)

- **F-01** — Alle Forschungskosten sind kleine Zahlen Stufe-1-Runen (1–3 je Art). *Warum:* die ersten Runen sollen sofort spürbar wirken. *Wo:* src/research/workshop/ResearchBalance.ts (`research.<id>.cost.*`, `.minTier`). *Alternative:* höhere Kosten/Stufen.
- **F-02** — Runenarten je Forschung: Körper → Größerer Kolben/Golemkunst, Antrieb → Gezieltes Nachfüllen/Golemkunst/Pforte, Bindung → Lange Ketten/Erkenntnis II–III/Reinigung/Pforte, Wachstum → Sieb/Reinigung/Selektive Ernte; Ruhiges Mischen und Erkenntnis I kosten „beliebige Rune“. *Warum:* Art passt grob zur Wirkung. *Wo:* ResearchBalance.ts. *Alternative:* alles „beliebig“.
- **F-03** — Baum: Sieb und Lange Ketten brauchen Ruhiges Mischen; Gezieltes Nachfüllen braucht Größerer Kolben; Erkenntnis II ← I, III ← II; Pforte ← Golemkunst (Konzept); Selektive Ernte ← Pforte (Konzept). *Warum:* kurze Ketten, Golemkunst bleibt früh wählbar. *Wo:* src/research/workshop/ResearchDefs.ts. *Alternative:* flacher Baum.
- **F-04** — Sieb: gewählte Farbe erscheint doppelt so oft (`essence.weight.<farbe>` ×2); wählbar sind nur echte Farben (kein Äther). *Warum:* einfache Bedienung statt Schieberegler. *Wo:* ResearchBalance.ts (`research.sieve.weightMult`), ResearchDefs.ts (`choiceOptions`). *Alternative:* Farbe abschwächen, Regler, Äther wählbar.
- **F-05** — Gezieltes Nachfüllen: gewählte Essenz mit dreifachem Gewicht (`distill.refillPref.<essenz>` ×3). *Warum:* deutlich spürbar, aber nicht ausschließlich. *Wo:* ResearchBalance.ts (`research.targetedRefill.prefMult`), DistillBoard.ts. *Alternative:* nur diese Essenz.
- **F-06** — „Neu mischen“ nutzt automatisch die kostenlose Ladung, wenn sie bereit ist (kein eigener Knopf). *Warum:* keine zusätzliche Bedienung. *Wo:* src/board/EssenceBoard.ts (`reshuffle`). *Alternative:* eigener Knopf „ruhig mischen“.
- **F-07** — Lange Ketten: zwischen Mindest- und Höchstlänge wartet eine gültige Markierung auf „Kette werten“ oder ein weiteres Feld; bei Höchstlänge wird automatisch gewertet; ungültige Markierung ab Mindestlänge wird sofort verworfen. *Warum:* Kurzketten bleiben schnell, lange Ketten bewusst. *Wo:* EssenceBoard.ts (`click`, `confirmChain`), src/ui/BoardView.ts. *Alternative:* immer bestätigen; Doppelklick aufs letzte Feld.
- **F-08** — Jedes Feld über die Mindestlänge hinaus erhöht den Ertrag der ganzen Kette um 50 % (Länge 4 → ×1,5, Erträge können Bruchzahlen sein). *Warum:* ohne Bonus brächte eine 4er-Kette (3 Farben + Äther) nichts. *Wo:* BoardBalance.ts (`essence.longChainBonus`), BoardFormulas.ts (`chainYieldFactor`). *Alternative:* Äther zählt in langen Ketten, ganzzahliger Bonus.
- **F-09** — Reinigung erst ab Erkenntnis 2 sichtbar und braucht Erkenntnis II; Erkenntnis II ab 1, III ab 2. *Warum:* Wahl einer Stufe setzt sichtbare Stufen voraus. *Wo:* ResearchDefs.ts (`minInsight`). *Alternative:* Reinigung ab Erkenntnis 1 (nur Gesamt-Taint).
- **F-10** — Reinigung baut 0,01 Taint/s (0,6/min) der gewählten Stufe ab; Runen werden nur einmal beim Erforschen bezahlt, Gesamt-Taint sinkt mit (· totalShare). *Warum:* einfach, langsam. *Wo:* ResearchBalance.ts (`research.purification.rate`), BoardBalance.ts (`taint.purifyRate`), Taint.ts (`reduce`), WorkshopResearch.ts (`tick`). *Alternative:* laufender Runenverbrauch je abgebautem Taint; Gesamt bleibt als Historie.
- **F-11** — Erkenntnis I heißt „Unreinheit spüren“ / „Sense Impurity“ und ist ab Start sichtbar (Text ohne das Wort Taint). *Warum:* Vorgabe, Taint bei Erkenntnis 0 unsichtbar. *Wo:* ResearchDefs.ts, src/i18n/modules/research.*.json. *Alternative:* anderer Name.
- **F-12** — Golemkunst hat keine Voraussetzung. *Warum:* Spieler soll wählen können: erst Brett bequemer oder früh Golems. *Wo:* ResearchDefs.ts. *Alternative:* braucht eine Brett-Forschung.
- **F-13** — Spieler-Wahl (Sieb-Farbe, Nachfüll-Essenz, Reinigungs-Stufe) ist jederzeit kostenlos änderbar, auch vor dem Erforschen; ohne Wahl keine Wirkung. *Warum:* einfach, kein Frust. *Wo:* WorkshopResearch.ts (`setChoice`). *Alternative:* Wechsel kostet Runen oder hat Abklingzeit; Standardwahl.
- **F-14** — Direkt nach dem Erforschen (und bei alten Spielständen) ist das kostenlose Neu-Mischen sofort bereit. *Warum:* sofort spürbar. *Wo:* EssenceBoard.ts (`freeTimer`). *Alternative:* erst nach 5 min.
- **F-15** — Namen „Taint zählen“ / „Taint verstehen“ (Count/Understand Taint) für Erkenntnis II/III. *Warum:* beschreiben die Anzeige-Stufen aus BOARD_SPEC §5.1. *Wo:* research.*.json. *Alternative:* andere Namen.
- **F-16** — ResearchView: Karten je Bereich (Essenzbrett, Destillation, Erkenntnis, Freischaltungen, Welt); Wahl per Icon-Knopf, erneutes Antippen hebt sie auf; Namen unsichtbarer Voraussetzungen als „???“. *Warum:* übersichtlich, mobil tauglich. *Wo:* src/ui/ResearchView.ts, src/ui/styles/research.css. *Alternative:* Baum-Grafik.

### Golems (golem-dev)

- **G-01** — Fünf Arten: Lehmgolem `clay` (ausgewogen), Läufer `runner` (Tempo v), Träger `carrier` (Tragkraft c), Hüter `warden` (schonende Ernte θ), Gärtner `gardener` (Nachwuchs). *Warum:* Konzept-Idee zu den vier Runenarten + Lehmgolem als Grundart. *Wo:* GolemKinds.ts. *Alternative:* weniger Arten; Art je einzelner Runenart.
- **G-02** — Variante A: Lehmgolem kostet 3 beliebige Runen (`golem.triad.runes`). *Warum:* gleiche Menge wie die 3-Runen-Rezepte unter B. *Wo:* GolemBalance.ts, GolemFormulas.kindCost. *Alternative:* 1 Rune höherer Stufe.
- **G-03** — Variante B: Rezepte aus 3 Runen — Lehmgolem Körper+Antrieb+Bindung, Läufer 2 Antrieb+Bindung, Träger 2 Körper+Bindung, Hüter Körper+2 Bindung, Gärtner 2 Wachstum+Bindung; Mindeststufe 1 (`golem.cost.minTier`). *Warum:* früherer Vorschlag „3 Runen, Kombination bestimmt Art“; Bindung hält jeden Golem zusammen. *Wo:* GolemBalance.ts (`golem.kind.<id>.rune.<art>`). *Alternative:* Spieler wählt Runen frei, Art ergibt sich aus Mehrheit.
- **G-04** — Arten-Werte geraten: Läufer v×1,6 c×0,8; Träger v×0,7 c×1,8; Hüter Schonung +0,3; Gärtner v×0,9 c×0,8 Schonung +0,1 Nachwuchs ×1,05 je Golem. *Warum:* Platzhalter bis Playtest. *Wo:* GolemBalance.ts. *Alternative:* —
- **G-05** — Große dt (Offline): höchstens 200 Ketten je `tick()` (`golem.essence.maxChainsPerTick`), Rest verfällt. *Warum:* Brett-Suche ist teuer; Werkstatt-Golems sind ein Aktiv-Helfer, kein Offline-Motor. *Wo:* GolemBalance.ts, GolemWorkshop.tick. *Alternative:* Offline-Ertrag pauschal berechnen; gar nicht offline spielen.
- **G-06** — Ohne gültige Kette passiert nichts; höchstens 1 fällige Kette wartet (`golem.essence.maxPending`) und wird gespielt, sobald eine Kette da ist. *Warum:* „Golems mischen nie neu“, aber kein unsichtbarer Rückstau. *Wo:* GolemBalance.ts, GolemWorkshop.tick. *Alternative:* Versuch verfällt (0), oder voller Rückstau.
- **G-07** — Ein neuer Golem geht sofort in die Werkstatt. *Warum:* „unbeschäftigte Golems spielen das Essenzbrett“. *Wo:* GolemWorkshop.craft. *Alternative:* neu = untätig.
- **G-08** — Material (Lehm, Holz, Schilf) je Golem, gleich für alle Arten, Standard 0; wird erst nach „Pforte“ verlangt (`golem.material.needsGate`). Lager kommt per `setMaterialStore()` von der Integration; fehlt es bei Kosten > 0, ist nichts baubar. *Warum:* „Runen bestimmen die Art, Material die Menge“ als spätere Stufe. *Wo:* GolemBalance.ts, GolemFormulas.kindMaterial, GolemWorkshop. *Alternative:* Material je Art; Material statt Runen ab Stufe X.
- **G-09** — Gemischte Arten auf einer Ressource → eine Workforce: c und θ arithmetisch gemittelt, v harmonisch gemittelt; θ = baseTheta + Mittel(care). *Warum:* Ringwelt kennt nur gleiche Golems; harmonisches Mittel erhält die Gesamt-Laufzeit. *Wo:* GolemFormulas.aggregateWorkforce. *Alternative:* Ringwelt rechnet je Art getrennt.
- **G-10** — Nachwuchs (Gärtner) wirkt additiv je Golem: Faktor 1 + Σ n·(regrowth − 1) als Modifikator `mult` auf `ring.res.<id>.growthMult` (Quelle `golem.regrowth`). *Warum:* Workforce hat kein Nachwuchs-Feld; Modifikator-Schicht ist der vorgesehene Hebel. *Wo:* GolemFormulas.regrowthFactor, GolemWorkshop.syncWorkforce. *Alternative:* Feld `regrowth` in Workforce (Vertragsänderung Ringwelt); Mittelwert statt Summe.
- **G-11** — Golems einer Art, die es nach einem Varianten-Wechsel nicht mehr gibt, bleiben erhalten und arbeiten weiter (Werte aus Balance), nur Bauen ist gesperrt („nicht mehr formbar“). Unbekannte Art-IDs im Spielstand werden verworfen. *Warum:* kein Verlust beim Umschalten (wie R-10). *Wo:* GolemWorkshop.deserialize/ownedKinds, GolemWorkshopView. *Alternative:* in Lehmgolems umwandeln.
- **G-12** — Bedienung: Knöpfe je 1 Golem; „→ Werkstatt“, „→ ruhen“, „→ <Ressource> sammeln“ (zuerst aus „ruhen“, sonst aus der Werkstatt), „zurückrufen“ (Welt → ruhen); Ziel-Ressource per Auswahlliste. *Warum:* einfach, mobil tauglich. *Wo:* src/ui/GolemWorkshopView.ts. *Alternative:* Mengen-Eingabe, Schieberegler, Drag & Drop.
- **G-13** — Ohne „Pforte“ ist nur das Hinschicken gesperrt; Golems in der Welt arbeiten weiter und können immer zurückgerufen werden. *Warum:* Flag-Verlust (z. B. Prestige) soll keine Golems einsperren. *Wo:* GolemWorkshop.assign. *Alternative:* Welt-Golems ohne Flag automatisch zurück.

### Welt / Ringwelt (world-dev)

- **W-01** — Erste Ressourcen: earth, water, wood, stone, reed. *Warum:* Altbestand-IDs, Ernte-Ressourcen laut MASTER §4. *Wo:* RingResources.ts. *Alternative:* nur earth/water/wood; clay als Ernte statt Produktion.
- **W-02** — Primzahl für Schilf = 47. *Warum:* ResourceManager kennt reed nicht, 47 ist die nächste freie Primzahl. *Wo:* RingBalance.ts (`ring.res.reed.prime`). *Alternative:* andere Primzahl / reed ohne Primzahl.
- **W-03** — 30 Ringe; hinter dem letzten Ring endet die Welt, übrige Golem-Arbeitszeit verfällt. *Warum:* reicht für ~100+ Golems. *Wo:* RingBalance.ts (`ring.count`), RingWorld.harvest. *Alternative:* unendliche Welt, Ringanzahl per Forschung/Pforte.
- **W-04** — Alle Dichten/Faktoren (Erde 10, Wasser 2 + Fluss 20, Holz 6, Stein 1 + 0,5·r, Schilf Fluss 8) sind geraten. *Warum:* Platzhalter bis Playtest. *Wo:* RingBalance.ts. *Alternative:* —
- **W-05** — Primzahl-Faktor bleibt: g_k = G/√p_k (offene Frage), abschaltbar mit `ring.primeGrowth = 0`. *Warum:* Konzeptvorschlag + MASTER-Vision. *Wo:* RingBalance.ts, RingFormulas.growthRate. *Alternative:* freie g_k je Ressource (dann `growthMult` nutzen).
- **W-06** — ε = 0,01 für alle Ressourcen → jeder kahle Ring erholt sich (offene Frage). *Warum:* Konzeptvorschlag; je Ressource einzeln auf 0 setzbar (`ring.res.<id>.epsilon`), dann bleibt kahl kahl. *Wo:* RingBalance.ts. *Alternative:* Stein ε = 0 (endlich).
- **W-07** — Welt-weite Forschungshebel `ring.carryMult`, `ring.speedMult`, `ring.thetaAdd`, `ring.thetaMax` (0,95) zusätzlich zur Workforce. *Warum:* „Selektive Ernte“ & Co. ohne golem-dev-Eingriff. *Wo:* RingBalance.ts, RingFormulas.effectiveWorkforce. *Alternative:* nur über Golem-Stats.
- **W-08** — Ernte wird nur gemeldet (Rückgabe von `tick` + `onHarvest`), nicht verbucht. *Warum:* Integration entscheidet Ziel (ResourceManager/Lager). *Wo:* RingWorld.ts. *Alternative:* direkt in ResourceManager buchen.
- **W-09** — Teilschritte ≤ 1 s, höchstens 20 000 je Tick; darüber längere Schritte. Nachwuchs exakt (analytische Logistik), daher stabil. *Warum:* Offline (30 Tage) in < 0,5 s. *Wo:* RingBalance.ts, RingFormulas.substepPlan/logisticStep. *Alternative:* fester Schritt, Offline-Deckel.
- **W-10** — Wasser: Fluss in Ring 5–7 (`ring.river.from/to`), sonst wenig Grundwasser. *Warum:* Beispiel aus dem Konzept. *Wo:* RingResources.ts, RingBalance.ts. *Alternative:* mehrere Flüsse/Seen.
- **W-11** — Holz: M = 0,5 + 0,5 · Füllstand Wasser im selben Ring. *Warum:* Beispiel aus dem Konzept. *Wo:* RingResources.ts (`ring.res.wood.needs.water`). *Alternative:* Abhängigkeit von Nachbarringen.
- **W-12** — Stein: Dichte nimmt linear nach außen zu, g ≈ 0,001/s (growthMult 0,1). *Warum:* „fast 0“ laut Konzept. *Wo:* RingResources.ts, RingBalance.ts. *Alternative:* ε = 0 (nicht erneuerbar).
- **W-13** — Schilf: Kapazität nur im Fluss, M = Füllstand Wasser. *Warum:* „Schilf nur wo Wasser ist“. *Wo:* RingResources.ts. *Alternative:* Kapazität ∝ aktueller Wasserbestand.
- **W-14** — Workforce wird nicht gespeichert; golemWorkshop setzt sie nach dem Laden neu. *Warum:* eine Quelle der Wahrheit (wie Modifikatoren). *Wo:* RingWorld.ts. *Alternative:* im Ringwelt-Save mitspeichern.
- **W-15** — Fehlende/ungültige Ringe im Spielstand starten voll, Werte > Cap werden gekappt. *Warum:* robuste Saves bei Ringanzahl-Änderung. *Wo:* RingWorld.deserialize. *Alternative:* leer starten.
- **W-16** — Darstellung: eine Ressource auf einmal (Umschalter), Füllung = Deckkraft, Arbeitsgrenze gestrichelt, kahle Ringe grau. *Warum:* einfachste klare Lesart. *Wo:* src/ui/RingWorldView.ts, ring-world.css. *Alternative:* alle Ressourcen als Sektoren/Tortenstücke.
- **W-17** — `Workforce` enthält absolute Werte (c, v, θ); golem-dev bildet sie aus `ring.base*` × `GolemKindDef.stats` (Hilfe `defaultWorkforce(n)`). *Warum:* Felder im Vertrag sind als Einheiten kommentiert. *Wo:* RingFormulas.effectiveWorkforce. *Alternative:* Workforce = Multiplikatoren, Ringwelt multipliziert.
- **W-18** — Je Teilschritt erst Nachwuchs, dann Ernte; Kapazitäten werden einmal je Tick berechnet. *Warum:* einfaches Operator-Splitting, reproduziert die Konzepttabelle. *Wo:* RingWorld.tick. *Alternative:* Ernte zuerst.
- **W-19** — „Äußerster Arbeitsring“ = äußerster Ring mit Ernte > 0 (reines Durchlaufen zählt nicht). *Warum:* zeigt, wie weit Golems tatsächlich müssen. *Wo:* RingWorld.harvest. *Alternative:* äußerster betretener Ring.
- **W-20** — Sinkt Cap per Modifikator, wird überschüssiger Bestand gekappt. *Warum:* S ≤ Cap als Invariante. *Wo:* RingWorld/RingFormulas.logisticStep. *Alternative:* Füllstand (S/Cap) statt Bestand speichern.

### Integration / Oberfläche (Orchestrator)

- **I-01** — Ernte aus der Ringwelt landet im bestehenden Welt-Ressourcenlager (`gameState.resources`), nicht im Essenz-Vorrat; dasselbe Lager liefert Material für neue Golems. *Wo:* src/core/Phase2Wiring.ts. *Alternative:* eigenes Lager oder Ernte speist das Essenzbrett.
- **I-02** — Offline läuft alles wie online weiter (Ringwelt, Werkstatt-Golems mit Obergrenze, Reinigung, Ruhiges Mischen), bis 48 h. *Wo:* src/core/Phase2Wiring.ts, OfflineCalc.ts. *Alternative:* Werkstatt-Golems offline gar nicht oder gedrosselt.
- **I-03** — Tabs: Werkstatt | Forschung | Golems (erst nach „Golemkunst“) | Ringwelt (erst nach „Pforte“) | Welt. *Wo:* src/main.ts. *Alternative:* alles in einer Werkstatt-Seite.
- **I-04** — Die Runenschmiede steht im Werkstatt-Tab unter Vorrat/Lager (zum Scrollen), nicht in einem eigenen Tab. *Wo:* src/main.ts. *Alternative:* eigener Tab „Runen“.
- **I-05** — ✅ *Bestätigt (Dennis, 2026-12-20): alter Welt-Tab ausgeblendet.* Umsetzung: Tab ausgeblendet, keine 3 Start-Golems mehr bei neuem Spiel, Spielstand-Panel (Export/Import/Reset) unten links außerhalb der Tabs. *Wo:* src/main.ts, index.html.
- **I-06** — Ringwelt-Wachstum hängt am bestehenden WorldMana-Faktor (`M *= worldManaFactor`, wie im Konzept vorgeschlagen). *Wo:* src/core/Phase2Wiring.ts. *Alternative:* eigener Magie-Haushalt der Ringwelt.
- **I-07** — Äther wird gesammelt (1 je Äther-Feld einer gültigen Kette, `essence.aetherYield` = 1) und bleibt im Vorrat; in die Destillation kommt er weiter nicht (`distill.allowAether` = 0), er ist Reserve für später. *Warum:* Dennis: „ich sammel keinen Äther“. *Wo:* src/board/BoardBalance.ts. *Alternative:* wie im ersten IncreMagic — Äther gibt nichts selbst, erhöht aber den Ertrag der anderen Felder; oder Äther darf in die Destillation.
- **I-08** — ✅ *Bestätigt (Dennis, 2026-12-20): Destillation bleibt beim Tauschen* (`distill.mode` = 0). Der Platzier-Modus (Vorschau-Stein selbst legen, Schlangen bauen) bleibt als Option `distill.mode` = 1 erhalten. *Wo:* src/board/BoardBalance.ts, DistillBoard.ts.
- **I-09** — „Ins Lager“ hinterlässt Schlacke auf dem Feld (`distill.storeLeavesSlag` = 1). *Warum:* Dennis: Hochwertige entfernen ist zu billig. *Wo:* DistillBoard.store. *Alternative:* Lager kostet Essenzen aus dem Vorrat, oder höhere Mindeststufe.
- **I-10** — Ein Merge löst 1 angrenzendes Schlacke-Feld auf (`distill.mergeCleansSlag` = 1), sonst bleibt Schlacke bis „Kolben leeren“. *Warum:* Schlangen bauen soll Schlacke wieder wegarbeiten können. *Wo:* DistillBoard.cleanseSlagAround. *Alternative:* 0 (nur Kolben leeren), oder alle angrenzenden.
