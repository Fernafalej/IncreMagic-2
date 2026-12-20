# Annahmen — Integration / Oberfläche (Orchestrator)
> Alles hier ist von Bots geraten und **nicht von Dennis bestätigt**. Im Code: `grep -rn "ANNAHME(I-" src`.

- **I-01** — Ernte aus der Ringwelt landet im bestehenden Welt-Ressourcenlager (`gameState.resources`), nicht im Essenz-Vorrat; dasselbe Lager liefert Material für neue Golems. *Wo:* src/core/Phase2Wiring.ts. *Alternative:* eigenes Lager oder Ernte speist das Essenzbrett.
- **I-02** — Offline läuft alles wie online weiter (Ringwelt, Werkstatt-Golems mit Obergrenze, Reinigung, Ruhiges Mischen), bis 48 h. *Wo:* src/core/Phase2Wiring.ts, OfflineCalc.ts. *Alternative:* Werkstatt-Golems offline gar nicht oder gedrosselt.
- **I-03** — Tabs: Werkstatt | Forschung | Golems (erst nach „Golemkunst“) | Ringwelt (erst nach „Pforte“) | Welt. *Wo:* src/main.ts. *Alternative:* alles in einer Werkstatt-Seite.
- **I-04** — Die Runenschmiede steht im Werkstatt-Tab unter Vorrat/Lager (zum Scrollen), nicht in einem eigenen Tab. *Wo:* src/main.ts. *Alternative:* eigener Tab „Runen“.
- **I-05** — ✅ *Bestätigt (Dennis, 2026-12-20): alter Welt-Tab ausgeblendet.* Umsetzung: Tab ausgeblendet, keine 3 Start-Golems mehr bei neuem Spiel, Spielstand-Panel (Export/Import/Reset) unten links außerhalb der Tabs. *Wo:* src/main.ts, index.html.
- **I-06** — Ringwelt-Wachstum hängt am bestehenden WorldMana-Faktor (`M *= worldManaFactor`, wie im Konzept vorgeschlagen). *Wo:* src/core/Phase2Wiring.ts. *Alternative:* eigener Magie-Haushalt der Ringwelt.
- **I-07** — Äther wird gesammelt (1 je Äther-Feld einer gültigen Kette, `essence.aetherYield` = 1) und bleibt im Vorrat; in die Destillation kommt er weiter nicht (`distill.allowAether` = 0), er ist Reserve für später. *Warum:* Dennis: „ich sammel keinen Äther“. *Wo:* src/board/BoardBalance.ts. *Alternative:* wie im ersten IncreMagic — Äther gibt nichts selbst, erhöht aber den Ertrag der anderen Felder; oder Äther darf in die Destillation.
