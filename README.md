# Gangaufsicht

Bis Version 3.40 hieß das Spiel „Schmelz“. Webadresse, Links und Abschlusscodes sind gleich geblieben.

3D-Lernspiel im GRG 15 Auf der Schmelz: frei begehbare Schule mit Stationen, deren Aufgaben Lehrer:innen selbst in eine Tabelle schreiben. Browserspiel (Three.js, TypeScript, Vite, Rapier), läuft auf PC, Tablet und Handy.

| Dokument | Inhalt |
|---|---|
| [GAME-DESIGN.md](GAME-DESIGN.md) | Spielidee, Ablauf, Aufgabentypen, Technik (freigegeben) |
| [ASSET-PLAN.md](ASSET-PLAN.md) | welche Fotos, Pläne und Daten in welcher Form (freigegeben) |
| [AUFGABEN-ANLEITUNG.md](AUFGABEN-ANLEITUNG.md) | wie Lehrkräfte ihr eigenes Material ins Spiel bringen, dahinter die Tabelle |
| [HANDOFF.md](HANDOFF.md) | Ausgangslage und 3D-Modell |

## Stand: Version 3.45

**Freies Herumgehen** ist die Grundeinstellung: Alle Räume sind offen, mit Karte, Fundstücken, Wissenstafeln und Minispielen, aber ohne Aufgaben. Lehrer:innen bauen in der Werkstatt eigene Quests, dazu gibt es zwei fertige Abenteuer:

**„Der offene Abend“** (`?paket=abend`): Um halb acht kommen Gäste, und vier Räume sind finster. Jede der 12 Aufgaben macht Licht und hängt als Tafel an der Wand. Dann fragen die Gäste nach, und irgendwo im Haus fehlt ein Kind.

**„Sieben Seiten“** (`?paket=abenteuer`): Auf dem Schuldach steht seit 1973 eine Zeitkapsel, die 1998 geöffnet hätte werden sollen. Aus dem Kapselbuch fehlen sieben Seiten. Wer die Stationen löst und mit den Leuten im Haus redet, setzt das Buch wieder zusammen und erfährt, warum. Es gibt eine ganze und eine kurze Fassung, und wer in einem Raum alles löst, kann die Rückseite der Seite lesen.

- 14 Orte: Vorplatz, Atrium, Bibliothek, Klassenzimmer, Labor, Musiksaal, Südgang, Turnsaal, Schulgarten, Galerie, Dachgarten, Universität Schmelz, Kleingärten, Hartplatz
- Drei Stockwerke: Erdgeschoß rund ums Atrium, 1. Stock mit Galerie, Sekretariat, Direktion und Lehrer:innenzimmer, 2. Stock mit Klassen rund ums Dach
- Umgebung aus amtlichen Karten: echte Häuser, Wege, Bäume und Gärten rund um die Schule
- Bild wie in einem heutigen Spiel: fotografierte Materialien, vorberechnetes Raumlicht, Kontaktschatten, Spiegelungen, Belichtung, die sich wie ein Auge anpasst
- Menschen verschiedenen Alters mit Skelett, aufgenommenen Bewegungen und Mimik: Sie lächeln, lachen miteinander, trinken, schreiben, zeigen auf; Geschlecht und Alter der eigenen Figur wählt man vor dem ersten Start, alles Weitere im Figureneditor
- Figureneditor in fünf Reitern (Figur, Gesicht, Haare, Kleidung, Extras): 15 Frisuren, 7 Oberteile mit Mustern und Motiven, 5 Hosen und Röcke, Kopfbedeckungen, Brillen, Schmuck, Schals, 8 fertige Outfits, Zufall und Rückgängig; die Figur lässt sich dabei drehen
- Sportplätze neben der Schule nach echten Aufnahmen gestaltet
- 36 Aufgaben je Schulstufe in „Sieben Seiten“ und 12 im „Offenen Abend“, dazu eigenes Material der Lehrkräfte als Quest: Word, PDF, Excel oder Text einlesen, gestalten, als Link, QR-Code oder Datei weitergeben (ohne Konto, ohne Server)
- Die Spielfigur kann springen (auch weit), sich ducken und schleichen, rutschen, rollen, auf Tische, Kästen und Mauern steigen, an Boulderwand und Sprossenwand klettern, turnen, tanzen und gestikulieren; dazu ein Ball zum Prellen, Werfen, Zuspielen und Schießen. Übersicht im Spiel mit Taste G oder dem Männchen-Knopf
- 4 Minispiele: Freiwürfe, Uni-Runde, Klavier-Echo, Turnen im Takt
- 12 Fundstücke, 12 Wissenstafeln mit Lexikon
- Die Eule am Dach: antippen oder Taste U drücken und mit ihr über Schule, Sportplatz und Kleingärten fliegen, auf Laternen und Dächern sitzen, anderswo weitergehen
- Hintippen und hingehen, die ganze Schule von oben (Taste O), Links zu einzelnen Orten (`#ort=bibliothek`)
- Zweiter Besuch aus dem Zwischenspeicher, auch ohne Netz
- Karte mit Schnellreise, Kapselbuch, Wegweiser auf Wunsch (Taste H), Figureneditor, Fotomodus, Tages- und Jahreszeiten
- Deutsch und Englisch, Tastatur, Maus, Controller und Touch (fester Joystick unten rechts oder links), eigene Anordnung für das Handy im Hoch- und Querformat
- Rückmeldung bis zur einzelnen Lücke, Tippfehler kosten keinen Versuch, gelöste Stationen lassen sich ansehen und nochmal üben
- Barrierefreiheit: große Schrift, hoher Kontrast, weniger Bewegung, Aufgaben vorlesen (nur mit Stimmen, die am Gerät liegen), Hör-Aufgaben mit Text
- Spielstand mitnehmen: als Code oder Datei auf einem anderen Gerät weiterspielen
- [Quest-Werkstatt](https://bernhardgmeiner.github.io/schmelz-spiel/werkstatt.html) und Ergebnisseite für Lehrkräfte

**Erfunden:** Geschichte und Figuren. **Innenräume:** Der vordere Teil des Erdgeschoßes (Foyer, Buffet, Verteiler, Speisesaal, Bibliothek) folgt dem veröffentlichten Grundriss von GP Architekten, die Lage der vier Tore dem Einlassplan von 2021. Lage und Nummern der übrigen Räume, die Stiegen, der Lift und der Turnsaaltrakt folgen seit Version 3.36 den Korrekturen des Autors am Plan des Spiels; ihre Einrichtung ist nachempfunden. Farben, Möbel und Stimmung folgen Fotos aus dem Haus, die selbst nicht im Spiel sind. Das Gebäude außen folgt dem 3D-Modell, die Umgebung offenen Kartendaten.

## Lokal starten

```
cd game
npm install
npm run dev
```

Dann <http://localhost:5173> öffnen. Veröffentlichen: `npm run veroeffentlichen` (baut und lädt in den Zweig `gh-pages`).

Online: <https://bernhardgmeiner.github.io/schmelz-spiel/>

Ein bestimmtes Paket: `?paket=name`, ohne Angabe geht man frei herum. `abend` und `abenteuer` sind die beiden Abenteuer, die alten Beispielstationen liegen unter `?paket=demo`. Weitere Seiten: `werkstatt.html` (Quest aus eigenem Material bauen), `pruefung.html` (Ergebnisse aus den Abschlusscodes).

## Ordner

```
game/
  public/daten/aufgaben.csv     Aufgabentabelle
  public/daten/dialoge.csv      Dialoge
  public/daten/einstellungen.json  optional: Link zu einem Google Sheet
  public/medien/                Bilder, Audio, Video für Aufgaben; ein gleichnamiger Text (ton.wav, ton.txt) erscheint als „Text zum Hören“
  public/daten/umgebung.json, boden.jpg  Häuser, Wege, Bäume und Boden aus offenen Karten (`tools/karte.mjs`)
  public/stoffe/                Materialien (`werkzeuge/material/packe.cjs`)
  public/figuren/               Körper, Frisuren, Bewegungen (`werkzeuge/figuren/alle.sh`, braucht Blender)
  public/figuren/koennen.glb    Bewegungen nur für die Spielfigur (`node werkzeuge/figuren/koennen.mjs`)
  public/licht/                 vorberechnetes Raumlicht (`npm run licht`, nach Umbauten im Haus neu rechnen)
  src/main.ts                   Start, Schleife, Verbindung aller Teile
  src/kern/                     Bildtakt, Pforte vor der Grafikkarte, Kamerafahrt, Zwischenspeicher
  tools/bau.mjs, sw-vorlage.js  Zusätze beim Bauen: Physik als eigene Datei, `sw.js` für den zweiten Besuch
  src/welt/                     Gebäude, Räume, Umgebung, Himmel, Figuren
  src/spiel/                    Orte, Geschichte, Stationen, Minispiele, Lexikon
  src/aufgaben/                 Tabelle und eingefügten Text lesen, Quests packen, Aufgaben anzeigen und prüfen
  src/werkstatt/                Quest-Werkstatt für Lehrkräfte
  src/ui/                       Fenster, Karte, Journal, Menü, Fotomodus
  vorschau.html                 nur für die Entwicklung: Welt ohne Spiel ansehen
werkzeuge/modell/               3D-Modell des Gebäudes (nur Vorlage, wird nicht geladen)
grg15-spiel-handoff/            Originalmodell, Texturen, Vorschaubilder
```

## Credits

Schriften: Bricolage Grotesque und Atkinson Hyperlegible (SIL Open Font License), im Spiel enthalten. Schritte, Stimmengewirr, Ball und Krähen sind CC0-Aufnahmen von freesound.org (Liste in `game/public/ton/QUELLEN.md`), Musik und kleine Geräusche erzeugt das Spiel selbst.

Materialien und Topfpflanzen: [Poly Haven](https://polyhaven.com) und [ambientCG](https://ambientcg.com). Figuren: [MakeHuman](http://www.makehumancommunity.org), gebaut mit Blender und MPFB. Bewegungen: Universal Animation Library von [Quaternius](https://quaternius.com). Alles CC0. Gehen, Laufen, Stehen und Reden: Bewegungsaufnahmen aus [100STYLE](https://doi.org/10.5281/zenodo.8127870) (Ian Mason, Sebastian Starke, Taku Komura 2022, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), auf unser Skelett übertragen und zu Schleifen geschnitten) und aus der [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu) (gefördert von der NSF, EIA-0196217; BVH-Fassung von Bruce Hahne).

Kartendaten: © OpenStreetMap-Mitwirkende (ODbL), Datenquelle: Stadt Wien – data.wien.gv.at, basemap.at (CC BY 4.0).

3D-Modell „Grg15 Auf der Schmelz“ aus 3D Warehouse, Weiterverwendung mit Erlaubnis des Erstellers.
