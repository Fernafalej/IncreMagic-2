# INCREMAGIC — Zukünftige Meilensteine
> Grob und flexibel — wird erst konkretisiert wenn der vorherige Meilenstein abgeschlossen ist.

---

**v0.3 — Erster Loop**
- Vollständiger Run spielbar
- Dimension wechseln (einfaches Prestige)
- Offline-Berechnung

**v0.4 — Runen & Puzzle**
- Gather/Refine/Build Puzzle-Game (manuell)
- Farb-Ungleichgewicht → Taint-Entstehung
- Erste Automatisierung der Runen-Phasen

**v0.5 — Forschungsbaum**
- Echter Forschungsbaum mit Entscheidungen
- WorldMana-Forschung (Sigmoid → Linear)
- Raten-Kontrolle für Gather

**v1.0 — Spielbar**
- Journal-Texte, Lore
- Balanciert für ~1h Erstrun
- Taint sichtbar (subtil)
- Farbenblind-Modus

**v2.0+ — Neue Ebenen**
- Nekromantie, Rituale
- Chimären (aus Ritualen)
- Dschinn (neue Dimensionen)
- Götter (Endspiel)

---

*Weitere Ideen → `future_stages.txt`*

## Mischfarben Cyan / Gelb / Pink (Dennis, 2026-12-20)
- Kommen später aufs Essenzbrett (Gewichte `essence.weight.cyan|yellow|pink` stehen schon auf 0).
- ✅ Regel bestätigt (Dennis, 2026-12-21): Jede Mischfarbe ist je zur Hälfte zwei Grundfarben —
  Gelb = ½ Feuer + ½ Erde, Cyan = ½ Erde + ½ Wasser, Pink = ½ Feuer + ½ Wasser.
  Eine Kette ist gültig, wenn sie **ausbalanciert** ist (Feuer = Erde = Wasser):
  - 2 × Gelb + Wasser, 2 × Cyan + Feuer, 2 × Pink + Erde (2 gleiche Mischfarben + Komplementärfarbe)
  - Cyan + Gelb + Pink (jede Mischfarbe einmal)
  - wie bisher Erde + Wasser + Feuer.
- Freischaltung (Dennis, 2026-12-21): Anfangs werden Ketten mit und ohne Mischfarben getrennt — gültig sind nur
  Erde + Wasser + Feuer oder Cyan + Gelb + Pink. Gemischte Ketten (2 gleiche Mischfarben + Komplementärfarbe)
  werden ein Upgrade (Forschung).
- Später (Idee Dennis, 2026-12-21): Mischfarben als „Zwei-Farben-Joker“ — z. B. Gelb darf für Feuer oder Erde stehen.
- Ultra-Late-Game (Idee Dennis, 2026-12-21): Taint ernten.
- Umsetzungs-Idee: Gültigkeit über Anteile prüfen (Summe je Grundfarbe gleich), Äther füllt fehlende Anteile.
