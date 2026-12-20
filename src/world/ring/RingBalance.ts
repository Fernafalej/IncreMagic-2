/**
 * RingBalance — alle Zahlen der Ringwelt (Owner: world-dev).
 * Wird in BoardBalance.ts eingemischt; lesen nur über param('ring.…').
 * Schlüssel immer mit Präfix 'ring.'. Formeln dazu: RingFormulas.ts. Ressourcen-Daten: RingResources.ts.
 *
 * Forschung/Gebäude wirken über setModifier('research.<id>', 'ring.…', { add | mult | set }).
 * Je Ressource <id> gibt es denselben Satz Schlüssel `ring.res.<id>.*` (siehe unten).
 */
export const RING_BALANCE = {
    // ── Welt ─────────────────────────────────────────────────────
    // ANNAHME(W-03): 30 Ringe (r = 0..29); hinter dem letzten Ring endet die Welt, überschüssige Arbeitszeit verfällt.
    'ring.count': 30,                    // Anzahl Ringe (je 1 breit) um den Turm
    'ring.river.from': 5,                // innerster Ring des Flusses (Wasser/Schilf), inklusive
    'ring.river.to': 7,                  // äußerster Ring des Flusses, inklusive

    // ── Nachwuchs (alle Ressourcen) ──────────────────────────────
    'ring.growthBase': 0.05,             // G: Grundrate je Sekunde, g_k = G · (1/√p_k)^primeGrowth · growthMult_k
    // ANNAHME(W-05): Primzahl-Faktor 1/√p bleibt (offene Frage) — per 0 abschaltbar, dann g_k = G · growthMult_k.
    'ring.primeGrowth': 1,               // 1 = Primzahl-Wurzel teilt die Grundrate, 0 = ohne Primzahlen

    // ── Golems / Ernte ───────────────────────────────────────────
    'ring.harvestTime': 2,               // t_ernte: Sekunden Arbeit am Ziel pro Runde
    'ring.baseCarry': 1,                 // c: Grund-Tragkraft pro Runde (für defaultWorkforce / golem-dev)
    'ring.baseSpeed': 1,                 // v: Grund-Geschwindigkeit in Ringen pro Sekunde
    'ring.baseTheta': 0,                 // θ: Grund-Schonungsgrenze (0 = gierig, alles wird geerntet)
    // ANNAHME(W-07): Welt-weite Hebel für Forschung/Gebäude, zusätzlich zu den Workforce-Werten der Golems.
    'ring.carryMult': 1,                 // Faktor auf c jeder Workforce
    'ring.speedMult': 1,                 // Faktor auf v jeder Workforce
    'ring.thetaAdd': 0,                  // wird zu θ jeder Workforce addiert („Selektive Ernte“)
    'ring.thetaMax': 0.95,               // θ wird auf 0..thetaMax begrenzt

    // ── Zeit-Integration (Offline) ───────────────────────────────
    'ring.maxStep': 1,                   // größter Teilschritt in Sekunden (große dt werden unterteilt)
    // ANNAHME(W-09): Bei sehr großem dt (Offline) höchstens so viele Teilschritte; darüber werden sie länger.
    'ring.maxSteps': 20000,
    'ring.rateSmoothing': 5,             // Zeitkonstante (s) der geglätteten Ertragsanzeige (Ertrag/s)

    // ── Ressourcen: ring.res.<id>.* ──────────────────────────────
    // prime        Primzahl p_k für g_k (wie ResourceManager.PRIME_SQRT)
    // growthMult   Faktor auf g_k (Forschung/Gebäude)
    // epsilon      ε: Saat-Term als Anteil der Kapazität (0 = kahler Ring bleibt kahl)
    // density      K-Grundwert (Menge je Flächeneinheit)
    // densitySlope Zunahme von K je Ring nach außen (Profil 'linear')
    // densityRiver Zusatz-K in Fluss-Ringen (Profil 'river')
    // ANNAHME(W-04): Startwerte aller Dichten/Faktoren unten sind geraten, nicht gespielt.

    // Erde: überall gleich, wächst schnell
    'ring.res.earth.prime': 2,
    'ring.res.earth.growthMult': 1,
    // ANNAHME(W-06): ε = 0,01 für alle Ressourcen, d. h. jeder kahle Ring erholt sich (offene Frage).
    'ring.res.earth.epsilon': 0.01,
    'ring.res.earth.density': 10,
    'ring.res.earth.densitySlope': 0,
    'ring.res.earth.densityRiver': 0,

    // Wasser: wenig überall, viel im Fluss
    'ring.res.water.prime': 3,
    'ring.res.water.growthMult': 1,
    'ring.res.water.epsilon': 0.01,
    'ring.res.water.density': 2,
    'ring.res.water.densitySlope': 0,
    'ring.res.water.densityRiver': 20,

    // Holz: überall, wächst langsam, braucht Wasser
    'ring.res.wood.prime': 5,
    'ring.res.wood.growthMult': 1,
    'ring.res.wood.epsilon': 0.01,
    'ring.res.wood.density': 6,
    'ring.res.wood.densitySlope': 0,
    'ring.res.wood.densityRiver': 0,
    'ring.res.wood.needs.water': 0.5,    // M_holz = 1 − w + w · Füllstand_wasser(r)  (w = 0,5 → 0,5 + 0,5·Füllung)

    // Stein: nimmt nach außen zu, wächst fast nicht nach
    'ring.res.stone.prime': 23,
    'ring.res.stone.growthMult': 0.1,    // zusätzlich zu 1/√23 → g ≈ 0,001/s
    'ring.res.stone.epsilon': 0.01,
    'ring.res.stone.density': 1,
    'ring.res.stone.densitySlope': 0.5,
    'ring.res.stone.densityRiver': 0,

    // Schilf: nur im Fluss, wächst nur, wo Wasser steht
    // ANNAHME(W-02): Primzahl für Schilf = 47 (nächste freie nach taint = 43; ResourceManager kennt reed nicht).
    'ring.res.reed.prime': 47,
    'ring.res.reed.growthMult': 1,
    'ring.res.reed.epsilon': 0.01,
    'ring.res.reed.density': 0,
    'ring.res.reed.densitySlope': 0,
    'ring.res.reed.densityRiver': 8,
    'ring.res.reed.needs.water': 1,      // M_schilf = Füllstand_wasser(r)
};
