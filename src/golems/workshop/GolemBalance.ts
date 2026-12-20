/**
 * GolemBalance — alle Zahlen der Werkstatt-Golems (Owner: golem-dev).
 * Wird in BoardBalance.ts eingemischt; lesen nur über param('golem.…').
 * Schlüssel immer mit Präfix 'golem.'. Formeln dazu: GolemFormulas.ts. Arten-Daten: GolemKinds.ts.
 *
 * Forschung wirkt über setModifier('research.<id>', 'golem.…', { add | mult | set }).
 * Je Golem-Art <id> gibt es denselben Satz Schlüssel `golem.kind.<id>.*` (siehe unten).
 */
export const GOLEM_BALANCE = {
    // ── Werkstatt (Essenzbrett) ──────────────────────────────────
    'golem.essence.interval': 10,        // Sekunden je Kette und Golem (Vorgabe Dennis: 1 Kette alle 10 s)
    // ANNAHME(G-05): Große dt (Offline/Tab im Hintergrund): höchstens so viele Ketten je tick(), Rest verfällt.
    'golem.essence.maxChainsPerTick': 200,
    // ANNAHME(G-06): Ohne gültige Kette wartet der Werkstatt-Fortschritt bei höchstens so vielen fälligen Ketten.
    'golem.essence.maxPending': 1,

    // ── Kosten ───────────────────────────────────────────────────
    'golem.cost.minTier': 1,             // Mindeststufe der Runen in allen Golem-Rezepten
    // ANNAHME(G-02): Variante A (eine Runenart): Lehmgolem kostet 3 beliebige Runen (wie 3 Runen unter B).
    'golem.triad.runes': 3,

    // ANNAHME(G-03): Variante B: Rezepte aus 3 Runen; Kombination bestimmt die Art (Vorschlag aus dem Konzept).
    //               golem.kind.<golem>.rune.<runenart> = Anzahl Runen dieser Art.
    'golem.kind.clay.rune.body': 1,      // Lehmgolem: Körper + Antrieb + Bindung (ausgewogen)
    'golem.kind.clay.rune.drive': 1,
    'golem.kind.clay.rune.binding': 1,
    'golem.kind.clay.rune.growth': 0,
    'golem.kind.runner.rune.body': 0,    // Läufer: 2 Antrieb + Bindung
    'golem.kind.runner.rune.drive': 2,
    'golem.kind.runner.rune.binding': 1,
    'golem.kind.runner.rune.growth': 0,
    'golem.kind.carrier.rune.body': 2,   // Träger: 2 Körper + Bindung
    'golem.kind.carrier.rune.drive': 0,
    'golem.kind.carrier.rune.binding': 1,
    'golem.kind.carrier.rune.growth': 0,
    'golem.kind.warden.rune.body': 1,    // Hüter: Körper + 2 Bindung
    'golem.kind.warden.rune.drive': 0,
    'golem.kind.warden.rune.binding': 2,
    'golem.kind.warden.rune.growth': 0,
    'golem.kind.gardener.rune.body': 0,  // Gärtner: 2 Wachstum + Bindung
    'golem.kind.gardener.rune.drive': 0,
    'golem.kind.gardener.rune.binding': 1,
    'golem.kind.gardener.rune.growth': 2,

    // ANNAHME(G-08): Material aus der Welt (Lehm, Holz, Schilf) je Golem; Standard 0 = nur Runen.
    // „Runen bestimmen die Art, Material bestimmt die Menge“ → gleiche Materialkosten für alle Arten.
    'golem.material.clay': 0,
    'golem.material.wood': 0,
    'golem.material.reed': 0,
    'golem.material.needsGate': 1,       // 1 = Material wird erst nach „Pforte“ verlangt, 0 = immer

    // ── Arten-Werte im Ringwelt-Modell ───────────────────────────
    // speed/carry: Faktor auf ring.baseSpeed/ring.baseCarry; care: wird zu ring.baseTheta addiert (schonende Ernte);
    // regrowth: Nachwuchs-Faktor je Golem (1 = neutral; >1 = Gärtner pflanzt nach).
    // ANNAHME(G-04): Alle Arten-Werte geraten (nicht gespielt).
    'golem.kind.clay.speed': 1,
    'golem.kind.clay.carry': 1,
    'golem.kind.clay.care': 0,
    'golem.kind.clay.regrowth': 1,
    'golem.kind.runner.speed': 1.6,
    'golem.kind.runner.carry': 0.8,
    'golem.kind.runner.care': 0,
    'golem.kind.runner.regrowth': 1,
    'golem.kind.carrier.speed': 0.7,
    'golem.kind.carrier.carry': 1.8,
    'golem.kind.carrier.care': 0,
    'golem.kind.carrier.regrowth': 1,
    'golem.kind.warden.speed': 1,
    'golem.kind.warden.carry': 1,
    'golem.kind.warden.care': 0.3,
    'golem.kind.warden.regrowth': 1,
    'golem.kind.gardener.speed': 0.9,
    'golem.kind.gardener.carry': 0.8,
    'golem.kind.gardener.care': 0.1,
    'golem.kind.gardener.regrowth': 1.05,
};
