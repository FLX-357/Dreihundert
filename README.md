# Dreihundert, Bowlinganlagen aus Herford

Eine Beispielseite für einen ausgedachten Hersteller von Bowlinganlagen: Bahnen, Pinsetter, Scoring und Licht, dazu Planung, Montage, Wartung und Modernisierung. Dreihundert gibt es nicht. Der Name kommt vom perfekten Spiel: zwölf Strikes, 300 Punkte.

## Was beim Scrollen passiert

1. **Die Bahn:** Von oben auf einer maßstabsgetreuen Bahn (18,29 Meter bis zum Kopfpin) rollt die Kugel mit dem Scrollen los. Unterwegs tauchen fünf Stationen auf: Planung, Bahnen, Scoring, Pflege und Pinsetter. Eine Anzeige misst live Tempo, Brett, Strecke und Einlaufwinkel. Hinter dem Ölende greift die Kugel und biegt in die Tasche, dann fallen alle zehn Pins. Bahn, Kugel und Pins werden im Browser gezeichnet, der Strike ist vorab durchgerechnet und läuft beim Zurückscrollen rückwärts.
2. **Strike:** Die Wiederholung aus Bodenhöhe. 120 Einzelbilder aus einem KI-Video werden vom Scrollen abgespielt, dazu wächst das Wort „Strike“.
3. **Ablauf:** Ein Spielzettel mit zehn Frames, vom ersten Anruf bis zur Eröffnung. Mit jedem Schritt wird ein Strike eingetragen, am Ende stehen 300 Punkte.
4. **Modernisierung:** Eine Kugel rollt quer durchs Bild und legt das umgebaute Center von heute über das von 1989.
5. **Licht:** Ligalicht oder Schwarzlicht per Schalter. Mit Maus oder Finger lässt sich das Schwarzlicht wie mit einer Taschenlampe aufdecken.
6. **Platzbedarf:** Rechner für 2 bis 24 Bahnen, Turnier- oder Kompaktbahn. Er zeichnet den Grundriss und nennt Maße, Fläche und Montagezeit.
7. **Referenzen und Kontakt:** Drei ausgedachte Projekte, ein ruhiges Hallenvideo und ein Anfrageformular, das nur prüft und nichts verschickt.

## Technik

Reines HTML, CSS und JavaScript, ohne Bibliotheken und ohne Build-Schritt. Bilder als AVIF, die freigestellte Kugel mit PNG-Maske. Schriften: Anybody und Instrument Sans (SIL Open Font License), selbst gehostet. Respektiert die Einstellung „Bewegung reduzieren“.

Bilder und Videos: KI-generiert mit Nano Banana 3 und Happy Wan über Higgsfield. Die Originale liegen in `_roh/` und gehören nicht auf den Server.

Kennzeichnung nach Art. 50 KI-Verordnung: Eine Zeile im Startbild sagt, dass Fotos und Videos mit KI erstellt sind. Jedes realistische Bild und Video trägt dazu ein kleines Schild „KI-Bild“ oder „KI-Video“, und die Bildbeschreibungen beginnen mit „KI-Bild:“.

Gebaut von [Felix Bettenworth](https://flx-357.github.io/PersonalWebsite-Neu/) mit Claude.
