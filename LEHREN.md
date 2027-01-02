# Lehren aus dem Bau

Was beim Weiterbauen Zeit spart. Neues bitte ergänzen, jeweils mit Grund.

## Arbeitsweise
- Wer etwas baut, beurteilt es nicht selbst. Ein unabhängiger Prüfer sieht Dinge, die niemand mehr bemerkt (3.4: ein Heizkörper und eine Sessellehne ragten seit 3.3 durch die Fassade).
- Ein Vergleichsbild zählt erst, wenn `git status` die Änderung zeigt. Einmal waren „vorher“ und „nachher“ derselbe Stand.
- Bei mehreren Umbauten gleichzeitig: je Datei ein Zuständiger, eigene Arbeitskopie, kleine Einschübe in `main.ts`, `i18n.ts` und `stil.css`.
- `sed -i` stellt CRLF-Dateien auf LF um. Änderungen über ein Skript machen, das Zeilenenden erhält.

## Messen und Prüfen
- Bildraten am Mini-PC schwanken stark. Alt und neu im selben Browser abwechselnd messen, erst wenn alle Figuren geladen sind; Median und Minimum vergleichen.
- Prüfskripte brauchen die Umgebungsvariable `URL`.
- Nach Codeänderungen liefert `import()` im Testbrowser oft eine zweite, alte Kopie des Spielstands. Besser `spiel.stand` verwenden.
- Ändern sich Möbel, Wände oder Türen: `tools/wege-test.mjs` und das Licht (`tools/licht.mjs`) neu laufen lassen. Währenddessen keine Quelldatei ändern, sonst lädt die Seite neu.

## Welt und Grafik
- Abnutzung (Regenfahnen, Sockelschmutz, ungleiche Platten, zertretener Schnee) macht mehr aus als feinere Modelle.
- Winter muss überall Winter sein: Schnee nur auf der Wiese wirkt falsch.
- Dünne Zweige mit fester Alphaschwelle werden zu Krümeln oder schwarzem Laub. Seit 3.43 sind kahle Zweige durchscheinend (`schleier` in `baeume.ts`): kein Tiefeneintrag, gezeichnet vor allem Glas. Streuen und zeitlich mitteln rauschte bei Bewegung.
- Nach `packe.cjs` immer `klein.cjs` laufen lassen, sonst sind die kleinen Materialbilder veraltet.
- An schrägen Wänden ragen achsparallele Möbel durch die Mauer. Von außen nachsehen.
- Weißes Papier verschwindet auf heller Wand, es braucht Schattenrand oder farbigen Karton.
- Fehler an Gesichtern zuerst an den Eckpunkten und Gewichten suchen, dann an den Farben.

- Scans (Poly Haven, CC0) passen ohne eigene Bilder ins Raumlicht, wenn ihre Farbe in die Eckpunkte wandert (`werkzeuge/scans/pflanzen.mjs`). Vorher auf fremde Schrift und Markennamen schauen.
- Töne: Aufnahmen statt erzeugtem Rauschen (`werkzeuge/ton/bau.cjs`). Pegel und Nähte messen, anhören muss ein Mensch.
- Laut Bernhard (26.12.2026): Die Boulderwand hängt am hinteren Westgiebel, die türkise Blechhütte am Sportplatz gibt es nicht mehr.
- Regeln für Grafik, Ton und Spielgefühl: github.com/Serion89/gamedev, vor allem die Liste „Hard eye“.

## Führung, Spielstand, Oberfläche
- Der Zielpfeil folgt einem Wegenetz (`spiel/wege.ts`). Luftlinie zeigt durch Wände.
- Nach dem Aufbau zuerst die Weltmatrix aktualisieren: Kollisionskörper versteckter Figuren standen sonst am Nullpunkt, mitten im Haupteingang.
- Im Mitnahme-Code haben alle Werte feste Bitbreiten. Neues nur ganz hinten anhängen.
- Im Rundgang („Nur umschauen“) ist der Spielstand leer und wird nicht gespeichert.
- Ein neues Feld in den Fensteroptionen muss auch in den Fensterstapel.
- Schrift in SVG-Plänen aus der Bildschirmgröße berechnen, nicht aus Karteneinheiten.
- Vor neuen Schlüsseln in `i18n.ts` nach dem Namen suchen.

## Bewegungen der Spielfigur
- Neue Bewegung: in `werkzeuge/figuren/koennen.mjs` bauen, in `spiel/koennen.ts` in die Liste eintragen, dann im Bild ansehen. Haltungen, die in Zahlen stimmen, sehen oft falsch aus.
- Jeden Eintrag der Liste wirklich auslösen und prüfen, ob sich etwas tut. „Hinlegen“ hat keine eigene Bewegung und blieb darum zuerst wirkungslos.
- Auch in der Stufe „Niedrig“ braucht die Spielfigur den neuen Körper, sonst fehlen fast alle Bewegungen.
- Zufallsläufe mit allen Manövern nur an Reisepunkten beginnen. Punkte vor Möbeln liegen teils hinter der Wand, dort fällt man durch.
- Kurze Tipper (Sprung, Ball) merken, bis das nächste Bild sie abholt.

## Echte Bewegungsaufnahmen
- Quellen: 100STYLE (Stile, Stehen; im Studio langsam, um 0,9 m/s) und CMU (normales Gehen 1,1 bis 1,6 m/s, Laufen). `werkzeuge/figuren/aufnahmen.mjs` sucht die beste Schleife selbst und meldet den Fehler zwischen Anfang und Ende. Unter 0,08 sieht man nichts.
- Bezug ist die T-Haltung der Aufnahme (100STYLE: Drehung null, CMU: erstes Bild), nie die Haltung unserer Figur.
- Jede Gangart als Filmstreifen ansehen. „Hände in den Taschen“, „fröhlich“ und „federnd“ sahen an unseren Figuren falsch aus.
- Alle Gangarten beginnen in derselben Schrittlage (linker Fuß zieht am rechten vorbei), sonst stolpert das Mischen.
- Gelenke, die nachschwingen (Zopf, Rucksack), vor dem Zusammenfügen der Netze einbauen, sonst fehlen die Gewichte in der Fassung mit Rucksack.
- Während Prüfungen am Entwicklungsserver laufen, keine Quelldatei ändern: Die Seite lädt mitten im Test neu.
- Türkises Glas über dem Eingang ist Absicht (Foto).

## Sitzen, Mimik, Hände (3.8)
- Der Mischer schreibt Knochen mit ruhiger Spur nicht jedes Bild neu. Wer danach dreht, summiert: Grundhaltung und letztes Ergebnis merken (`vonGrund`).
- `smoothstep` mit vertauschten Grenzen kehrt nichts um. `1 - smoothstep(...)` schreiben.
- Gewichte sind ganze Zahlen von 0 bis 255. Fehlt in der Summe eins, rutscht der Punkt um 6 mm (Riss in der Unterlippe). `ganzeSumme` nach jedem Umverteilen.
- Neue Gelenke am Kopf (Mundwinkel, Brauen) auch in `kopfform` als Kopf zählen, sonst passen die Gesichter nicht mehr zu den Augen.
- Luftwiderstand gegen die Geschwindigkeit der Aufhängung rechnen, sonst weht Haar schon beim Gehen waagrecht.
- Neue Tische über `tisch()` bauen: Nur dann wissen Sitzende, wo die Platte ist.
- Ein `//` in einer Shaderzeile verschluckt den Rest der Zeile, und das Haus ist schwarz.
- Leute erscheinen nur zur Pause: im Test `spiel.takt.fest = true; spiel.takt.phase = 'pause'`.

## Draußen: Hecken, Hütten, Winter (3.9)
- Kleinteile im Freien nur in der nahen Fassung bauen (`nah: true`, grobe Fassung für die Ferne). Ohne das kosteten Hecken und Hütten auf dem Mini-PC bis zu 20 ms je Bild, damit rund 5 ms.
- Runde Kanten brauchen eigene Bildkoordinaten entlang des Umfangs (`uv` in `BauOpt`). Das Weltraster verschmiert bei 45 Grad.
- Das Alter eines Teilchens begrenzen, bevor es in eine Potenz geht: `(1 - a / 1.7) ** 1.5` wird knapp nach dem Ende NaN, und das Nachbild macht daraus schwarze Kästen.
- Fußspuren und Schneegeräusch fragen dieselbe Bodenmaske (`aufWiese`).
- „0 Fehler“ heißt nichts, wenn der Test nichts gefunden hat. `klein.cjs` braucht die Teile `0 .5` und `.5 1`, und nach Änderungen an Quelldateien einen neu gestarteten Entwicklungsserver, sonst ist die Ortsliste leer.

## Häuser, Haar, Losgehen (3.10)
- Eingebackenes Licht im Haarbild sieht im Spiel wie Schmutz aus. `werkzeuge/figuren/haarputz.mjs` gleicht es aus und rechnet Strähnen neu; `skelett.mjs` ruft es beim Bauen auf.
- Statisten gehen über `s.v` (antreten, in Kurven langsamer, ausrollen). Nie direkt mit vollem Tempo versetzen.
- Relief an Hausfassaden (Gesimse, Fensterbänke, Fallrohre) als wenige Vierecke im selben Netz: kein zusätzlicher Zeichenaufruf, Bildzeit gleich.
- Bilder von Fassaden nur von außen machen: Wände sind beidseitig sichtbar, eine Kamera im Haus zeigt scheinbar gültige, aber falsche Bilder.
- Messungen an Figuren brauchen `qualitaet: 'hoch'` und ein paar Sekunden Ladezeit, sonst prüft man die einfachen Ersatzfiguren.

## Start und Ballspiel (3.11)
- Große Grafikprogramme gleich nach dem Setzen der Lichter anmelden (`vorab.ts`), dann übersetzt die Karte sie neben dem Weltbau. Ein Platzhalter nützt nur mit denselben Merkmalen wie das echte Material. Neue Materialarten dort eintragen.
- Startzeiten schwanken auf dem Mini-PC um gut eine Sekunde. Alt und neu immer im Wechsel und mehrmals messen, Mittelwert statt Einzelwert.
- Vor dem Startbild nur die nahen Figuren einkleiden, die übrigen danach.
- Statisten lassen sich mit kleinem Versatz von `gruppe.position` führen: Die Füße setzen dann von selbst um (`stelleHin` in `takt.ts`). Zuerst den Ball bewegen, dann die Hände danach greifen lassen.
- Lange Rechnungen im laufenden Spiel als Generator schreiben und mit `inScheiben` laufen lassen (`figur2.ts`). Rundumbilder entstehen Seite für Seite (`naechsteSeite` in `welt/index.ts`).
- Das erste gezeichnete Bild dauert bis zu 2 s, weil alles in den Grafikspeicher wandert. Es gehört hinter den Ladebalken (`grafikDa` in `main.ts`), auch wenn der dadurch länger läuft. Gemessen wird mit dem längsten Bild nach dem Start, nicht nur mit der Ladezeit.

## Bäume und Schnee (3.12)
- Ein Stamm, der als glattes Rohr im Boden endet, verrät das Modell sofort. `rohr` in `baeume.ts` baut Stamm und Äste entlang einer Linie, `anlauf` und `wurzel` formen den Fuß.
- Schnee an der Rinde sitzt in `stoffLesen` (`gSchnee`): Kragen am Stammfuß, Streifen auf der Wetterseite. Er überblendet die fertige Farbe, damit helle Birken nicht überstrahlen.
- Schnee auf Nadeln nach der Helligkeit der Nadeln verteilen (`sampledDiffuseColor`), nicht nur nach Rauschen: sonst sieht es wie Tarnmuster aus.

## Gesichter und Kleidung aus der Nähe (3.13)
- Ein Bildpunkt im Figurenbild hat auf der Kleidung 2 bis 3 mm. Gewebe, Knöpfe, Nähte und Zipp rechnet deshalb `haut.ts` in Metern auf der Ruhehaltung (`vRuh`, `uRaum`). Welcher Stoff es ist, steht im Merkmal `ton`, das Oberteil je Körper in `uOben`.
- Falten als scharfe Rücken sehen wie Marmoradern aus. Weiche Flächen mit wenig Helligkeitsunterschied lesen sich als Stoff.
- Brauen entscheiden über den Ausdruck: Liegt das innere Ende zu tief, schauen alle finster. `werkzeuge/figuren/brauen.mjs` zeichnet sie Härchen für Härchen in die Deckung der Figurenbilder. Nach einem Neubau der Figuren (`skelett.mjs`) muss es wieder laufen, und zwar auf frisch gebauten Bildern, sonst verliert die Haut bei jedem Durchgang Schärfe.
- Der Haaransatz ist keine Kante: `schopf` gibt nur an, wie weit er reicht, die einzelnen Wurzeln zeichnet `haut.ts`.
- Gebräunte Haut in warmem Licht wird schnell orange. `ton('haut')` nimmt Sättigung zurück, je weiter Rot und Blau auseinanderliegen.
- Nahaufnahmen der Figuren am Kopfknochen ausrichten, nicht an der Gruppe: Die Leute drehen und neigen sich.

## Gespräche (3.14)
- Der Mund folgt dem Text: `lippen.ts` macht aus jedem Satz eine Folge von Mundformen (m, b, p schließen, a öffnet, o und u runden, i zieht breit) mit Akzenten für Brauen und Kopf. Wer etwas sagt, bekommt `f.rede = redeZu(text)`. Ohne Text plaudert die Figur mit einem Satz aus `PLAUDEREI`.
- Mundformen prüft man mit angehaltenen Lauten nebeneinander, nicht im laufenden Bild.
- Im Schatten draußen kommt das Himmelslicht nicht von überall gleich: Ohne Richtung wirken Gesichter flach und dunstig (`form` in `haut.ts`).
- Teilchen, die von weitem gut aussehen (Atem), werden in der Nahaufnahme zu Kugeln. Rauschen im Teilchen macht Schwaden daraus.
- Wer die Kamera näher holt, muss auch den Hintergrund aus dieser Nähe prüfen.

## Bücher, Böden, Ausblicke (3.15)
- Kleinteile in großer Zahl (Bücher) nie einzeln in den `Bauer` geben: `buecher()` sammelt ein ganzes Regal, `stelleBuecher` reiht es als ein Netz ein. Titel und Signaturschild druckt der Stoff `buch` im Shader.
- Neue Teile von `stoffLesen`, die nur drinnen vorkommen, hinter `#ifdef SPIEGEL` stellen. Sonst muss jedes Programm im Freien sie mit übersetzen, und der Start wird messbar länger.
- Fensterblicke dürfen hell sein, brauchen aber dunkle Stellen: Fenster, Dächer und Kamine der Häuser geben ihnen Tiefe.
- Linoleum liegt in Bahnen. Die Schweißnähte machen aus einer beigen Fläche einen Boden.
- Bodenlagen: Wer unter etwas anderem enden soll, bekommt die kleinere Ebene, nicht ein kürzeres Rechteck.

## Sport und Bewegung im Hintergrund (3.16)
- Alle Bewegungen aus `koennen.glb` stehen auch den Statist:innen offen: `spiele(f, name)`. `takt.ts` kennt dafür `uebt` (Programm auf Matten) und `laeuft` (Laufrunde als Rechteck mit runden Ecken, weicht nach innen aus).
- Gelieferte Normalen und Gewichte sind auf acht Bit gerundet. `computeVertexNormals` auf so einem Feld ergibt null, also schwarz: zuerst das Merkmal löschen, dann rechnen.
- Stoff, der auf anderem Stoff liegt (Kopftuch), braucht dieselben Gelenkgewichte wie die Lage darunter. Sonst steht er ab, sobald sich der Arm bewegt.
- Bodenlagen draußen liegen höchstens 2 cm über null. Gegen Flimmern hilft der Tiefenversatz, nicht die Höhe: Sonst stecken Bälle im Boden.

## Turnen im Takt (3.17)
- Gemeinsame Bewegungen laufen über eine Uhr: `takt.vorgabe` gibt Name und Zeit vor, alle Figuren setzen `tat.t` mit `rate: 0` selbst. Eigene Uhren laufen auseinander.
- Rucksack abnehmen heißt nur `setDrawRange`: Seine Flächen stehen im gemeinsamen Netz hinter denen des Körpers (`legeSackAb`).
- Ein neuer Bestwert braucht drei Stellen: Code (hinten anhängen, die Bitfolge davor bleibt gleich), Datei und Abzeichen. `SPIELE` in `mitnehmen.ts` nie verlängern, sonst sind alte Codes unlesbar.
- Lack füllt die Fugen: Am Boden folgt die Spiegelung der Maserung nur zu 10 Prozent, sonst franst sie aus.

## Tiere (3.18)
- Katze und Krähe entstehen in `werkzeuge/tiere/bau.mjs` aus weich verschmolzenen Körpern (Abstandsfunktion, Surface Nets) und liegen als `public/modelle/tiere.bin`. Form, Zeichnung und Gelenkgewichte stehen dort als Formeln: ändern, `node werkzeuge/tiere/bau.mjs`, fertig.
- Fell sind neun Hüllen über demselben Netz, nur unter 5,5 m Abstand sichtbar. Alle Hüllen teilen sich ein Programm (`customProgramCacheKey`), sonst stockt es beim ersten Anblick.
- Kleine Tiere brauchen einen eigenen Bodenschatten und müssen 1 cm über null stehen, sonst verschwinden Zehen und Pfoten im Belag.

## Dinge aus der Nähe (3.19)
- `welt/dinge.ts`: Ein Ding aus vielen Teilen wird erst zu einem Netz mit Eckfarben verschmolzen (`Ding`), dann einmal dem Bauer gegeben (`farben`). Das kostet beim Start fast nichts.
- Landesgrenzen für Globus und Weltkarte: Natural Earth, umgerechnet mit `werkzeuge/karte/welt.mjs`. Die Wandkarte ist absichtlich kein flächentreuer Entwurf, ein Spruch im Spiel spielt darauf an.
- Der Schulgarten liegt auf einer Straße der offenen Karte. `boden.ts` legt dort das gespiegelte Luftbild der Wiese darüber, eine einfarbige Fläche gab eine sichtbare Kante.
- Tests, die Module mit `import('/src/…')` holen, bekommen nach Änderungen eine zweite Kopie: vorher den Entwicklungsserver neu starten.
- Bildzeiten nur im Wechsel mit der alten Fassung vergleichen, der Rechner schwankt um mehrere Millisekunden.

## Geräte und Schulgarten (3.20)
- `welt/geraete.ts` baut Buffet, Kassa, Kaffeemaschine, Kopierer, Wuzzler, Schlagzeug, Skelett, Spinde, Kühlschrank, Glashaus, Gerätehütte, Kompost, Lattenzaun und Wartehaus. Gleiche Dinge entstehen nur einmal (`einmal`).
- Drehkörper (`dreh`): Die Punkte müssen unten beginnen und außen hinauf nach innen laufen. Umgekehrt sieht man durch die Fläche hindurch (Trommelfelle, Becken).
- Glas im Haus braucht dunkle Eckfarben, sonst spiegelt es den hellen Himmel und Gebäck dahinter wird violett.

## Kamera in Türen, Kanten (3.21)
- Vor einem Türsturz senkt sich die Kamera (`senkung` in `spieler.ts`) und geht mit durch. Sie schaut 0,3 s voraus, sonst beginnt sie zu spät.
- Der seitlich versetzte Drehpunkt (Schulterblick) muss mit einer Kugel geprüft werden. Mit einem Strahl lag er im Türstock, und der Abstand fiel auf 0,5 m.
- Eine Kapsel bleibt mit dem Rand auf Bankkanten hängen, die Figur schwebt dann daneben. Im Stillstand wird sie weggeschoben; der Tastkreis muss größer sein als die Kapsel (0,35 statt 0,27 m).
- Prüfung: alle Kanten des Wegenetzes in beide Richtungen ablaufen, je Bild Abstand und Sichtbarkeit der Figur mitschreiben.

## Ruckler nach dem Start, Vorbeigehen (3.22)
- Lange Bilder erst durch Weglassen eingrenzen (`ohne.cjs`), dann bauen. Schuld waren nicht die Grafikprogramme, sondern die Rundumbilder: Sie schicken Räume zum ersten Mal zur Grafikkarte. Startort und Atrium werden jetzt beim Laden aufgenommen, das kostet kaum Ladezeit.
- Ruckler immer in der gebauten Fassung messen. Im Entwicklungsmodus prüft three.js jedes Programm einzeln und verfälscht das Bild.
- Auf der Zeichenfläche kostet jede neue Schriftgröße etwa 1 ms. Plakate messen und zeichnen in 10 Punkt und strecken die Fläche.
- Vor Personen geht ein Teil des Tempos zur Seite, sonst bleibt man frontal stehen. Stufen, auf denen jemand sitzt, sind gesperrt.

## Fichten und Schneeflächen (3.23)
- Nadelbäume brauchen gezeichnete Zweige mit Lücken zwischen den Seitentrieben. Ohne Lücken sehen die Äste im Sommer wie Federn aus; der Schnee verdeckt das im Winter, also immer beide Jahreszeiten ansehen.
- Schnee nur auf die Oberseite der Zweigflächen (`gl_FrontFacing`), sonst ist der Baum weiß.
- Alte Spuren (`schneespuren.ts`) sind ein einziges Netz mit vier Abdrücken in einem Bild und kosten einen Zeichenaufruf.

## Stehen und Gegenstände (3.24)
- Stehende Personen wirken erst lebendig mit Stand- und Spielbein (`standbein` in `figur2.ts`): Hüfte über das Standbein, Becken kippt, Schultern halten dagegen, der freie Fuß wird beim Wechsel kurz angehoben. Die Füße danach mit der Zwei-Gelenk-Lösung an ihren Ort zurücksetzen, sonst rutschen sie.
- Knochen, die der Mixer nicht neu schreibt, von einer gemerkten Grundhaltung aus drehen (`standQ`), sonst summiert sich die Drehung.
- Sitzmöbel und Sitzhöhe gehören zusammen: Nach jedem neuen Möbel jemanden hineinsetzen und von beiden Seiten ansehen.
- Prüfungen, die neben einem zweiten Browser laufen, brauchen eine großzügige Zeitgrenze.

## Hecken, Kiefern, Lichterkette (3.25)
- Hecken brauchen ein eigenes Blattmaterial (`laub` in `stoffe.ts`, vier Schichten Blätter, gerechnet). Mit der Rasentextur sehen sie wie Kunstrasen aus. Einzelne Blätter vor allem an die Schultern setzen, dort sieht man den Umriss.
- Neue Stoffe vor `schnee` und `buch` einfügen und deren Nummern im Shader (`i==20`, `i==21`) mitziehen.
- Maßstab prüfen: Ein Nadeltrieb ist rund 25 cm lang. Auf einem 14-m-Baum müssen die gezeichneten Triebe entsprechend klein sein.
- Schnee auf Zweigflächen nach der wirklichen Lage der Fläche richten (Ableitung der Weltposition), nicht nach Vorder- und Rückseite: Senkrechte Karten sind sonst von unten weiß.

## Gespräche, Hände, langes Haar (3.26)
- In einer Gruppe wirkt das Zuhören mindestens so stark wie das Reden: nicken, überlegen, Schultern zucken (`hoerenZu` in `takt.ts`). Wer etwas in der Hand hält, macht diese Gesten nicht.
- Beim Blick zur Seite dreht der Oberkörper mit, sonst sieht der Hals verdreht aus.
- Wechselt eine Armhaltung, führt die Überblendung die Hände durch den Körper. `haendeWeg` schiebt sie außen herum, mit dem Umfang aus dem Netz des jeweiligen Körpers.
- Langes Haar, das am Rücken aufliegt, in der Tiefe drei Zentimeter näher rechnen (`vorn`), statt die Geometrie zu verschieben.

## Lider, Haaransatz, Zöpfe, Kopftuch (3.27)
- Blinzeln über ein eigenes Gelenk für die Haut des Oberlids (`baueLider`, vor `baueAugen` aufrufen). Aufgesetzte Plättchen sieht man aus der Nähe sofort.
- Haarnetze reichen weiter in die Stirn als das sichtbare Haar. Für die gefärbte Kopfhaut nur Punkte zählen, an denen das Haarbild deckt (`haarDeckt`), sonst entsteht ein Streifen wie bei einer Badehaube.
- Zöpfe aus flachen Strähnen brauchen einen Kern (`zopfKern`). Ein Zopf, der im Hemd steckt, rückt Höhe für Höhe als Ganzes nach hinten (`zopfAuflegen`).
- Eckige Tücher einmal vierteln und glätten, den Rand nur entlang des Rands (`verfeinere`).
- Köpfe zum Prüfen aus 1,9 m mit engem Bildwinkel aufnehmen: Aus unter einem Meter blieben die Personen im Bild unsichtbar.

## Flügel und Schulsachen (3.28)
- Geschwungene, lackierte Flächen brauchen geglättete Normalen (`toCreasedNormals`), sonst glänzt jede Teilfläche einzeln und es entstehen Streifen.
- Bildzeit immer in den geänderten Räumen messen und mit der letzten Fassung vergleichen. Die Schulsachen kosteten in den Klassen zuerst 6 %, der allgemeine Test zeigte davon nichts.
- Schrift in Heften aus wenigen Punkten je Wort zeichnen: Der Unterschied ist nicht zu sehen, spart aber mehr als die Hälfte der Mehrkosten. Auf Schatten zu verzichten brachte hier nichts Messbares.
- Sehr dünne Teile (Saiten, Schrift) etwas dicker als in Wirklichkeit bauen, sonst flimmern sie.

## Handy: Speicher und Kanten (3.29)
- Die Auflösung am Handy an der Bildpunktdichte ausrichten. Bei Dichte 3 rechnete „Hoch“ innen nur 437 × 945 Punkte, deshalb waren Kanten an Decken und Wänden stufig.
- Kantenglättung für bewegte Bilder kostet auf der kleinen PC-Grafik 2 bis 3 ms, deshalb läuft sie nur am Handy (`MIT_KANTE`).
- Felder und Zeichenflächen nach dem Hochladen freigeben (`kern/speicher.ts`). Prüfungen, die Flächen nachmessen, brauchen dafür `?behalten` in der Adresse.
- Speicher am Prozess messen, mehrmals und nach dem Aufräumen. Ein einzelner Lauf schwankt um mehr als 100 MB und verleitet zu falschen Erfolgsmeldungen.
- Ein Absturz am Handy hinterlässt keine Fehlermeldung. Eine Marke in localStorage zeigt ihn beim nächsten Start, dann geht die Grafik eine Stufe hinunter.

## Speicher beim Laden (3.30)
- Gebraucht und belegt trennen: Beim Laden waren bis 948 MB belegt, wirklich gebraucht wurden rund 634. Mit laufendem Aufräumen messen (`HeapProfiler.collectGarbage` im Takt), sonst optimiert man Abfall.
- Farbe und Material liegen zusammen in 8 Byte je Punkt, die Richtung ebenso (`Bauer.form`). Das spart rund 60 MB an der Spitze, im Bild ist kein Unterschied zu sehen.
- Gemeinsam gespeicherte Felder (`InterleavedBuffer`) gibt man über `.data` frei, nicht über das Attribut.

## Flüssig auf allen Geräten (3.31)
- Gleichmäßig zählt mehr als viele Bilder: 44 je Sekunde im Wechsel von 17 und 33 ms wirken unruhiger als ruhige 30. `kern/bildtakt.ts` kennt darum nur 60 oder 30.
- Die Automatik senkt zuerst die Auflösung und merkt, wenn das nichts bringt. Bremst das Rechnen statt der Grafikkarte, ändert sie gleich die Grafikstufe. Für 60 geht sie von selbst nicht auf die einfachste Grafik hinunter.
- Schwere Teile bekommen beim Laden eine einfache Fernfassung (`kern/vereinfache.ts`), Figuren eine Mittelfassung für Schatten und ab wenigen Metern. Große Netze in Portionen rechnen, sonst wächst der Speicher des Rechners und schrumpft nie wieder.
- Kleine Kacheln sparen Dreiecke, kosten aber Zeichenaufrufe. Fernkacheln liegen deshalb zu 4 × 4 in einem Netz und werden als Bereiche geschaltet.
- `innerWidth` und `getBoundingClientRect` mitten im Bild erzwingen jedes Mal eine neue Seitenberechnung. Größe aus `kern/schirm.ts` nehmen, Stile nur bei Änderung schreiben.
- Bilder mit `createImageBitmap` auspacken und gleich hochladen, sonst steht das Spiel beim ersten Blick auf eine Figur.

## Automatik ohne Sackgassen (3.32)
- Eine Automatik, die sich „das hilft nicht“ merkt, braucht immer noch einen Ausweg. Bei fester Grafikstufe blieb sie sonst bei 25 Bildern stehen, statt die Auflösung zu senken.
- Unter Last ruft der Browser seltener auf und täuscht einen langsameren Schirm vor. Es zählt der schnellste beobachtete Takt.
- `node tools/automatik-pruefung.mjs` spielt zehn Geräte in Sekunden durch. Nach jeder Änderung an `kern/bildtakt.ts` laufen lassen, danach die festen Stufen im echten Spiel messen, nicht nur „Automatisch“.
- Beim Laden bremst das Übersetzen der rund 100 Grafikprogramme, nicht das Rechnen: Schnellerer Weltbau brachte nichts Messbares. Beim zweiten Besuch fallen 5 bis 8 von 22 s weg.

## Gehen und Schauen der anderen (3.33)
- Wer `bewege(f, …, zeit)` aufruft, übergibt die echte Uhr, höchstens mit festem Versatz. `zeit + phase` ließ die Uhr der Gehenden sechsmal zu schnell laufen: Ihr Tempo wurde als 0,2 statt 1,2 m/s gemessen, sie trippelten und rutschten 35 bis 87 % des Weges. Im Prüfstand war davon nichts zu sehen. Bewegungen immer auch im Spiel messen.
- Übertragene Aufnahmen gegen die Kniekurve von Menschen halten (Standbein 5 bis 18 Grad). Unsere waren 26 bis 37 Grad gebeugt, `strecke()` in `werkzeuge/figuren/aufnahmen.mjs` hebt das Becken.
- Fußhaftung löst nach dem Tempo des Fußes, nicht nur nach seiner Höhe. Sonst klebt ein flach schwingender Fuß, und die Figur hinkt.
- Blickkontakt ist kurz und kommt nur von vorn: 0,6 bis 2 s, dann viele Sekunden nichts. Dauerndes Nachführen von Kopf oder Körper wirkt unheimlich.

## Flächen auf gleicher Höhe (3.34)

- Bernhards Handyvideo zeigte flackernde Blöcke am Boden. Ursache: Weg und Asphalt lagen in derselben Ebene (6) der `Lagen`, auf rund 27 m² exakt gleich hoch. Welche Fläche gewinnt, entscheidet dann der Rundungsfehler der Grafikkarte. Am PC sieht man davon oft nur einen Teil.
- Regel: Zwei verschieden aussehende Flächen nie in dieselbe Ebene legen. Zwischenwerte (5.5, 2.5) sind erlaubt und kosten nur ein Netz mehr.
- Dasselbe gilt im Haus: Anstrich, Türrahmen und Schwellen müssen ein paar Millimeter vorstehen, nie bündig enden.
- Bodenplatten müssen bis unter die Wände reichen, sonst schaut im Spalt die Wiese durch.
- Gestapelte Bauteile einer Wand (Mauer und Giebel): den Helligkeitsverlauf im oberen Teil abschalten (`verlauf: false`), sonst entsteht eine Naht.
- Nicht jede bündige Fläche ist ein Fehler: Unterseiten im Fußboden sieht niemand. Erst mit einem Bild prüfen, dann ändern.

## Zwei Durchgänge, eine Tiefe (3.34.1)

- Bernhards Video vom iPhone 16: Boden und Decke fielen in schwarzen Kacheln aus, Figuren und Kästchen standen sauber darauf. Ursache: Das Haus wurde zuerst nur in die Tiefe gezeichnet und dann mit einem anderen Grafikprogramm in Farbe. Zwei Programme dürfen dieselbe Tiefe verschieden runden, Apples Chip tut es, und der Boden fällt durch seinen eigenen Tiefentest.
- Regel: Wer dieselbe Fläche zweimal zeichnet, braucht in beiden Programmen `invariant gl_Position`. Am PC ist der Fehler nicht zu sehen, auch nicht im nachgestellten Handy.
- Auf Handys, Tablets und Apple-Rechnern gibt es keinen Tiefen-Vordurchgang mehr: Ihre Grafikchips zeichnen in Kacheln und sortieren Verdecktes selbst aus.

## Kleidung aus dem Körper schneiden (3.35.0)

- Kleidung ist kein eigenes Modell: `schneiderei.ts` verschiebt und färbt die Punkte des Körpers, `trenne()` zieht an Saum und Bündchen eine glatte Schnittlinie. Wo zwei Stoffe im selben Dreieck zusammentreffen, mischt die Grafikkarte sonst Farben und Kennzahlen zu bunten Flecken.
- Grenzen im Shader gelten in der Ruhehaltung, und dort stehen die Arme waagrecht. „Über 1,33 m“ heißt also nicht „Kopf“, sondern auch „Handgelenk“ (violette Punkte). Kopf immer auch seitlich begrenzen.
- Ärmel über nackten Armen: Das Bild darunter ist Haut. Nur seine Helligkeit verwenden, nie seinen Farbton, sonst wird Schwarz braun.
- Jede Kombination auch im Freien prüfen: Dort kommen Winterjacke und Schal dazu.
- Listen für Farben und Auswahl sind Nummern in alten Spielständen: nur hinten anhängen, nie umsortieren.

## Umbau nach der Blaupause (3.36.0)

- Alle Räume stehen in `welt/raumplan.ts` (Nummer, Stockwerk, Umriss, Tür). Wände, Türen, Schilder, Karte, Raumlicht und Wegpunkte lesen dort. Wer einen Raum verschiebt, ändert ihn nur dort und startet `npm run licht`.
- Schwingtüren und Durchgänge brauchen eine eigene Bodenschwelle. Fehlt sie, klafft zwischen zwei Räumen ein Spalt, und der ganze Raum ist zu Fuß unerreichbar, ohne dass man es auf einem Bild sieht.
- `node tools/tuer-pruefung.mjs` findet Möbel vor Türen in Sekunden, `node tools/wege-test.mjs` geht das Wegenetz ab. Nach jedem Umräumen beide laufen lassen.
- Eine Wand gehört genau einer Zone. Endet ein Raum an einem Gang, der von dort aus nicht gezeichnet wird, schaut man ins Freie (Werksaal und R 50 hatten Himmel hinter der Tafel). Solche Räume brauchen eine eigene Farbschicht.
- Wegweiser: Von einem erreichten Punkt darf der Pfeil nie zum vorigen zurückspringen. Steht das Ziel zwischen Tischen, zeigt er ab der Tür auf das Ziel selbst.
- Möbelsätze (`b.satz`) sparen Speicher, `haus-flaechen.mjs` prüft deshalb nur den ersten Satz ganz und an den übrigen Plätzen die großen Teile.
- Nach jedem Umbau liegt der gespeicherte Ort mancher Spielstände in einer Wand. `spieler.passt()` prüft das beim Start, sonst geht es am Reiseziel des Ortes oder am Vorplatz weiter. Auch Reiseziele (`BEREICHE`) damit prüfen.
- Die Lichtdatei wächst mit der Zahl der Räume (2,4 auf 4,3 MB). Gröbere Stufen (Helligkeit 2, Richtung 8) bringen sie ohne sichtbaren Unterschied auf 3,2 MB.
- `haus-kanten.mjs 1/3`, `2/3`, `3/3` nebeneinander laufen lassen (je rund 10 Minuten). Der Absturztest fand einen 20 cm breiten Bodenspalt an den Ecken des 2. Stocks, den auf den Raumbildern niemand gesehen hatte.

## Atrium und Musiksaal nach Fotos (3.37.0)
- Die Stiegen an den Längsseiten stehen in `welt/stiegen.ts` (`doppelstiege`): zwei schmale Läufe zu einem Balkon über der Grube, ein breiter zurück nach oben, vom Erdgeschoß bis in den 2. Stock. Alle Maße liegen in `masse.ts` (`STIEGE_U`, `STIEGE_O`, `HAUS_O`); Wegenetz, Personen und Dachgarten rechnen damit.
- Ein Balkon zwischen zwei Stockwerken zählt für den Wegweiser zu keinem davon. Sonst sieht er das Ziel unten in der Grube und zeigt durchs Geländer (`zwischen` in `wege.ts`).
- Wer von der Grube nach Süden schaut, hat links Osten. Was man vom Foto abliest, hängt sonst spiegelverkehrt.
- Stufen als einzelne Kästen zeigen seitlich Zacken. Ein schmales weißes Randprofil verdeckt sie.
- Konzertplakate (`welt/konzertplakate.ts`): Text, Farben und Reihenfolge wie an der Wand, aber neu gesetzt und ohne Gesichter. `satz` streckt Text genau in ein Feld wie Holzlettern. Wo am Foto echte Namen von Schüler:innen stehen, stehen im Spiel Unterrichtsfächer.
- Bilder aus `bildSpaeter` entstehen einzeln nach dem ersten Hinsehen. Testbilder brauchen vorher mehrere gezeichnete Bilder mit kurzen Pausen, sonst fehlen Plakate.
- Nach jedem Umbau `tools/haus-flaechen.mjs` mit dem alten Stand vergleichen, denn rund 18 Fundstellen sind harmlos und alt.

## Neue Oberfläche und Werkstatt (3.38.0)
- Farben, Radien, Schatten und Kurven stehen als Variablen oben in `stil.css`. Knöpfe haben keine Umrisse: gefüllt grau, `.haupt` orange, `.betont` dunkel. Pro Ansicht gibt es genau einen orangen Knopf, und zwar für das, was als Nächstes dran ist.
- `seite.css` gilt für alle Seiten der Lehrkräfte, `werkstatt.css` nur für die Werkstatt. Eigene Knopfregeln dort nicht wieder einführen, sie überschreiben das gemeinsame System.
- Das Startbild (`public/start/<jahreszeit>-breit|hoch.webp`) ist ein Bild aus dem Spiel. Es steht sofort da und blendet aus, sobald die Welt geladen ist. Ändert sich der Vorplatz, müssen die 8 Bilder neu gemacht werden, sonst springt das Bild. Dasselbe gilt für `aufgabe.webp` auf der Werkstattseite.
- Dateien der Lehrkräfte liest `werkstatt/dateien.ts` im Browser. Bei Word hängt die Nummerierung oft an der Formatvorlage (`styles.xml`) und nicht am Absatz. Ohne diesen Umweg fehlen alle Aufzählungszeichen, und aus fünf Aufgaben wird eine.
- Excel speichert CSV im Deutschen mit Strichpunkt und oft ohne UTF-8. Beides fängt der Leser ab.
- Excel speichert Datum, Uhrzeit und Prozent als nackte Zahl (15.05.1955 ist 20224). Erst das Zellformat in `styles.xml` sagt, was gemeint ist.
- Hochzahlen und Formeln gehen beim Lesen still verloren: Word (`vertAlign`, `oMath`), PDF (Höhe über der Zeile) und Zwischenablage (`<sup>` im HTML) brauchen je einen eigenen Weg. Aus 10² wird sonst 102.
- Beschriftungen auf der Karte richten sich nach dem Platz im Raum (`passeEin` in `ui/seiten.ts`). Nach jeder Änderung bei 360, 390 und 844 px Breite und mit Schrift 160 % ansehen.
- Reiter dürfen umbrechen, aber nie seitlich aus dem Bild laufen. Niemand wischt dort.
- „Prüfen“ wird zu „Weiter“ am selben Platz: auch hier zählt ein zweiter Klick erst nach einer halben Sekunde.
- pdf.js wiegt mit Helfer rund 1,5 MB und lädt nur, wenn jemand ein PDF öffnet.
- Der große Knopf in Schritt 1 übernimmt zuerst und bleibt stehen. Danach liegt am selben Platz „Weiter“, deshalb zählt ein zweiter Klick erst nach einer halben Sekunde.
- `vite` im Entwicklungsmodus lädt die Seite bei jeder Änderung neu. Lange Browsertests daher gegen eine gebaute Fassung laufen lassen (`vite preview`).
- `aufgaben/gewohnheiten.ts` bringt übliche Schreibweisen in die normale Form, bevor `arbeitsblatt.ts` liest. Neue Muster dort ergänzen, mit Prüfung in `tools/werkstatt-test.mjs`. Suchmuster nur auf kurze Zeilen loslassen (`KURZ`), sonst rechnet eine lange Zeile minutenlang.
- Im Zweifel keine Lösung statt einer falschen: Passt ein Schlüssel nicht eindeutig, bleibt er im Feld und die Werkstatt sagt es.
- „b) “ steht in Word oft unformatiert vor der fetten Antwort. Deshalb zählt nur der Inhalt der Antwort, nicht der Buchstabe davor.
- „3a“, „5x“ und „4B“ sind keine Zahlen mit Einheit. `istEinheit` in `lesen.ts` kennt die erlaubten Einheiten.
- Ankreuztabellen im PDF haben keine Zellen, nur Text an Koordinaten. `kreuztabelle` in `dateien.ts` ordnet die Kreuze nach ihrer Lage unter „richtig“ und „falsch“.
- Wiederholte Kopfzeilen nur weglassen, wenn sie wörtlich gleich sind. Mit gleichgesetzten Ziffern verschwanden Aussagen.
- Eine gelöste Station wird sofort gespeichert (`beiLoesung` in `ansicht.ts`), nicht erst beim Schließen des Fensters. Viele schließen nach „Richtig!“ den Tab.
- Vor einer Tabelle fällt nur eine reine Anweisung weg. Eine Lücke, Frage oder Aussage darüber ist eine eigene Aufgabe.
- Nie `trim()` auf Text mit Tabulatoren: Der erste Tabulator ist eine leere Zelle, sonst verrutscht der Kopf um eine Spalte.
- Regeln für Reiterleisten mit fünf Reitern treffen auch den Figureneditor. Dort nach jeder Änderung bei 390, 360 und 320 px nachsehen.

## Zurück-Taste, Sprachübungen, zweiter Feinschliff (3.39.0)
- Jedes offene Fenster legt einen Eintrag in den Verlauf (`wache` in `ui/dom.ts`), „Zurück“ schließt es. Wer die Adresse mit `replaceState` ändert, muss `history.state` mitgeben, sonst geht die Zählung verloren. Prüfen: Fenster mit X schließen, schneller Wechsel, Neuladen mit offenem Fenster, Formular mit ungesicherten Änderungen.
- `aufgaben/uebungen.ts` läuft vor `gewohnheiten.ts` und kennt Übungen von Sprachblättern: zwei Listen mit „1B, 2A“, Schlüssel unter jeder Übung, „go / goes“, Wörter ordnen, Antworten ohne Zeichen davor. Erkennt es mehr Aufgaben, können sich Nummern wiederholen, und ein Schlüssel passt plötzlich zu keiner mehr. Deshalb nach jeder neuen Regel alle Beispieldateien vorher und nachher vergleichen.
- Leere Seiten erklären sich nicht. „Ergebnisse“ zeigt drei Schritte und eine erfundene Beispielklasse, das Kapselbuch am Anfang den Weg zu Frau Brandl.
- Ändert sich die Kamera am Startbild (`main.ts`, Zweig `!gestartet`), müssen die vier Bilder `public/start/*-hoch.webp` oder `*-breit.webp` neu gemacht werden.
- `overflow-wrap: anywhere` nur bei großer Schrift einsetzen. Sonst bricht „Abenteuer“ mitten im Wort um.
- Lange Aufgabentexte teilt `fragetext` in `ansicht.ts`: Lesetext oben im Kasten, die Frage fett darunter.
- **Falsche Lösung ohne Warnung ist der schlimmste Fehler der Werkstatt.** Die Abnahme fand fünf Arten: „Ja / Nein“ hinter der Frage (beides galt als richtig), der Artikel „a“ als Buchstabe a), „26. Oktober“ als Zahl 26, „Lösung: 1a“ bei der letzten statt bei der ersten Aufgabe, „odd one out“ als Paare. Jede neue Leseregel deshalb auch mit mehrdeutigen Blättern prüfen. Lieber „Bitte ansehen“ als still geraten.
- Überschriften im Schlüssel: Heißt es dort „Ex 1“, dürfen nur Zeilen mit Nummer als Übung gelten. Sonst ist „a) much“ plötzlich die Übung A.
- In Suchmustern kein Rückblick (`(?<=` oder `(?<!`): Safari vor 16.4 lädt dann die ganze Seite nicht. Prüfen mit `grep -rn "(?<[=!]" game/src`.
- Titel einer Quest: Die Schriftgröße richtet sich nach dem längsten Wort (`--wort` in `quest.ts`, `cqi` in `stil.css`). Trennen allein reicht nicht, viele Browser kennen das Wörterbuch nicht.
- Zwei Personen ohne Kürzel können denselben Abschlusscode haben. „Ergebnisse“ sagt es dazu.
- **Mehrere Übungen auf einem Blatt** gliedert `aufgaben/gliedern.ts`, bevor `uebungen.ts` arbeitet: Jede Übung wird mit ihrem eigenen Schlüssel wie ein eigenes Blatt gelesen, danach zählen die Aufgaben durch. Geht die Zuteilung nicht ohne Zweifel auf, gibt es `null` zurück und der alte Weg liest das Blatt. Neue Aufgabenformen deshalb in `liesEine` ergänzen, dann gelten sie auch auf gemischten Blättern.
- `node tools/blaetter-test.mjs` liest rund 68 000 erzeugte Blätter mit bekannten Lösungen (Überschriften × Aufgabenformen × Schlüsselschreibweisen, dazu Mischungen). Vorher kam dort auf vielen Blättern eine falsche Lösung ohne Hinweis durch, jetzt auf keinem. Wer am Leser etwas ändert, lässt ihn laufen (halbe Minute). Einzelne gemeldete Blätter flicken reicht nicht: Beide Runden der Abnahme fanden Fehler derselben Art in anderer Schreibweise.
- Nach dem Übernehmen gehört die Seite der Liste. Was übrig blieb, steht als eine Zeile darüber (`.uebrig` in `werkstatt/material.ts`) und nicht als „Noch keine Aufgabe erkannt“.
- „Daran hing die Klasse“ zählt nach der Kennung der Aufgabe und nicht nach ihrem Namen: Vier Lücken unter derselben Anweisung ergaben „12 von 3“.
- Der zweite Tipp eines Doppeltipps trifft sonst das Fenster, das der erste geöffnet hat. `oeffneFenster` vergleicht `e.timeStamp` mit dem Augenblick des Öffnens; `performance.now()` im Handler misst auf langsamen Geräten zu spät.
- `aufgaben/schreibweisen.ts` bringt gleichbedeutende Formen in eine einzige („T / F  1. Satz“, „1 = who; 2 = which“, „F: … A: …“, Verbtabellen mit Lücken), bevor alles andere liest. Neue Schreibweisen gehören dorthin. `tools/blaetter.json` enthält 312 durchgesehene Blätter, wie Lehrkräfte sie einfügen; nach Änderungen meldet der Test jedes Blatt, das anders gelesen wird (`NEU=1` nimmt den neuen Stand auf).
- „had“, „be“ und „bad“ bestehen aus Buchstaben von a bis h. Im Schlüssel sind sie Wörter, solange das Blatt keine passenden Antworten a) bis h) hat.
- „Lösung: 1 gets, 2 has“ unter einem Lückentext: Die Zahlen sind Nummern der Lücken. Sie standen früher in der Lösung, die Aufgabe war damit im Spiel unlösbar (dritte Abnahme, beide Prüfungen).
- Tabellen aus Word: Ob die erste Zeile eine Überschrift ist, entscheidet `istKopfzeile` in `lesen.ts` (`SPALTENNAME`, `OBERBEGRIFF`). Kennt der Leser das Wort nicht, sagt ein Satz, dass die erste Zeile als Paar zählt.

## Dritter Feinschliff der Oberfläche (3.39.0)
- Klassen an `html` oder `body` nie so nennen wie ein Bauteil. `.tasten` ist die Klaviertastatur im Minispiel; als Merkmal „bedient mit Tastatur“ an `html` machte sie die ganze Seite zum Raster, Klicks gingen daneben. Das Merkmal heißt `mit-tastatur`. Vorher mit `grep "\.name\b" src/*.css` nachsehen.
- „Prüfen“ ist erst orange, wenn eine Antwort dasteht (`wartet` in `ansicht.ts`). Der Knopf bleibt trotzdem bedienbar und sagt, was fehlt.
- Der Hinweis „E …“ rückt über den Kopf der eigenen Figur, wenn sie davorsteht (`anker` in `main.ts`).
- Die Karte zeigt eine orange Raute (wie das Ziel im Spiel) am Reiter des Stockwerks, in dem das Ziel liegt, und „Weg zeigen“ über der Ortsliste.
- Hautfarben sind nur in der Anzeige von hell nach dunkel sortiert. Gespeichert wird weiter die Nummer aus `FARBEN`.
- „I saw / have seen him“: Wie lang die Auswahl ist, sagt der Schlüssel oder das Hilfsverb davor (`schreibweisen.ts`).
- `.aufgabe-text` gibt es im Spiel und in der Werkstatt. Abstände aus `stil.css` gelten in beiden, darum setzt `werkstatt.css` sie eigens zurück. `pruefung.html` lädt nur `stil.css` und `seite.css`.
- Ein QR-Code wird immer gezeigt, auch wenn er dicht ist. Ein Platzhalter an seiner Stelle kam in der Bewertung schlechter an als der Code samt Hinweis.
- Die Karte zeichnet Lift (`PUNKTE.lift`) und Stiegen als dunkle Zeichen. Ein neues Zeichen kann einen Raumnamen verdecken, darum danach alle drei Stockwerke am PC und am Handy ansehen.
- `freundlich` an einer Figur hebt Mundwinkel und Brauen. Gesetzt wird es nur, solange der Figureneditor offen ist.

## Dreierlei Antworten und Rucksackgurt (3.40.0)
- „True / False / Not given“ (auch „Richtig, falsch oder nicht im Text?“) wird eine Auswahl aus drei Antworten (`dreierlei` in `schreibweisen.ts`). Der Schlüssel muss genau die Nummern 1 bis n haben, sonst bleibt das Blatt unverändert und die Werkstatt meldet es. Mit Beistrichen sieht die Überschrift wie eine Tabelle aus, darum schreibt `dreiMitStrich` sie vorher um.
- Die Riemen des Rucksacks sind auf die Haltung mit waagrechten Armen gelegt. `tragesack.ts` holt das untere Stück an den Rumpf heran: zu wenig, und es steht vor dem hängenden Arm; zu viel, und es verschwindet im Leiberl. Immer alle vier Figuren von vorn, schräg und von der Seite ansehen.
- Bei der älteren männlichen Figur im T-Shirt verschwindet der Riemen oben auf der Schulter ein Stück im Stoff (offen).
- Wechsel im Figureneditor: Die alte Figur bleibt stehen, bis die neue geladen ist und ihre Haltung hat (`wenn` in `spieler.ts`). Früher sprang nach 6 s die Baukastenfigur ein, und das erste Bild zeigte ausgestreckte Arme. `eiltMit` holt den gewählten Körper vor allen anderen, `holeAuswahl` die übrigen fünf, sobald der Editor offen ist.
- Ausfall prüfen: im Test `ja.glb` sperren. Dann muss die Baukastenfigur kommen und der nächste Wechsel wieder klappen.

## Sitzen und vierte Abnahme (3.40.0)
- Das Becken liegt beim Sitzen 26 cm hinter dem Ort der Figur. `SITZ_VOR` in `stellen.ts` rückt sie deshalb vor, sonst sitzt sie in der Lehne und greift ins Leere. Wer einen Sitzplatz ausrechnet, nimmt `sitzplatz()`; nur auf den Stufen im Atrium stimmt der Ort schon.
- Die Arme richten sich nach der Tischkante. Gemessen wird, solange die Figur noch rutscht oder sich dreht, und nicht nur beim Hinsetzen: Sonst hängen die Hände in der Luft. Ist der Tisch zu weit weg (über 20 cm), liegen die Hände auf den Oberschenkeln.
- Der Rucksack steht beim Sitzen neben dem Sessel (`stellSackAb` in `spieler.ts`) und kommt beim Aufstehen wieder auf den Rücken.
- Prüfen: `tools/sitz-pruefung.mjs`, danach Bilder von jeder Sitzart von der Seite und von vorn (Sessel, Bank, Sofa, Chefsessel, Tribüne, Turnbank).
- „3. 7“ und „2. Rom“ hinter „1. a) … b) …“ sind eigene Einträge im Schlüssel. `verschachtelt` in `uebungen.ts` hat sie zur vorigen Übung gezogen und dort eine Lösung überschrieben. Zählt das Blatt außen weiter, gibt die Funktion jetzt `null` zurück.
- Steht im Schlüssel eine Einheit („3798 m“), ist der Strich hinter der Frage nur Platz zum Schreiben: Es wird eine Zahlaufgabe. In Lücken mitten im Satz gelten „Meter“ und „m“ als gleich (`einheitVon` in `antwort.ts`); fehlt die Einheit, sagt das Spiel es und zählt keinen Versuch.
- „Exercise 4: Choose the opposite.“ über Lücken gehört zu jeder Aufgabe darunter (`MIT_LUECKEN` in `arbeitsblatt.ts`). „hot ___“ allein ist nicht lösbar.

## Neuer Name und Probestück „Der offene Abend“ (3.41.0)
- Das Spiel heißt „Gangaufsicht“. Der Name steht nur in `src/name.ts` und in den drei HTML-Dateien. Webadresse, Quest-Links, „SCHMELZ-“ im Abschlusscode, die Speicherschlüssel `schmelz:*` und das Lösungswort der Zeitkapsel bleiben, sonst gehen verteilte Links, Codes und Spielstände verloren.
- Bei jeder Namensänderung die Kopfzeile der Werkstatt bei 320 und 360 Pixeln ansehen, der Startbildschirm teilt sich die Größe über `--wort` selbst ein.
- `?paket=abend` startet das Probestück (`kern/stueck.ts`, `spiel/abend.ts`) mit eigenem Spielstand. Alles Dunkle hängt am Schalter `ABEND`: Shader und Lampen des normalen Spiels bleiben unberührt.
- (Seit 3.42 vier Räume, siehe unten.) Licht je gelöster Aufgabe: `uAbend` in `stoffe.ts`, drei Lampen im Raum. Nach einer Änderung `lichtNeu()` aufrufen.
- Beim Reden mit dem Gast rückt man an eine feste Stelle (`ich` in `STUECKE`). Mit frei gewähltem Platz steckte die Kamera zwischen den Regalen im Holz.
- Der Gast wird schon beim Laden gebaut (`eiltMit`), sonst kommt er in der groben ersten Fassung zur Tür herein.
- Gesprächszweige, die auf sich selbst zurückführen, brauchen einen Getter (`get folgt()`), sonst endet das Bauen nie.
- Solange eine Tafel aufgeht, blendet `body.schaut-tafel` alle Anzeigen aus.
- Die Rückfragen des Gasts sind für die drei Aufgaben von Hand geschrieben. Für Aufgaben aus der Werkstatt gibt es dafür noch keinen Weg.

## Fünf Einlesefehler (3.41.1)
- Zwei Spalten unter „Ordne zu“ bleiben absichtlich offen, denn auf Schulblättern ist die rechte Seite oft gemischt. Nur mit Schlüssel werden Paare daraus. Die Meldung dazu steht in `pruefen.ts` und `werkstatt/material.ts` (`nurBestaetigen`): Die Vorschau zeigt „dog – Hund?“, nie „dog =“ ohne Gegenstück.
- Nummer und Buchstabe in eigenen Tabellenspalten bringt `ohneNummernspalte` in die Form „1. airport ⇥ a) …“. Danach greift alles Übrige.
- „1. a) 2,5 · 2,5 = ____“: Die Nummer kommt vor dem Lesen in eine eigene Zeile, aber nur, wenn a) und b) Lücken haben. Sonst wird aus einer Auswahlfrage eine Rechnung.
- Im gemischten Schlüssel ist eine Zahl ohne Punkt nur dann eine Nummer, wenn sie genau weiterzählt und ein Beistrich davorsteht. „1b 2 cm, 2 Rom“ ist die Gegenprobe. Ohne Beistrich wird gelesen und zum Ansehen gemeldet.
- Bei Wortkästen gilt die Schreibung im Kasten. Sonst stehen „However“ und „however“ zur Wahl, und der große Buchstabe verrät die Lösung.
- Nach a), b) unter einer Anweisung endet die Übung mit dem nächsten ganzen Satz (`teil` in `lesen.ts`). Kleingeschriebenes und Umgebrochenes gehört noch zur Zeile davor.

## Freies Herumgehen und zwei Abenteuer (3.42.0)
- Ohne `?paket=` startet das freie Herumgehen mit eigenem Spielstand (`schmelz:v2:spiel:frei`). „Der offene Abend“ (`?paket=abend`) und „Sieben Seiten“ (`?paket=abenteuer`) wählt man am Startbildschirm oder im Menü (`ui/abenteuer.ts`). Quest-Links führen wie bisher direkt zur Quest.
- Figuren und Einstellungen gelten überall, Fortschritt gilt je Abenteuer. Wer etwas Neues in `SpielStand` aufnimmt, überlegt für alle drei Speicherplätze, ob es mitwandert.
- Die Kachelbilder (`public/start/abend.webp`, `seiten.webp`, `frei.webp`) sind Aufnahmen aus dem Spiel, 720 × 450. Nach einem Umbau von Bibliothek, Dachgarten oder Atrium neu aufnehmen.
- Abend: Texte und Orte stehen in `spiel/abendstoff.ts`, die Tafeln malt `spiel/abendtafel.ts`, der Ablauf steht in `spiel/abend.ts`. `uAbend` hat vier Einträge in der Reihenfolge von `RAEUME`, `ABEND_GLSL` kennt dieselbe Reihenfolge.
- Jede Nachfrage der Gäste muss sich auf der Tafel nachlesen lassen, denn nach einer falschen Antwort lesen beide dort noch einmal. Beim Ändern von `wissen` also die `nachfrage` mitlesen.
- Eine Tafel nie dorthin hängen, wo die offene Tür sie verdeckt. Vor dem Festlegen von `gast` und `ich` die Gesprächskamera ansehen.
- Was eine Figur laut Text trägt, braucht `eigen` in den Optionen (Idas gelber Schal). `opt.schal` allein färbt nur die einfache erste Fassung.
- Wer erst später gebraucht wird, muss früh bestellt werden (`this.figur(...)`): Der volle Körper lädt am langsamen Gerät mehrere Sekunden.
- „Sieben Seiten“: Die Rückseiten (`spiel/rueckseiten.ts`) hängen an allen Aufgaben eines Raums und werden aus dem Fortschritt berechnet, nicht gespeichert. In der kurzen Fassung reicht eine Aufgabe je Seite. Beides gilt nie für Quests von Lehrer:innen.
- Mit abgegebenem Siegel gilt eine Seite immer als ganz. Sonst fehlen nach dem Wechsel von „kurz“ auf „ganz“ plötzlich Teile.
- Spielstand-Code: `kurz`, `verdacht`, `haltung` und die Gespräche des Abends stehen ganz am Ende (`GEREDET` in `mitnehmen.ts`). Alte Codes lesen sich dort als Nullen.
- Testen mit `spiel.tick`: Der Gast kommt über echte Zeit (`setTimeout`) und steht erst in `bewohner`, wenn er angekommen ist. Viele Ticks ohne Pausen dazwischen zeigen ihn nie.
- Wegweiser: Am letzten Punkt des Netzes zeigt er auf das Ziel, auch wenn es knapp verdeckt ist. Vorher sprang er im BIO-Saal zurück zur Tür. `wege-test.mjs ziele` auch mit `?paket=abend` laufen lassen, dort stehen andere Leute. Seit 3.43 kommen alle 180 an.
- Schluss im Atrium: Frau Brandl stand in der Sitzbank, zwei Leute in Truhen, und die Blickwinkel waren seitenverkehrt. Aufstellungen immer ansehen, Blickrichtungen ausrechnen (`zurMitte`). In Testbildern der Gesprächskamera rund 4 Sekunden Spielzeit geben, sonst ist sie noch unterwegs.

## Einfrieren am Surface (3.42.1)
- Gemeldet: „Hoch“ mit 60 Bildern, nach 10 Sekunden eingefroren. Am echten Gerät nicht nachgestellt, aber vier Lücken gefunden, die zusammen genau das ergeben.
- Die Automatik hielt jedes Bild über 250 ms für eine Ladepause und tat bei Dauerlast nichts. Jetzt zählen 5 von 6 langen Bildern als Notfall (`notfall`, `wache`).
- Eine fest gewählte Stufe hatte keinen Ausweg nach unten. Kommt das Gerät nicht nach, stellt das Spiel sie jetzt selbst um und sagt es dazu.
- Die Staubremse gab ein Bild nach 100 ms verloren und schickte Nachschub. Jetzt wartet sie bis zu 3 s.
- Die Absturzerkennung lief nur auf Touch-Geräten. Ein Surface mit Tastatur zählt nicht dazu. Sie gilt jetzt überall, auch nach verlorener Grafik; eine Sperre (`navigator.locks`) unterscheidet ein zweites Fenster von einem Absturz.
- Eingebaute Grafik beginnt in der Automatik bei Mittel und steigert sich.
- Ein Wechsel auf „Niedrig“ mitten im Spiel übersetzte rund 30 Grafikprogramme auf einmal. Seit 3.43 sind es 3 (siehe unten).

## Von landakort gelernt (3.43.0)
Maßstab war landakort.com: Es läuft im selben Testbrowser, mit derselben Bibliothek, und fühlt sich trotzdem schneller an. Übernommen sind Einsichten, kein Code.

**Start**
- Der Knopf „Losgehen“ ist ab der ersten Sekunde anklickbar und merkt sich den Klick (`baueVorstart`, `willLos` in `main.ts`). Vor dem ersten Bild wird nur gebaut, was man vom Startpunkt aus sieht, der Rest folgt in Happen.
- `kern/pforte.ts` steht vor jedem Zeichenaufruf: Was sein Grafikprogramm oder sein Plakat noch nicht hat, fehlt ein paar Bilder lang, statt das ganze Spiel anzuhalten. Höchstens 2 Plakate je Bild hochladen. Wer neue Materialien baut, muss nichts tun, außer ihre Programme gehören zum ersten Bild.
- Das erste Bild entscheidet. Startpunkt (`ANFANG`) und Kamera am Startbild stehen so weit weg, dass Himmel, Bäume und die ganze Schule zu sehen sind. Davor sah man eine Wand im Schatten. Standbilder danach neu aufnehmen.
- Meldungen warten, solange das Startbild steht (`im-start` in `ui/dom.ts`).

**Zwischenspeicher** (`tools/sw-vorlage.js`, `kern/zweitbesuch.ts`, entsteht beim Bau als `sw.js`)
- Die Seite selbst kommt immer zuerst aus dem Netz, und zwar mit `no-cache`, weil GitHub sonst zehn Minuten lang die alte liefert. Alles andere kommt aus dem Speicher, aber nur mit passendem Fingerabdruck.
- Der Browser fragt von sich aus oft lange nicht nach einer neuen `sw.js`. Deshalb ruft das Spiel bei jedem Besuch `update()` auf. Ohne das startete man ohne Netz die vorletzte Fassung.
- **Notbremse**, falls der Speicher je Unsinn liefert: eine `sw.js` veröffentlichen, die nur `self.registration.unregister()` aufruft und die Speicher `gangaufsicht-dateien` und `gangaufsicht-gaeste` löscht.

**Bedienung**
- Ein Tipp auf den Boden geht hin (`spiel/hingehen.ts`), der zweite läuft. Ganz herauszoomen, Taste O oder der Knopf auf der Karte zeigen die Schule von oben (`spiel/ueberblick.ts`). Jede Eingabe unterbricht jede Kamerafahrt.
- Alle starten mit den 512er-Oberflächen, feine kommen im Spiel nach (`verfeinereStoffe`), nur für die feinste Ebene und nur ab Stufe 1. Die kleinen Bilder packt `tools/klein512.py`: Mit WebP-Güte 80 verloren Putz und Beton ihre Zeichnung, und Handys zeigten Plastik.
- Raumlicht liegt als Unterschied zur Schicht davor und zum Farbkanal davor (`licht/raum2.bin`). Ändert sich das Format, braucht die Datei einen neuen Namen, sonst trifft frischer Code auf eine alte Datei im Browserspeicher.
- Das erste Bild nach dem Laden zählt die Ladezeit mit. Die Automatik sieht darum 1,8 s lang nur grobe Aussetzer, sonst landet jedes mittlere Gerät dauerhaft auf „Niedrig“.
- Der Blick von oben war flach und milchig, weil Schatten nur 41 m weit reichten und der Dunst nach 24 m begann. `Himmel.vonOben(höhe)` zieht beides mit der Flughöhe mit. Der Shader erkennt das weite Schattenbild am größeren `shadow.bias` (`schFern` in `stoffe.ts`), so braucht es keine neuen Programme. Ferne Bäume werfen dann Schatten über eine zur Sonne gedrehte Tafel.
- „Niedrig“ zeichnet direkt auf den Schirm. Dort mischt die Karte Durchscheinendes in Bildschirmwerten, und Dunkles auf Hellem wird zu schwarz (Zweige, Fleck unter der Figur). Ausgleich im Shader: `linearToOutputTexel(vec4(.5)).r>.6` ist nur auf diesem Weg wahr.
- Das Haus entstand in einem Stück von 2,5 s, so lange stand der Startbildschirm. Jetzt ist der Bau ein Generator (`baueInnen`, `haeppchen` in `kern/luft.ts`) und macht alle 60 ms Pause. Kein `setTimeout` dafür: Im Hintergrund läuft das nur einmal pro Sekunde. Nach solchen Umbauten die Welt alt gegen neu vergleichen (Prüfsummen aller Netze).
- Der Rechenteil war nie das Problem: 2000 Takte quer durchs Haus, Mitte 4,6 ms, längster 22 ms. Ruckler kamen von Grafikprogrammen und vom Hochladen.
- Ausgeblendet heißt nicht abgeschaltet: Der unsichtbare Joystick fing beim Blick von oben weiter Finger ab (`stickMitte` in `eingabe.ts`). Ein Tipp von oben landet immer, notfalls am nächsten freien Fleck.
- Klicken und Ziehen trennt ein Spielraum von 4 Pixeln (Maus) und 8 (Finger). Umsehen gleitet nach, das Mausrad ist geglättet.
- `#ort=bibliothek` beginnt das freie Herumgehen an einem Ort. Die Karte gibt diese Links aus.
- Wegweiser: Aus der Grube nie quer über die Sitzstufen zielen (`freieStrecke`). Von hinten sieht man das Ziel, drei Schritte weiter nicht mehr, und der Pfeil schickt einen im Kreis.

**Bild und Tempo**
- Schattenseiten waren grau, weil Himmels- und Bodenlicht sich aufhoben: Auf „Niedrig“ kam exakt (139, 139, 139) heraus. Jetzt blauer Himmel, warmer Boden, im Winter heller Schnee (`himmel.ts`). Scheiben spiegeln den Himmel.
- „Niedrig“ zeigt dieselben Menschen wie „Hoch“, in der groben Fernfassung. Die sind billiger als die alten Baukastenfiguren (rund 2.500 statt 10.000 bis 19.000 Dreiecke). Auch Baukastenfiguren haben ab 7 m eine grobe Fassung (`kuerzeNaechste`). Nur Geräte mit höchstens 2 GB Speicher oder nach einem Absturz behalten die einfachen Figuren (`geraetArm`).
- „Niedrig“ hat jetzt den festen Gebäudeschatten. Er wird nur beim Ortswechsel neu gerechnet.
- Nach 20 Sekunden ohne Eingabe reichen 30 Bilder je Sekunde (`Bildtakt.rast`), das schont den Akku.
- Textur für Zweige am Rand ausblenden, sonst endet der Ast am Himmel an einer geraden Kante.

**Messen**
- Auf einer Rechnung ohne Grafikkarte zählen Vergleiche, keine absoluten Werte. Auf Bedingungen warten, nicht auf Zeiten. Nach dem Start vergehen dort 40 Sekunden, bis alle Figuren umgezogen sind: Wer vorher misst, misst die falschen.
- `wege-test`, `sitz-pruefung`, `stufen-test` und `werkstatt-test` brauchen den Entwicklungsserver, alles andere läuft gegen den Bau.

## Speicher nach einem langen Rundgang (3.44.0)
- Nach zehn Runden durchs Haus lagen am PC 1065 MB auf der Grafikkarte, am Handy 580. Beim Start sind es 480 und 300. Gemessen wurde bis dahin immer nur der Start. Jetzt pendelt es sich bei rund 750 und 450 MB ein. Zählen: WebGL-Aufrufe mitschreiben und Runden drehen, bis die Zahl steht.
- Größter Brocken waren über 400 gezeichnete Plakate, Schilder und Tafeln (gut 300 MB). `kern/bilderlager.ts` packt jedes im Hintergrund als WebP (alle zusammen 10 MB). Was 12 Sekunden niemand gesehen hat, darf von der Karte, sobald das Maß voll ist (110 MB, am Handy 64). Die Pforte packt es wieder aus, wenn es ins Bild kommt. Neue Zeichenflächen, die sich nie mehr ändern: `insLager(new CanvasTexture(c))`. Was sich laufend ändert, gehört nicht hinein.
- „Zuletzt gesehen“ in Sekunden zählen, nicht in Bildern: Ein langsames Gerät räumt sonst nie auf, und gerade das braucht es.
- Ein `ImageBitmap` dreht WebGL beim Hochladen nicht mehr um. `flipY` muss schon beim Auspacken passieren (`imageOrientation`).
- Gesichter und Kleidung kommen für alle halb so groß. Das große Bild (11 MB) holt sich, wer näher als fünf Meter steht, höchstens vier Körper zugleich (`schaerfe` in `figur2.ts`). Getauscht wird das Bild in derselben Textur, so folgen alle Materialien.
- Der Oberflächenstapel belegt in voller Größe 213 MB. Rechner mit höchstens 4 GB bekommen den halben (53).
- Baukastenfiguren: 40 statt 72 Byte je Eckpunkt. Raumlicht liegt nach dem Hochladen nicht mehr doppelt im Arbeitsspeicher.
- Auch die Figuren entstehen jetzt eine nach der anderen (`Leben.baue`, `Takt.baue`, `baueCharaktere` sind Generatoren). Vor dem Startbild steht die Seite nie länger als rund 0,4 s.
- Hinter dem Lift im 1. Stock fehlten zwei Lampen, dort war es finster. Nach neuen Lampen gehört `npm run licht` dazu: am Testrechner ohne Grafikkarte 20 Minuten.
- Dieser Umbau bremste zuerst Bibliothek und Vorplatz um 45 ms je Bild, und keine Prüfung schlug an. Ursache: Die Spiegelbilder der Nachbarräume forderten alle Plakate an, das Lager räumte sie aus, die Aufnahme galt als lückenhaft und begann von vorn, ohne Ende. Jetzt dürfen fremde Räume dort ohne Plakate erscheinen (`genuegsam` in `pforte.ts`). Nach jedem Eingriff in Speicher oder Nachladen die Bildzeit in Ruhe gegen die alte Fassung messen: 14 s am Ort stehen, dann 24 Bilder.
- Auf langsamen Geräten (Mittel über 24 ms) entsteht nur in jedem dritten Bild eine Seite eines Spiegelbilds.
- Prüfwerkzeuge, die das Haus ohne Browser bauen (`haus-lade.mjs`), müssen den Generator `baueInnen` ablaufen lassen. Sonst melden sie an allen 48 Türen fehlenden Boden.
- 3.44.1: Laub blendet im Schlauch von 0,8 bis 1,6 m zwischen Kamera und Figur aus (`sicht.ts`), vorher 0,4 bis 0,85 m. Unter der Fichte am Sportplatz verdeckten die Äste sonst die Figur. Stämme und Masten bleiben beim engen Schlauch.
- 3.44.2: Restschnee auf Sportplatz und Laufbahn braucht eine dünne Schicht darunter (`reif` in `boden.ts`, Deckkraft 0,2 bis 0,4). Einzelne weiße Flecken auf Rot wirken sonst wie aufgeklebt, am deutlichsten beim Blick von oben.
- 3.44.3: Die Warteschlange für fehlende Plakate (`holen` in `pforte.ts`) wird jedes Bild geleert und neu gefüllt, das Größte im Bild zuerst. Vorher kamen zuerst die Bilder vom vorigen Ort.
- Ohne Wirkung auf die Hänger kurz nach dem Start blieben: nur ein neues Bild je Zeichnen, Packen erst nach 12 Sekunden, Spiegelaufnahme nicht zusammen mit neuen Bildern. Das liegt am Software-Zeichner der Testumgebung, also dort nicht weitersuchen.

## Eule und Eulenflug (3.45.0)

- Die Attrappe sitzt dort, wo Bernhard sie eingezeichnet hat: auf der Blechkante des vorderen Westflügels (`HEIM` in `spiel/eulenflug.ts`, x -14,72, y 13,07, z -10,7). Modell und Gelenke stehen in `welt/eule.ts`: Körperhülle, darauf einzelne Federn als kleine Streifen mit Eckpunktfarben. Attrappe und fliegende Eule teilen sich das Material, das spart Programme.
- Das fliegende Modell (rund 25 000 Dreiecke) entsteht erst beim ersten Flug, das dauert am Testrechner 22 ms. Beim Heimkommen verschwindet es, die Attrappe ist wieder da.
- Die Physik kennt von Häusern nur die unteren 9 m und vom Schuldach gar nichts. Der Flug fragt deshalb `dachhoehe(x, z)`. **Wer Dach, Turnsäle oder Dachaufbauten ändert, ändert auch diese Funktion** (`AUFBAU`, `MAST`). Nachbarhäuser kommen von selbst aus `HAUSKOERPER`, Bäume aus `BAUMORTE`, Laternen aus `LATERNENORTE`.
- Ausweichen in zwei Stufen: Über Niedriges steigt die Eule hinweg, um Hohes lenkt sie herum. Erst wenn das nicht reicht, schiebt `stoss()` sie zur Seite. Geprüft mit Zufallsflügen ohne Bild (`flug.update` in einer Schleife, 24 000 Schritte sind gut 13 Flugminuten).
- Im Flug fallen die Schatten des Beweglichen um die Eule, die festen um den Punkt am Boden voraus: `Himmel.update` nimmt dafür einen zweiten Ort. `vonOben(höhe, true)` hält die Schattenweite fest, sonst springt sie bei 20 m.
- Die Zeitglättung sucht Bewegtes im Umkreis von 60 cm. Für 1,7 m Spannweite reicht das nicht, die Flügelspitzen verschmieren. Größe je Objekt: `userData.umkreis` (`welt/nach.ts`).
- Testbilder bei angehaltenem Spiel: Die Kamerafahrt zum Dach muss zuerst ablaufen (`spiel.tick(20, .1)`), sonst zeigt das Bild noch die Figur.
- 3.45.1: Bernhard war der Flug zu schnell. Reisetempo jetzt 8,4 statt 10,5 m/s, Sturz, Steigen, Flügelschlag und Bremsen im selben Verhältnis (`vS` in `fliege()`). Wer das Tempo ändert, zieht Kameraabstand, Bildwinkel, Fächerung und Wind mit, sie rechnen alle mit dem Reisetempo.
