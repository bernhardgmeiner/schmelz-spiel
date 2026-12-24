# Schmelz-Spiel

3D-Lernspiel im GRG 15 Auf der Schmelz: frei begehbare Schule mit Stationen, deren Aufgaben Lehrer:innen selbst in eine Tabelle schreiben. Browserspiel (Three.js, TypeScript, Vite, Rapier), läuft auf PC, Tablet und Handy.

| Dokument | Inhalt |
|---|---|
| [GAME-DESIGN.md](GAME-DESIGN.md) | Spielidee, Ablauf, Aufgabentypen, Technik (freigegeben) |
| [ASSET-PLAN.md](ASSET-PLAN.md) | welche Fotos, Pläne und Daten in welcher Form (freigegeben) |
| [AUFGABEN-ANLEITUNG.md](AUFGABEN-ANLEITUNG.md) | wie man Aufgaben und Pakete anlegt |
| [HANDOFF.md](HANDOFF.md) | Ausgangslage und 3D-Modell |

## Stand: Version 1.0 (24.12.2026)

**Das Abenteuer** (Start ohne Paket): Auf dem Schuldach steht seit 1973 eine Zeitkapsel. Wer in sieben Bereichen je drei Stationen löst und mit der Person dort redet, bekommt ein Siegel. Mit allen sieben geht die Kapsel auf.

- 14 Orte: Vorplatz, Atrium, Bibliothek, Klassenzimmer, Labor, Musiksaal, Nordgang, Turnsaal, Schulgarten, Galerie, Dachgarten, Stadion, Kleingärten, Hartplatz
- 38 Aufgaben aus vielen Fächern, dazu eigene Pakete der Lehrkräfte über `?paket=name`
- 5 Minispiele: Freiwürfe, Stadionrunde, Krähenflug, Klavier-Echo, Blitzquiz
- 30 Kipferl, 12 Wissenstafeln mit Lexikon, Ränge, Abzeichen, Hüte
- Karte mit Schnellreise, Journal, Figureneditor, Fotomodus, Tages- und Jahreszeiten
- Deutsch und Englisch, Tastatur, Maus und Touch, Schriftgröße, weniger Bewegung
- [Aufgaben-Werkstatt](https://bernhardgmeiner.github.io/schmelz-spiel/werkstatt.html) und Prüfseite für Lehrkräfte

**Erfunden:** Geschichte, Figuren und alle Innenräume. Die Räume sind absichtlich nicht der echte Plan der Schule. Das Gebäude außen folgt dem 3D-Modell, die Umgebung den Luftbildern in groben Maßen.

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
  public/modell/                3D-Modell des Gebäudes
  src/main.ts                   Start, Schleife, Verbindung aller Teile
  src/welt/                     Gebäude, Räume, Umgebung, Himmel, Figuren
  src/spiel/                    Orte, Geschichte, Stationen, Minispiele, Lexikon
  src/aufgaben/                 Tabelle lesen, Aufgaben anzeigen und prüfen
  src/ui/                       Fenster, Karte, Journal, Menü, Fotomodus
  vorschau.html                 nur für die Entwicklung: Welt ohne Spiel ansehen
grg15-spiel-handoff/            Originalmodell, Texturen, Vorschaubilder
```

## Credits

Schriften: Bricolage Grotesque und Atkinson Hyperlegible (SIL Open Font License), im Spiel enthalten. Musik und Geräusche erzeugt das Spiel selbst.

3D-Modell „Grg15 Auf der Schmelz“ aus 3D Warehouse, Weiterverwendung mit Erlaubnis des Erstellers.
