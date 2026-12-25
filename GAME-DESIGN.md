# Game-Design-Dokument: Schmelz-Spiel (Arbeitstitel)

Stand: 18. November 2026 · Entwurf 1, zur Freigabe durch Bernhard
Grundlage: Interview in Phase 1 (7 Runden) und HANDOFF.md

## 1. Spielidee in einem Satz

Eine frei begehbare 3D-Version des GRG 15 Auf der Schmelz, in der überall Stationen mit Aufgaben aus allen Fächern stehen. Lehrer:innen schreiben die Aufgaben selbst in eine Tabelle und schicken ihrer Klasse einen Link zu einem Aufgabenpaket.

Das Spiel ist damit weniger ein fertiges Abenteuer als eine **Lernlandschaft mit Aufgabenmaschine**: Die Schule ist die Welt, die Inhalte kommen von den Kolleg:innen.

## 2. Zielgruppe und Einsatz

| | |
|---|---|
| Spieler:innen | Unterstufe (10 bis 14 Jahre) und Oberstufe (14 bis 18 Jahre); das Abenteuer hat für beide eigene Aufgaben |
| Fächer | alle; zuerst Englisch und GWB als Beispielinhalte |
| Spielsprache (Oberfläche) | Deutsch und Englisch, umschaltbar |
| Sprache der Aufgaben | jede Unterrichtssprache, so wie die Lehrkraft sie in die Tabelle schreibt |
| Einsatz | gemeinsam im Unterricht und frei im Netz (zu Hause) |
| Spieldauer | mehrere Stunden insgesamt, verteilt auf Sitzungen; Speicherstand im Browser |
| Spielmodus | Einzelspiel; die Klasse spielt parallel, jede:r für sich |

## 3. Spielablauf

1. **Start:** Die Schüler:in öffnet den Link der Lehrkraft, z. B. `…/?paket=6b-englisch-unit3`. Ohne Paket startet ein freies Spiel mit Demo-Stationen.
2. **Kurzer Einstieg:** Sprache wählen, Steuerung erklärt in drei Bildschirmen, Figur steht vor dem Haupteingang.
3. **Erkunden:** frei durch Gelände und Gebäude laufen. Stationen sind schon von weitem als leuchtende Markierung zu sehen. Eine Übersichtskarte (Taste M / Kartensymbol) zeigt, welche Stationen offen und welche gelöst sind.
4. **Station lösen:** hingehen, Aufgabe öffnet sich als Fenster über der Welt. Sofortiges Feedback (richtig / falsch / Hinweis). Pro Aufgabe sind mehrere Versuche erlaubt; weniger Versuche bringen mehr Punkte.
5. **Fortschritt:** Punkte und Abzeichen (z. B. pro Fach, pro Gebäudeteil, für alle Stationen eines Pakets). Alle Bereiche sind von Anfang an offen.
6. **Abschluss:** Wenn das Paket fertig ist (oder jederzeit auf Wunsch), zeigt das Spiel einen **Abschlusscode** mit Zusammenfassung. Die Schüler:in gibt ihn ab, z. B. als Screenshot oder Text in Teams.

## 4. Aufgaben

### 4.1 Aufgabentypen (alle automatisch prüfbar)

| Typ | Beispiel | Fach-Beispiele |
|---|---|---|
| Multiple Choice (eine oder mehrere richtig) | „Which statement is true according to the text?“ | alle |
| Lückentext (Eingabe oder Auswahl) | Verbformen, Fachbegriffe | Sprachen, Bio, Chemie |
| Zuordnen | Begriffe ↔ Definitionen, Länder ↔ Hauptstädte | alle |
| Reihenfolge | Ereignisse, Prozessschritte, Sätze eines Absatzes | Geschichte, Bio, Sprachen |
| Zahl | Rechenergebnis, Schätzung mit Toleranz | Mathe, Physik, GWB |
| Auf Bild/Karte klicken | Ort auf einer Karte, Teil einer Abbildung | GWB, Bio, Physik |
| Wahr/Falsch | schnelle Prüfungsfragen | alle |
| Dialog mit Figur | Gespräch mit Antwortauswahl, auch verzweigt | Sprachen, Ethik, Berufsorientierung |

Jede Aufgabe kann **Bild, Audio oder Video** enthalten (Lese- und Hörverstehen, Diagramme, Karten). Video als eigene Datei, nicht über YouTube (Datenschutz, Tracking).

Offene Antworten (Freitext) und KI-Bewertung gibt es bewusst nicht.

### 4.2 Die Aufgabentabelle

Kolleg:innen tragen Aufgaben in eine **Tabellenvorlage** ein (Google Sheet oder Excel), eine Zeile pro Aufgabe. Ein erster Entwurf der Spalten:

| Spalte | Bedeutung | Beispiel |
|---|---|---|
| `id` | eindeutige Kennung | `en-6b-u3-01` |
| `paket` | zu welchen Paketen die Aufgabe gehört (mehrere mit Komma) | `6b-englisch-unit3` |
| `fach` | Fach | Englisch |
| `sprache` | Sprache der Aufgabe | en |
| `typ` | Aufgabentyp aus 4.1 | multiple_choice |
| `ort` | Stationsplatz (leer = Spiel wählt einen freien) | `eg-aula-2` |
| `figur` | erfundene Figur, die die Aufgabe stellt (optional) | Frau Novak |
| `frage` | Aufgabentext | Read the notice. Where …? |
| `antworten` | Antwortmöglichkeiten, mit `|` getrennt | Gym | Library | Cafeteria |
| `richtig` | richtige Antwort(en) | Library |
| `medien` | Dateiname von Bild, Audio, Video | `notice-library.jpg` |
| `hinweis` | Tipp nach einem Fehlversuch | Look at the second paragraph. |
| `punkte` | Punkte bei Lösung im ersten Versuch | 10 |

Verzweigte Dialoge passen schlecht in eine einzelne Zeile. Dafür gibt es ein eigenes Tabellenblatt „Dialoge“ (eine Zeile pro Gesprächsschritt). Die genaue Form lege ich im Prototyp fest.

**Empfehlung zur Anbindung:** Das Google Sheet wird „im Web veröffentlicht“ (als CSV), das Spiel lädt es beim Start. Dann sind Änderungen der Kolleg:innen sofort im Spiel, ohne dass jemand am Code etwas tun muss. Als Sicherung liegt eine Kopie im Repository. Im Sheet stehen nur Aufgaben, keine Daten über Schüler:innen.

### 4.3 Stationsplätze

Die Welt hat viele vorbereitete **Stationsplätze** mit festen Namen (`eg-aula-1`, `hof-nord-3`, `og1-gang-west-2` …). Eine Aufgabe kann einen Platz nennen; ohne Angabe verteilt das Spiel die Aufgaben eines Pakets auf freie Plätze. Damit sind Aufgaben an echte Orte gebunden, aber inhaltlich frei verteilt, so wie du es willst.

### 4.4 Abschlusscode

Der Code enthält Paket, gelöste Aufgaben, Punkte, Datum und eine Prüfsumme, die einfaches Fälschen erschwert (aber nicht unmöglich macht; für eine Übung reicht das). Dazu eine lesbare Zusammenfassung. Ob ein Name oder Kürzel hineinkommt, tippt die Schüler:in selbst ein; gespeichert wird er nur im eigenen Browser. Eine kleine Prüfseite für Lehrer:innen entschlüsselt die Codes.

## 5. Welt und Räume

- **Außengelände:** Schulgrundstück mit Schulhof und Vorplatz bis zur Straße samt Gehsteigen. Nachbarhäuser als einfache graue Blöcke im Hintergrund. Gelände und Grundriss nach Orthofoto (offene Daten).
- **Gebäude außen:** das vorhandene Modell als Basis, im Low-Poly-Stil nachgefärbt, Haupteingang und weitere Eingänge geöffnet.
- **Gebäude innen:** am Ende **das ganze Haus**, gebaut aus den Fluchtwegplänen: Wände hochgezogen, Türen ausgeschnitten, Räume mit Standardmöbeln (Tische, Tafel, Kästen) bestückt. Besondere Räume (Aula, Glasdach-Halle, Turnsaal, Bibliothek, Fachsäle) bekommen eigene Einrichtung und Fotos an den Wänden.
- **Ausbaustufen:** Prototyp (Aula) → Erdgeschoss → weitere Geschosse, eines nach dem anderen.
- **Stil:** stilisiert, Low-Poly, flache Farben, weiches Licht. Echte Fotos erscheinen als Bilder in Aufgaben und als „Plakate“ an Wänden, nicht als Fassadentextur. Tageszeit fix (heller Vormittag), kein Wetter.

## 6. Figuren

Nur **erfundene Figuren** (Lehrer:innen, Schüler:innen, Schulwart:in, Besucher:innen) mit Namen und einem einfachen Low-Poly-Aussehen. Kolleg:innen können sie in der Tabelle als Fragesteller:innen ihrer Aufgaben einsetzen. Keine echten Personen, keine Fotos von Personen.

Die eigene Spielfigur: einfache Low-Poly-Figur, ein paar Farb- und Frisur-Varianten zur Auswahl.

## 7. Steuerung und Plattform

- **Perspektive:** Schulterblick (Third Person), Kamera weicht Wänden aus.
- **Laptop/PC:** WASD oder Pfeiltasten zum Gehen, Maus zum Umsehen, E oder Klick zum Interagieren, M für die Karte.
- **Tablet/Handy:** virtueller Joystick links, Wischen rechts zum Umsehen, Tipp-Knopf zum Interagieren. Aufgaben-Fenster funktionieren im Hoch- und Querformat.
- **Leistung:** muss auf schwachen Schul-Laptops und älteren iPads flüssig laufen. Deshalb Low-Poly, wenige Lichter, Räume werden nur geladen, wenn man in der Nähe ist.
- **Ohne Installation** im Browser; Internet beim Start nötig (für das Aufgaben-Sheet).

## 8. Technik

| Bereich | Wahl |
|---|---|
| 3D | Three.js |
| Sprache, Build | TypeScript, Vite |
| Physik, Kollision | Rapier (eigene, vereinfachte Collider-Boxen) |
| Aufgaben | veröffentlichtes Google Sheet (CSV), Kopie im Repository |
| Medien | Ordner im Repository (Bilder, MP3, kurze MP4) |
| Speicherstand | lokal im Browser (localStorage), keine Konten, kein Server |
| Texte der Oberfläche | eine Sprachdatei pro Sprache (DE, EN) |
| Hosting | GitHub Pages, Repository auf Bernhards GitHub-Konto |

Bernhard pflegt Inhalte (Tabelle, Fotos, Pläne); Code-Änderungen machen wir gemeinsam. Datenschutz: Das Spiel sammelt keine Daten von Schüler:innen und setzt keine Tracker oder externen Schriftarten ein.

## 9. Umfang des ersten Prototyps (vertical slice)

1. Stück Außengelände vor dem Haupteingang bis zur Straße, das Gebäude im Low-Poly-Stil.
2. Begehbarer Haupteingang.
3. Eingangshalle/Aula innen, eingerichtet nach Plan und Fotos.
4. Drei bis fünf Stationen mit mindestens drei Aufgabentypen (Multiple Choice mit Bild, Lückentext, Hörverstehen mit Audio), dazu ein kurzer Dialog mit einer Figur.
5. Aufgaben aus einer Beispieltabelle, ein Paket per Link.
6. Punkte, ein Abzeichen, Speicherstand, Abschlusscode samt Prüfseite.
7. Oberfläche Deutsch/Englisch.
8. Steuerung mit Tastatur/Maus und Touch.
9. Online auf GitHub Pages.

Nicht im Prototyp: weitere Geschosse, Karte, Figurenauswahl, Video.

## 10. Offene Punkte

- **Nordrichtung und Lageplan:** nach Bernhards Luftbildern (18.11.2026) geklärt, unter der Annahme, dass die Senkrechtaufnahmen genordet sind: Der Haupteingang schaut nach Süden (−z im Modell), der Turnsaal-Trakt liegt im Norden (+z), +x ist Westen. Umgebung danach angelegt (Stadion im Süden, Hartplatz im Osten, Kleingärten im Westen, Hauptstraße im Nordosten, USZ im Südosten). Genaue Maße kommen später aus dem Orthofoto der Stadt Wien.
- **Berichtigt mit Version 2.0:** Laut OpenStreetMap und Stadt Wien schaut der Haupteingang nach Norden (−z), der Turnsaal-Trakt liegt im Süden (+z), +x ist Osten. Die Universität Schmelz liegt im Norden. Umgebung jetzt aus Kartendaten (`tools/karte.mjs`).
- **Name im Abschlusscode:** ja oder nein? Mein Vorschlag: freiwilliges Kürzel.
- **Google Sheet oder Excel:** Google Sheet empfehle ich wegen der Live-Anbindung. Geht das an deiner Schule, oder ist Microsoft 365 Pflicht? (Dann: Excel-Vorlage und CSV-Export ins Repository.)
- **Ton:** Hintergrundgeräusche und Musik ja oder nein?
- **Barrierefreiheit:** Schriftgröße, Kontraste, Untertitel für Audio. Ich plane Grundlagen von Anfang an mit.
- **Credits:** Ersteller:in des 3D-Modells fragen, ob und wie genannt; Namensnennung für offene Geodaten.
- **Titel des Spiels.**


## 11. Ausbau 1.0 (24. Dezember 2026)

Die Abschnitte oben sind das freigegebene Konzept. Der Ausbau hält sich daran und ergänzt Folgendes:

- **Geschichte als Standard:** Ohne Paket startet „Das Rätsel der Zeitkapsel“. Pakete der Lehrkräfte bleiben die freie Lernlandschaft ohne Geschichte.
- **Innenräume erfunden:** Statt des ganzen Hauses nach Fluchtwegplänen gibt es ausgewählte, frei erfundene Räume. Das Spiel ist öffentlich, ein echter Plan der Schule gehört deshalb nicht hinein.
- **Mehr zu tun:** Minispiele, Kipferl, Wissenstafeln, Ränge, Fotomodus.
- **Tages- und Jahreszeiten:** abweichend von „Tageszeit fix, kein Wetter“. Standard ist der Tag, die Jahreszeit folgt dem Datum, beides ist einstellbar.
- **Aufgaben-Werkstatt:** Lehrkräfte brauchen die Rohtabelle nicht mehr anzugreifen.
- **Ton:** Musik und Geräusche entstehen im Browser, getrennt regelbar.
- **Ideen von Tiny Wien** (tinyvienna.at): verkleinerte Welt zum Herumgehen, kurze Wege, Sammeln, Schnellreise. Übernommen sind nur Ideen, kein Code und keine Dateien.

## 12. Umbau 3.0

Auslöser war Bernhards Urteil über 2.0: zu schlecht und zu verspielt. Leitlinien seither:

- **Glaubhaft statt niedlich:** echte Materialien, ruhige Farben, Menschen statt Puppen. Keine Hüte, Ränge, Kipferl und kein Konfetti mehr.
- **Ruhiger Bildschirm:** Schulterkamera, nur ein Ziel, Hilfe auf Wunsch (Taste H), Weiterspielen am letzten Ort.
- **Eine Geschichte mit Gewicht:** „Sieben Seiten“, mit Antworten zur Auswahl und einem Ende, das man selbst bestimmt.
- **Schärfe vor Bildrate:** Die Automatik hält etwa 30 Bilder pro Sekunde und rechnet erst dann kleiner.
- **Aufgaben, Tabelle, Codes und Prüfseite** sind unverändert; alte Codes und Pakete gelten weiter.

## Umbau 3.1 (Dezember 2026)

- **Bildrate:** Am PC startet das Spiel auf „hoch“ und wechselt selbst auf „mittel“, wenn der Rechner es nicht schafft. Unsichtbares kostet nichts (`welt/matrizen.ts`), die Zeichenfläche ist auf großen Schirmen begrenzt.
- **Handy:** Der Joystick steht fest in der Ecke, damit der Daumen die Figur nicht verdeckt. Der Rest des Bildes dreht den Blick.
- **Räume und Raumplan** bleiben erfunden, bis Aufnahmen aus dem Haus vorliegen.

## Geschichte 3.1

- **Anfang:** Die erste Station steht neben Frau Brandl, der Wegweiser zeigt von selbst, bis das Deckblatt beisammen ist. Ist das Deckblatt ganz, erklärt sie Siegel und Leute und schickt zu Ms Novak.
- **Schluss:** Texte in `spiel/schluss.ts`, Modelle der Dinge in `spiel/kapsel.ts`, Ablauf in `Geschichte.finale()`. Zu zweit packt Frau Brandl aus und liest dir vor; mit allen nimmt jede Person ihr Ding selbst und antwortet auf die Seite; macht sie selbst auf, liest sie zuerst und schreibt etwas dazu.
- **Danach** reden alle anders, je nach Weg (`NACHHER`). `stand.finale` merkt sich den Abschnitt für ein Neuladen.
- **Sichtbar danach:** Die Dinge liegen in den Räumen (`spiel/nachlass.ts`), passend zum gewählten Weg. Wer noch etwas zu erzählen hat, ruft (`stand.nachher`).
- **Papierstreifen:** Jede gelöste Station zeigt ihren Satz sofort im Bild, das Ziel zählt „1 von 3“.

## Eigenes Material als Quest (Dezember 2026)

- **Quest:** Titel, Begrüßung, Schlusssatz und 1 bis 40 Aufgaben einer Lehrperson, mit der Geschichte „Sieben Seiten“ oder nur als Stationen. Das eingebaute Abenteuer bleibt unverändert.
- **Geschichte ohne feste Stationszahl:** nötig sind je Raum min(3, vorhandene Stationen). Räume ohne Station gehen im Gespräch weiter. Minispiele ersetzen bei Quests keine Aufgabe.
- **Weitergabe ohne Server:** Link `#q1-<gepackt>-<Prüfsumme>`, Datei `.json` oder veröffentlichtes Google Sheet. Die Kennung der Quest trennt Spielstände (`schmelz:v1:q-…`, `schmelz:v2:spiel:q-…`) und steht im Abschlusscode.
- **Fremdes Material ist unvertrauenswürdig:** nur Text, nie HTML; Bilder eingebettet oder https; Grenzen für Menge und Größe auch beim Entpacken (`src/aufgaben/quest.ts`, `packen.ts`).
- **Reihenfolge der Felder** im Link und in `TYPEN` nie ändern, nur hinten ergänzen. Sonst werden verteilte Links unlesbar.
