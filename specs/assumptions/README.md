# Annahmen je Modul
Jeder Spezialist schreibt hier `<modul>.md` (runes, research, golems, world, integration).
Format pro Annahme (eine Zeile reicht):

`- **X-NN** — Was angenommen wurde. *Warum:* kurzer Grund. *Wo:* Datei(en). *Alternative:* …`

Präfixe: R = Runen, F = Forschung, G = Golems, W = Welt/Ringwelt, I = Integration/UI.
Im Code steht an derselben Stelle `// ANNAHME(X-NN): …` (per `grep -rn "ANNAHME(" src` auffindbar).
Die zentrale Liste zum Bestätigen ist `ANNAHMEN.md` im Repo-Wurzelverzeichnis.
