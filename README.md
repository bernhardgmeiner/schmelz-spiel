# Schmelz-Spiel

3D-Lernspiel im GRG 15 Auf der Schmelz: frei begehbare Schule mit Stationen, deren Aufgaben Lehrer:innen selbst in eine Tabelle schreiben. Browserspiel (Three.js, TypeScript, Vite, Rapier), läuft auf PC, Tablet und Handy.

| Dokument | Inhalt |
|---|---|
| [GAME-DESIGN.md](GAME-DESIGN.md) | Spielidee, Ablauf, Aufgabentypen, Technik (freigegeben) |
| [ASSET-PLAN.md](ASSET-PLAN.md) | welche Fotos, Pläne und Daten in welcher Form (freigegeben) |
| [AUFGABEN-ANLEITUNG.md](AUFGABEN-ANLEITUNG.md) | wie man Aufgaben und Pakete anlegt |
| [HANDOFF.md](HANDOFF.md) | Ausgangslage und 3D-Modell |

## Stand: Version 2.0 (24.12.2026)

**Das Abenteuer** (Start ohne Paket): Auf dem Schuldach steht seit 1973 eine Zeitkapsel. Wer in sieben Bereichen je drei Stationen löst und mit der Person dort redet, bekommt ein Siegel. Mit allen sieben geht die Kapsel auf.

- 14 Orte: Vorplatz, Atrium, Bibliothek, Klassenzimmer, Labor, Musiksaal, Südgang, Turnsaal, Schulgarten, Galerie, Dachgarten, Universität Schmelz, Kleingärten, Hartplatz
- Drei Stockwerke: Erdgeschoß rund ums Atrium, 1. Stock mit Galerie, Sekretariat, Direktion und Lehrer:innenzimmer, 2. Stock mit Klassen rund ums Dach
- Umgebung aus amtlichen Karten: echte Häuser, Wege, Bäume und Gärten rund um die Schule
- Vorberechnetes Raumlicht, Materialien, Spiegelungen und Figuren entstehen ganz aus Code, ohne gekaufte Modelle
- 38 Aufgaben aus vielen Fächern, dazu eigene Pakete der Lehrkräfte über `?paket=name`
- 5 Minispiele: Freiwürfe, Uni-Runde, Krähenflug, Klavier-Echo, Blitzquiz
- 30 Kipferl, 12 Wissenstafeln mit Lexikon, Ränge, Abzeichen, Hüte
- Karte mit Schnellreise, Journal, Figureneditor, Fotomodus, Tages- und Jahreszeiten
- Deutsch und Englisch, Tastatur, Maus und Touch, Schriftgröße, weniger Bewegung
- [Aufgaben-Werkstatt](https://bernhardgmeiner.github.io/schmelz-spiel/werkstatt.html) und Prüfseite für Lehrkräfte

**Erfunden:** Geschichte, Figuren und alle Innenräume. Die Räume sind absichtlich nicht der echte Plan der Schule; Farben, Möbel und Stimmung folgen Fotos aus dem Haus, die selbst nicht im Spiel sind. Das Gebäude außen folgt dem 3D-Modell, die Umgebung offenen Kartendaten.

## Lokal starten

```
cd game
npm install
npm run dev
```

Dann <http://localhost:5173> öffnen. Veröffentlichen: `npm run veroeffentlichen` (baut und lädt in den Zweig `gh-pages`).

Online: <https://bernhardgmeiner.github.io/schmelz-spiel/>

Ein bestimmtes Paket: `?paket=name`, ohne Angabe läuft das Abenteuer (`abenteuer`), die alten Beispielstationen liegen unter `?paket=demo`. Weitere Seiten: `werkstatt.html` (Aufgaben schreiben), `pruefung.html` (Codes prüfen).

## Ordner

```
game/
  public/daten/aufgaben.csv     Aufgabentabelle
  public/daten/dialoge.csv      Dialoge
  public/daten/einstellungen.json  optional: Link zu einem Google Sheet
  public/medien/                Bilder, Audio, Video für Aufgaben
  public/daten/umgebung.json, boden.jpg  Häuser, Wege, Bäume und Boden aus offenen Karten (`tools/karte.mjs`)
  public/licht/                 vorberechnetes Raumlicht (`npm run licht`, nach Umbauten im Haus neu rechnen)
  src/main.ts                   Start, Schleife, Verbindung aller Teile
  src/welt/                     Gebäude, Räume, Umgebung, Himmel, Figuren
  src/spiel/                    Orte, Geschichte, Stationen, Minispiele, Lexikon
  src/aufgaben/                 Tabelle lesen, Aufgaben anzeigen und prüfen
  src/ui/                       Fenster, Karte, Journal, Menü, Fotomodus
  vorschau.html                 nur für die Entwicklung: Welt ohne Spiel ansehen
werkzeuge/modell/               3D-Modell des Gebäudes (nur Vorlage, wird nicht geladen)
grg15-spiel-handoff/            Originalmodell, Texturen, Vorschaubilder
```

## Credits

Schriften: Bricolage Grotesque und Atkinson Hyperlegible (SIL Open Font License), im Spiel enthalten. Musik und Geräusche erzeugt das Spiel selbst.

Kartendaten: © OpenStreetMap-Mitwirkende (ODbL), Datenquelle: Stadt Wien – data.wien.gv.at, basemap.at (CC BY 4.0).

3D-Modell „Grg15 Auf der Schmelz“ aus 3D Warehouse, Weiterverwendung mit Erlaubnis des Erstellers.
