// Die Rahmengeschichte „Sieben Seiten“: eine Zeitkapsel, die 1998 hätte aufgehen sollen,
// ein Kapselbuch mit sieben herausgerissenen Seiten, sieben Siegel.
// Alles hier ist frei erfunden: die Kapsel, das Buch, die Kinder von 1973 und alle Personen.

import { l, t } from '../i18n';
import { el, knopf, meldung, oeffneFenster } from '../ui/dom';
import { sagt, sprich, type Antwort, type Schritt } from '../ui/gespraech';
import { klang } from '../kern/ton';
import { speichere, stand } from '../kern/stand';
import { bereich, CHARAKTERE, FUNDE, PUNKTE, type Charakter, type P3, type Zweisprachig } from './orte';
import type { Station } from './stationen';

export const WORT = 'SCHMELZ';

/** Eine der sieben Seiten: liegt in drei Teilen in einem Raum, das Siegel dazu hat die Person dort. */
export interface Seite {
  /** Bereich und zugleich Bezeichnung des Siegels */
  id: string;
  figur: string;
  buchstabe: string;
  /** Platz am Schloss, 1 bis 7 */
  stelle: number;
  titel: Zweisprachig;
  /** Wer die Seite 1973 geschrieben hat */
  kind: string;
  teile: [Zweisprachig, Zweisprachig, Zweisprachig];
  gruss: [Zweisprachig, Zweisprachig];
  /** Zwei Fragen der Spieler:in, jeweils mit Antwort */
  fragen: [Zweisprachig, Zweisprachig][];
  warten: Zweisprachig;
  /** Die Person liest aus der fertigen Seite vor */
  lesen: Zweisprachig;
  /** Wie das Siegel zu ihr kam (vor der Wende) */
  woher: Zweisprachig;
  /** Dasselbe, wenn man schon weiß, wer es war */
  spaeter: Zweisprachig;
  danach: Zweisprachig;
  /** Hinweis auf diese Person, den andere geben */
  spur: Zweisprachig;
}

const z = (de: string, en: string): Zweisprachig => ({ de, en });

export const SEITEN: Seite[] = [
  { id: 'bibliothek', figur: 'novak', buchstabe: 'S', stelle: 1, kind: 'Helga M.', titel: z('Die Seite aus der Bibliothek', 'The page from the library'),
    teile: [
      z('Ich bin die Helga. Ich lege mein Lieblingsbuch in die Kapsel. Es fehlt mir jetzt schon.', 'I am Helga. I am putting my favourite book into the capsule. I miss it already.'),
      z('1998 bin ich 36. Dann lese ich es noch einmal und schaue, ob es noch stimmt.', 'In 1998 I will be 36. Then I will read it again and see if it is still true.'),
      z('Die Gerti schreibt am längsten von uns allen. Mein Siegel kommt an die erste Stelle.', 'Gerti is writing longer than any of us. My seal goes in the first place.')],
    gruss: [z('Du kommst wegen der Kapsel. Frau Brandl hat mich vorgewarnt.', 'You are here about the capsule. Frau Brandl warned me.'),
      z('Ich habe ein Siegel, aber nicht die Seite dazu. Die liegt in drei Teilen irgendwo hier herinnen.', 'I have a seal, but not the page that goes with it. It is in three pieces somewhere in this room.')],
    fragen: [
      [z('Warum haben Sie nie danach gesucht?', 'Why did you never look for it?'), z('Hab ich. Aber wer in einer Bibliothek ein Blatt Papier sucht, braucht Hilfe.', 'I did. But anyone looking for one sheet of paper in a library needs help.')],
      [z('Was steht auf der Seite?', 'What does the page say?'), z('Das wüsste ich selbst gern. Ich kenne nur den Buchstaben am Siegel.', 'I would like to know that myself. I only know the letter on the seal.')]],
    warten: z('Die Seite ist noch nicht ganz. Untersuch die Stationen hier herinnen, drei genügen.', 'The page is not complete yet. Examine the stations in here, three are enough.'),
    lesen: z('Lass sehen. „Ich lege mein Lieblingsbuch in die Kapsel. Es fehlt mir jetzt schon.“ Das hat ein Kind geschrieben, das gern liest.', 'Let me see. “I am putting my favourite book into the capsule. I miss it already.” A child who loves reading wrote that.'),
    woher: z('Das Siegel lag an meinem ersten Schultag in meinem Postfach. Ohne Namen, nur ein Zettel: Gut aufheben.', 'The seal was in my pigeonhole on my first day here. No name, just a note: keep it safe.'),
    spaeter: z('Das Kuvert in meinem Postfach war also von ihr. Ich hätte die Schrift erkennen können, sie beschriftet jeden Schlüssel im Haus.', 'So the envelope in my pigeonhole was from her. I could have recognised the handwriting, she labels every key in the building.'),
    danach: z('Wenn alles vorbei ist, will ich wissen, welches Buch es war.', 'When this is over, I want to know which book it was.'),
    spur: z('Ms Novak in der Bibliothek hat einmal etwas im Postfach gefunden, das nicht für den Unterricht war.', 'Ms Novak in the library once found something in her pigeonhole that was not for teaching.') },
  { id: 'labor', figur: 'yildiz', buchstabe: 'C', stelle: 2, kind: 'Franz K.', titel: z('Die Seite aus dem Labor', 'The page from the lab'),
    teile: [
      z('Franz. Von mir kommt ein Glasröhrchen mit Erde vom Schulhof hinein.', 'Franz. From me there is a glass tube with soil from the schoolyard.'),
      z('Vielleicht kann man 1998 herausfinden, was alles drin ist. Ich weiß es nicht.', 'Maybe in 1998 someone can find out what is in it. I do not know.'),
      z('Die Gerti sagt, sie liest ihre Seite beim Aufmachen als Erste vor. Mein Siegel ist das zweite.', 'Gerti says she will be the first to read her page aloud at the opening. My seal is the second.')],
    gruss: [z('Einen Moment, ich schreibe das noch fertig. So. Du suchst eine Seite, richtig?', 'One moment, let me finish writing this. There. You are looking for a page, right?'),
      z('Das Siegel dazu liegt bei mir im Schrank. Die Seite selbst ist zerrissen und im Labor verteilt.', 'The seal that goes with it is in my cupboard. The page itself is torn up and scattered around the lab.')],
    fragen: [
      [z('Haben Sie die Teile nie gesucht?', 'Did you never look for the pieces?'), z('Ich suche nichts ohne Methode. Und für diese Methode hat mir bisher die Zeit gefehlt.', 'I never search without a method. And so far I have not had the time for this one.')],
      [z('Was ist das für ein Siegel?', 'What kind of seal is it?'), z('Messing, schätze ich. Ein C ist eingeprägt. Mehr sage ich erst, wenn ich die Seite gesehen habe.', 'Brass, I would guess. A C is stamped into it. I will say more once I have seen the page.')]],
    warten: z('Noch unvollständig. Drei Stationen hier im Labor, dann passt das Blatt zusammen.', 'Still incomplete. Three stations here in the lab and the sheet will fit together.'),
    lesen: z('„Ein Glasröhrchen mit Erde vom Schulhof.“ Eine Bodenprobe von 1973. Die würde ich wirklich gern untersuchen.', '“A glass tube with soil from the schoolyard.” A soil sample from 1973. I would really like to examine that.'),
    woher: z('Das Siegel hing am Schlüssel für den Chemikalienschrank. Den Schlüssel habe ich aus dem Schulwartbüro bekommen.', 'The seal was hanging on the key to the chemicals cupboard. I got that key from the caretaker’s office.'),
    spaeter: z('Sie hat das Siegel an meinen Schrankschlüssel gehängt, damit es jeden Tag jemand in der Hand hat. Kein schlechtes Versteck.', 'She hung the seal on my cupboard key so that someone would hold it every day. Not a bad hiding place.'),
    danach: z('Wenn die Kapsel offen ist: Das Röhrchen bitte nicht schütteln.', 'When the capsule is open: please do not shake the tube.'),
    spur: z('Dr. Yıldız im Labor hat an einem Schlüssel etwas hängen, das nicht zum Schrank gehört.', 'Dr. Yıldız in the lab has something on a key that does not belong to the cupboard.') },
  { id: 'klasse', figur: 'winkler', buchstabe: 'H', stelle: 3, kind: 'Brigitte S.', titel: z('Die Seite aus dem Klassenzimmer', 'The page from the classroom'),
    teile: [
      z('Brigitte. Ich gebe mein Rechenheft her. Auf Seite 12 ist ein Fehler, den hat niemand gefunden.', 'Brigitte. I am giving up my maths exercise book. There is a mistake on page 12 that nobody has found.'),
      z('In 25 Jahren sage ich, welcher es ist. Vorher nicht.', 'In 25 years I will say which one it is. Not before.'),
      z('Neben mir schreibt die Gerti und hält die Hand davor. Mein Siegel kommt an die dritte Stelle.', 'Gerti is writing next to me and covering it with her hand. My seal goes in the third place.')],
    gruss: [z('Ah, die Sache mit der Kapsel. Setz dich ruhig, wenn du willst.', 'Ah, the capsule business. Have a seat if you like.'),
      z('Unter meiner Tischlade klebt ein Siegel. Die Seite dazu steckt in Teilen hier in der Klasse, und ich finde sie nicht.', 'There is a seal stuck under my desk drawer. The page that goes with it is in pieces in this classroom, and I cannot find it.')],
    fragen: [
      [z('Seit wann klebt es dort?', 'How long has it been stuck there?'), z('Länger, als ich hier unterrichte. Ich habe den Tisch übernommen und das Siegel gleich mit.', 'Longer than I have taught here. I took over the desk, and the seal came with it.')],
      [z('Haben Sie niemanden gefragt?', 'Did you not ask anyone?'), z('Doch. Die Antwort war jedes Mal: Lass es kleben.', 'I did. The answer was always the same: leave it there.')]],
    warten: z('Da fehlt noch etwas. Drei Stationen hier in der Klasse, dann ist die Seite ganz.', 'Something is still missing. Three stations in this classroom and the page is whole.'),
    lesen: z('„Auf Seite 12 ist ein Fehler, den hat niemand gefunden.“ Jetzt will ich dieses Heft sehen.', '“There is a mistake on page 12 that nobody has found.” Now I want to see that exercise book.'),
    woher: z('Gefragt habe ich übrigens Frau Brandl. Sie hat nur gesagt: Lass es kleben, das gehört dorthin.', 'The person I asked was Frau Brandl, by the way. All she said was: leave it, it belongs there.'),
    spaeter: z('Lass es kleben, hat sie gesagt. Jetzt verstehe ich, warum sie dabei nicht hergeschaut hat.', 'Leave it there, she said. Now I understand why she did not look at me when she said it.'),
    danach: z('Seite 12. Sag mir Bescheid, wenn du das Heft in der Hand hast.', 'Page 12. Let me know when you have that exercise book in your hands.'),
    spur: z('Herr Winkler im Klassenzimmer hat etwas unter seinem Tisch, das dort nicht hingehört.', 'Herr Winkler in the classroom has something under his desk that does not belong there.') },
  { id: 'musik', figur: 'okafor', buchstabe: 'M', stelle: 4, kind: 'Wolfgang P.', titel: z('Die Seite aus dem Musiksaal', 'The page from the music room'),
    teile: [
      z('Wolfgang. Ich lege ein Notenblatt hinein. Acht Takte, selbst geschrieben.', 'Wolfgang. I am putting in a sheet of music. Eight bars, written by me.'),
      z('Gespielt hat es noch niemand. 1998 soll es jemand spielen, der es besser kann als ich.', 'Nobody has played it yet. In 1998 someone should play it who is better at it than I am.'),
      z('Die Gerti hat gefragt, ob man eine Seite später noch ändern darf. Darf man nicht. Mein Siegel ist das vierte.', 'Gerti asked whether you are allowed to change a page later. You are not. My seal is the fourth.')],
    gruss: [z('Komm herein. Leise bitte, der Flügel ist frisch gestimmt.', 'Come in. Quietly please, the grand piano has just been tuned.'),
      z('Jemand hat ein Siegel in den Flügel gelegt, schon vor Jahren. Die Seite dazu ist in drei Stücken hier im Saal.', 'Someone put a seal inside the piano, years ago. The page that goes with it is in three pieces in this room.')],
    fragen: [
      [z('Hat das Siegel den Klang gestört?', 'Did the seal spoil the sound?'), z('Ein wenig, beim tiefen C. Ich habe es herausgenommen und aufgehoben.', 'A little, on the low C. I took it out and kept it.')],
      [z('Wer legt so etwas in einen Flügel?', 'Who puts something like that in a piano?'), z('Jemand mit einem Schlüssel zu diesem Saal. Das sind nicht viele.', 'Someone with a key to this room. There are not many.')]],
    warten: z('Die Seite ist noch nicht ganz. Drei Spuren brauchst du. Ein Durchgang am Flügel zählt bei mir auch.', 'The page is not complete yet. You need three traces. A round at the piano counts with me too.'),
    lesen: z('„Acht Takte, selbst geschrieben. Gespielt hat es noch niemand.“ Das spiele ich, sobald die Kapsel offen ist.', '“Eight bars, written by me. Nobody has played it yet.” I will play it as soon as the capsule is open.'),
    woher: z('Einen Schlüssel zum Musiksaal haben nur zwei Leute. Ich bin die eine.', 'Only two people have a key to the music room. I am one of them.'),
    spaeter: z('Die andere mit dem Schlüssel war sie. Ich habe es mir gedacht und nie gefragt.', 'The other one with a key was her. I suspected it and never asked.'),
    danach: z('Acht Takte. Ich halte mir den Nachmittag frei.', 'Eight bars. I am keeping the afternoon free.'),
    spur: z('Frau Okafor im Musiksaal hat einmal etwas im Flügel gefunden.', 'Frau Okafor in the music room once found something inside the piano.') },
  { id: 'galerie', figur: 'pokorny', buchstabe: 'E', stelle: 5, kind: 'Renate H.', titel: z('Die Seite von der Galerie', 'The page from the gallery'),
    teile: [
      z('Renate. Von mir ist die Zeitung von heute. Ich habe sie nicht gelesen, nur gefaltet.', 'Renate. Mine is today’s newspaper. I did not read it, I only folded it.'),
      z('Wer sie 1998 aufschlägt, weiß mehr über heute als ich.', 'Whoever opens it in 1998 will know more about today than I do.'),
      z('Die Gerti führt das Buch. Sie sagt, sie passt darauf auf, bis wir wiederkommen. Mein Siegel ist das fünfte.', 'Gerti keeps the book. She says she will look after it until we come back. My seal is the fifth.')],
    gruss: [z('Du bist wegen 1998 hier. Das ist das Jahr, das in unserem Archiv fehlt.', 'You are here about 1998. That is the year missing from our archive.'),
      z('Ich habe ein Siegel aus der Ausstellung genommen, als ich gemerkt habe, was es ist. Die Seite dazu ist in Teilen hier auf der Galerie.', 'I took a seal out of the exhibition when I realised what it was. The page that goes with it is in pieces here on the gallery.')],
    fragen: [
      [z('Was heißt, das Jahr fehlt?', 'What do you mean, the year is missing?'), z('Es gibt einen Ordner für 1998. Er ist leer. Jemand hat ihn trotzdem ordentlich beschriftet.', 'There is a folder for 1998. It is empty. Someone labelled it neatly all the same.')],
      [z('Warum lag das Siegel in der Ausstellung?', 'Why was the seal in the exhibition?'), z('Als Leihgabe ohne Namen. So etwas sollte man in meinem Fach nicht hinnehmen. Ich habe es trotzdem getan.', 'As a loan with no name. In my subject you should not accept that. I did anyway.')]],
    warten: z('Eine halbe Quelle ist keine Quelle. Drei Stationen hier oben, dann ist die Seite lesbar.', 'Half a source is no source. Three stations up here and the page will be readable.'),
    lesen: z('„Die Zeitung von heute. Ich habe sie nicht gelesen, nur gefaltet.“ Eine ungelesene Zeitung von 1973. Besser geht es nicht.', '“Today’s newspaper. I did not read it, I only folded it.” An unread newspaper from 1973. It does not get better than that.'),
    woher: z('Der leere Ordner ist in Blockschrift beschriftet. Dieselbe Schrift steht auf jedem Sicherungskasten im Haus.', 'The empty folder is labelled in block capitals. The same writing is on every fuse box in the building.'),
    spaeter: z('Sie hat den Ordner selbst beschriftet und leer gelassen. Das ist ehrlicher als manche volle Akte.', 'She labelled the folder herself and left it empty. That is more honest than many a full file.'),
    danach: z('Ich schreibe das alles auf. Diesmal kommt es in den Ordner.', 'I am writing all of this down. This time it goes into the folder.'),
    spur: z('Dr. Pokorny auf der Galerie im ersten Stock sucht seit Langem nach dem Jahr 1998.', 'Dr. Pokorny on the first-floor gallery has been looking for the year 1998 for a long time.') },
  { id: 'garten', figur: 'ferdl', buchstabe: 'L', stelle: 6, kind: 'Karl W.', titel: z('Die Seite aus dem Schulgarten', 'The page from the school garden'),
    teile: [
      z('Karl. Ich gebe Sonnenblumenkerne in einem Kuvert dazu.', 'Karl. I am adding sunflower seeds in an envelope.'),
      z('Ich will wissen, ob sie nach 25 Jahren noch aufgehen. Bitte einsetzen und gießen.', 'I want to know whether they still sprout after 25 years. Please plant and water them.'),
      z('Die Gerti will einmal weit weg. Ich bleibe lieber da. Mein Siegel kommt an die sechste Stelle.', 'Gerti wants to go far away one day. I would rather stay. My seal goes in the sixth place.')],
    gruss: [z('Grüß dich. Du schaust aus, als würdest du etwas suchen.', 'Hello there. You look like you are searching for something.'),
      z('Ich hab beim Umgraben eine Blechdose gefunden, mit einem Siegel drin. Die Seite dazu liegt in drei Teilen im Garten.', 'I found a tin while digging, with a seal inside. The page that goes with it is in three pieces in the garden.')],
    fragen: [
      [z('Waren Sie 1998 schon hier?', 'Were you already here in 1998?'), z('Freilich. Das Fest war angesagt, die Bänke sind schon gestanden. Am nächsten Tag hat es geheißen: abgesagt.', 'Of course. The celebration was announced, the benches were already set up. The next day they said: cancelled.')],
      [z('Wo war die Dose?', 'Where was the tin?'), z('Beim hinteren Hochbeet, eine Spatentiefe unten. Die Dose war nicht alt, das hat mich gewundert.', 'By the raised bed at the back, one spade deep. The tin was not old, which surprised me.')]],
    warten: z('Das braucht noch. Drei Stationen im Garten, dann hast du die Seite beisammen.', 'It needs a bit longer. Three stations in the garden and you will have the page together.'),
    lesen: z('„Sonnenblumenkerne. Bitte einsetzen und gießen.“ Das mach ich. Versprechen kann ich nichts, aber ich setz sie ein.', '“Sunflower seeds. Please plant and water them.” I will. I cannot promise anything, but I will plant them.'),
    woher: z('Wer die Dose vergraben hat, hat gewusst, wo ich jedes Frühjahr umgrabe. Das wissen nur Leute vom Haus.', 'Whoever buried the tin knew where I dig every spring. Only people from the school know that.'),
    spaeter: z('Die Gerti also. Sie hat mir jedes Jahr beim Umgraben zugeschaut und nie etwas gesagt.', 'So it was Gerti. She watched me dig every year and never said a word.'),
    danach: z('Komm im Sommer wieder. Dann siehst du, ob die Kerne noch etwas können.', 'Come back in summer. Then you will see whether the seeds still have it in them.'),
    spur: z('Der Ferdl im Schulgarten hat beim Umgraben etwas gefunden, das nicht in ein Beet gehört.', 'Ferdl in the school garden found something while digging that does not belong in a flower bed.') },
  { id: 'turnsaal', figur: 'sanja', buchstabe: 'Z', stelle: 7, kind: 'Monika T.', titel: z('Die Seite aus dem Turnsaal', 'The page from the gym'),
    teile: [
      z('Monika. Ich lege mein Springseil hinein. Der eine Griff ist geklebt.', 'Monika. I am putting in my skipping rope. One handle is glued.'),
      z('Mit 36 kann ich sicher nicht mehr so springen. Aber ich probiere es beim Aufmachen.', 'At 36 I will surely not be able to jump like this any more. But I will try at the opening.'),
      z('Die Gerti hat gesagt, wer 1998 nicht kommt, ist feig. Mein Siegel ist das letzte.', 'Gerti said anyone who does not come in 1998 is a coward. My seal is the last.')],
    gruss: [z('Hallo. Du kommst von Frau Brandl, oder? Sie hat gesagt, dass jemand fragen wird.', 'Hello. Frau Brandl sent you, right? She said someone would come asking.'),
      z('Im Erste-Hilfe-Koffer war ein Siegel, ganz unten. Die Seite dazu ist zerrissen und liegt irgendwo im Turnsaal.', 'There was a seal in the first-aid kit, right at the bottom. The page that goes with it is torn up and somewhere in the gym.')],
    fragen: [
      [z('Wie kommt ein Siegel in den Koffer?', 'How does a seal get into the kit?'), z('Das frage ich mich auch. Ich kontrolliere ihn jede Woche, und eines Tages war es da.', 'I ask myself the same. I check it every week, and one day it was there.')],
      [z('Haben Sie es jemandem gezeigt?', 'Did you show it to anyone?'), z('Nur Frau Brandl. Sie hat gesagt, ich soll es gut aufheben, und ist gegangen.', 'Only Frau Brandl. She told me to keep it safe and walked off.')]],
    warten: z('Noch nicht ganz. Drei Spuren brauchst du hier. Ein Durchgang Freiwürfe zählt auch als eine.', 'Not quite yet. You need three traces here. A round of free throws counts as one too.'),
    lesen: z('„Mein Springseil. Der eine Griff ist geklebt.“ Und sie wollte mit 36 noch einmal springen. Das gefällt mir.', '“My skipping rope. One handle is glued.” And she wanted to jump once more at 36. I like that.'),
    woher: z('Den Koffer füllt außer mir nur eine Person auf. Sie hat für jede Tür hier einen Schlüssel.', 'Apart from me, only one person restocks that kit. She has a key for every door here.'),
    spaeter: z('Sie hat das Siegel in den Koffer gelegt, damit es jemand findet, der genau hinschaut. Ich habe nur nie weitergefragt.', 'She put the seal in the kit so that someone who looks closely would find it. I just never asked further.'),
    danach: z('Wenn das Seil in der Kapsel noch hält, hänge ich es im Turnsaal auf.', 'If the rope in the capsule still holds, I will hang it up in the gym.'),
    spur: z('Coach Sanja im Turnsaal hat im Erste-Hilfe-Koffer etwas gefunden, das kein Pflaster ist.', 'Coach Sanja in the gym found something in the first-aid kit that is not a plaster.') },
];

/** Das Deckblatt (Vorplatz) und Frau Brandls eigene Seite (Atrium): je drei Teile, aber kein Siegel. */
const DECKBLATT: [Zweisprachig, Zweisprachig, Zweisprachig] = [
  z('Kapselbuch der 1A. Verschlossen im Juni 1973. Zu öffnen im Juni 1998.', 'Capsule book of class 1A. Sealed in June 1973. To be opened in June 1998.'),
  z('Sieben Siegel. Sieben Kinder hüten je eines. Jede Seite nennt die Stelle ihres Siegels am Schloss. Das Buch führt G. B.', 'Seven seals. Seven children keep one each. Every page names the place of its seal on the lock. The book is kept by G. B.'),
  z('Auf der Rückseite steht mit Bleistift, viel später geschrieben: Bibliothek, Labor, Klasse, Musiksaal, Galerie, Garten, Turnsaal.', 'On the back, in pencil and written much later: library, lab, classroom, music room, gallery, garden, gym.'),
];
const GERTI: [Zweisprachig, Zweisprachig, Zweisprachig] = [
  z('Ich bin die Gerti und führe das Buch. Ich lege mein Zeugnis hinein, damit man später sieht, wie ich war.', 'I am Gerti and I keep the book. I am putting in my school report so that people can see later what I was like.'),
  z('1998 bin ich längst nicht mehr hier. Ich fahre zur See und war dann schon überall.', 'By 1998 I will be long gone from here. I am going to sea and will have been everywhere by then.'),
  z('Wer in 25 Jahren noch auf der Schmelz sitzt, hat etwas falsch gemacht. Ich sicher nicht.', 'Anyone still sitting on the Schmelz in 25 years has done something wrong. Certainly not me.'),
];
const NOTIZ_1998 = z(
  'Juni 1998. Das Fest war angesetzt. Am Abend davor hat Frau Brandl ihre eigene Seite gelesen. Sie hat die sieben Seiten herausgerissen, zerteilt und mit den Siegeln im Haus verteilt. Ohne Seiten kennt niemand die Reihenfolge am Schloss. Die Öffnung wurde abgesagt.',
  'June 1998. The celebration was planned. The evening before, Frau Brandl read her own page. She tore out the seven pages, cut them up and spread them around the building together with the seals. Without the pages nobody knows the order on the lock. The opening was cancelled.');

const ORDNUNG = { de: ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte'], en: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'] };
/** Ein Durchgang dieses Minispiels zählt im Raum als eine Spur. */
const SPIEL_SPUR: Record<string, string> = { musik: 'klavier', turnsaal: 'freiwurf' };

const BRANDL = {
  intro: [
    sagt(z('Du bist pünktlich. Ich bin Frau Brandl, die Schulwartin. Ich brauche jemanden, der Fragen stellt.', 'You are on time. I am Frau Brandl, the caretaker. I need someone who asks questions.')),
    sagt(z('Am Dach steht eine Zeitkapsel von 1973. Sie hätte 1998 aufgehen sollen. Ist sie nie.', 'There is a time capsule from 1973 on the roof. It should have been opened in 1998. It never was.')),
    { wahl: [
      { text: z('Warum nicht?', 'Why not?'), folgt: [sagt(z('Das stand in diesem Buch. Jetzt fehlen sieben Seiten.', 'That was written in this book. Now seven pages are missing.'))] },
      { text: z('Was soll ich tun?', 'What should I do?'), folgt: [sagt(z('Lesen. Das Kapselbuch hat sieben Seiten zu wenig. Finde sie.', 'Read. The capsule book is seven pages short. Find them.'))] },
      { text: z('Warum fragen Sie mich?', 'Why are you asking me?'), folgt: [sagt(z('Weil du neu fragst. Wir anderen haben uns an die Kapsel gewöhnt.', 'Because your questions are new. The rest of us have got used to the capsule.'))] },
    ] },
    sagt(z('Nimm das Buch. Die erste Spur ist gleich hier am Vorplatz: Jemand hat das Deckblatt zerrissen.', 'Take the book. The first trace is right here on the forecourt: someone tore up the cover sheet.')),
  ] as Schritt[],
  /** letzter Satz, wenn am Vorplatz keine Station steht */
  introGanz: z('Nimm das Buch. Das zerrissene Deckblatt habe ich schon geklebt. Geh hinein und frag die Leute im Haus.', 'Take the book. I have already taped the torn cover sheet. Go inside and ask the people in the building.'),
  unterwegs: z('Frag die Leute im Haus. Ich sperre dir jede Tür auf, mehr kann ich nicht tun.', 'Ask the people in the building. I will unlock any door for you, that is all I can do.'),
  wartet: z('Geh nur. Ich bleibe hier, bis du alle sieben hast.', 'Go on. I will stay here until you have all seven.'),
  ihreSeite: z('Meine Seite liegt in drei Stücken hier im Atrium. Lies sie ruhig. Sie gehört auch hinein.', 'My page is in three pieces here in the atrium. Go ahead and read it. It belongs in there too.'),
  fehltNoch: z('Sieben Siegel. Jetzt fehlt nur noch meine Seite, die Stücke sind hier im Atrium.', 'Seven seals. Now only my page is missing, the pieces are here in the atrium.'),
  dach: z('Die Reihenfolge steht auf den Seiten. Mach du auf, ich schaue zu.', 'The order is on the pages. You open it, I will watch.'),
  ende: z('Im Sommer sperre ich hier zum letzten Mal zu. Die Kapsel ist dann nicht mehr mein Geheimnis. Danke.', 'This summer I will lock up here for the last time. The capsule will no longer be my secret. Thank you.'),
};

/** Personen, in deren Raum keine Station steht, haben die Seite schon beisammen. */
const SEITE_DA: Record<string, Zweisprachig> = {
  bibliothek: z('Die Seite ist zwischen zwei Büchern gesteckt. Ich habe sie schon geklebt. Hier.', 'The page was stuck between two books. I have already taped it. Here.'),
  labor: z('Die Seite habe ich beim Aufräumen gefunden und zusammengeklebt. Hier ist sie.', 'I found the page while tidying up and taped it together. Here it is.'),
  klasse: z('Die Seite ist hinter der Tafel hervorgekommen. In drei Stücken, jetzt ist sie wieder ganz.', 'The page turned up behind the board. In three pieces, now it is whole again.'),
  musik: z('Deine Seite habe ich schon. Sie war zwischen den Noten, und geklebt ist sie auch.', 'I already have your page. It was between the sheet music, and it is taped too.'),
  galerie: z('Eine Seite davon habe ich gefunden und geklebt. Nimm sie bitte vorsichtig.', 'I found one page of it and taped it. Please take it carefully.'),
  garten: z('Ich glaub, das hier. Ist im Gartenhaus gelegen, ich hab es zusammengeklebt.', 'This, I think. It was lying in the garden shed, I taped it together.'),
  turnsaal: z('Ich habe die Seite schon. Sie war im Gerätekasten, jetzt ist sie wieder geklebt.', 'I already have the page. It was in the equipment locker, now it is taped again.'),
};

const BRIEF: Zweisprachig[] = [
  z('Schmelz, Juni 1973. An uns in 25 Jahren, und an alle, die beim Aufmachen dabei sind.', 'Schmelz, June 1973. To us in 25 years, and to everyone who is there for the opening.'),
  z('Wir sind die Ersten hier. Es riecht noch nach Farbe, und der Turnsaal hallt.', 'We are the first ones here. It still smells of paint, and the gym echoes.'),
  z('Wir wissen nicht, was aus uns geworden ist. Vielleicht etwas ganz anderes, als auf unseren Seiten steht.', 'We do not know what has become of us. Perhaps something quite different from what our pages say.'),
  z('Sieben Siegel haben wir verteilt, damit wir miteinander reden müssen, bevor das hier jemand liest.', 'We handed out seven seals so that we would have to talk to each other before anyone reads this.'),
  z('Legt etwas dazu und macht die Kapsel wieder zu. Die Nächsten sollen auch etwas finden.', 'Add something and close the capsule again. The next ones should find something too.'),
];
const BRIEF_VON = z('Brief von 1973', 'Letter from 1973'), KAPSEL = z('Die Zeitkapsel', 'The time capsule');
const SAETZE: Record<string, Zweisprachig> = {
  satz1: z('Es ist in Ordnung, wenn es anders kommt.', 'It is all right if things turn out differently.'),
  satz2: z('Fragt die Leute im Haus. Sie wissen mehr, als auf den Tafeln steht.', 'Ask the people in the building. They know more than the signs say.'),
  satz3: z('Ich war dabei, als sie aufgegangen ist.', 'I was there when it opened.'),
};
const ERFUNDEN_QUEST = z('Diese Geschichte, die Zeitkapsel und alle Personen sind erfunden. Was auf den Wissenstafeln und Plakaten im Haus steht, ist belegt. Die Aufgaben stammen von einer Lehrperson.', 'This story, the time capsule and all characters are made up. What the information signs and posters in the building say is documented. The tasks come from a teacher.');
const ERFUNDEN = z('Diese Geschichte, die Zeitkapsel und alle Personen sind erfunden. Was auf den Tafeln und Plakaten steht, ist belegt.', 'This story, the time capsule and all characters are made up. What the signs and posters say is documented.');

export const figur = (id: string) => CHARAKTERE.find((c) => c.id === id)!;
export const bereichName = (id: string) => l(bereich(id).name);
/** Was die Spieler:in in die Kapsel gelegt hat, als lesbarer Text. */
export function beitragText(): string {
  const b = stand.beitrag;
  if (!b) return '';
  if (b.startsWith('fund:')) { const f = FUNDE.find((x) => x.id === b.slice(5)); return f ? `${l(f.name)}.` : ''; }
  return SAETZE[b] ? l({ de: `ein Zettel mit dem Satz „${SAETZE[b].de}“`, en: `a note that says “${SAETZE[b].en}”` }) : '';
}

/** Was die Geschichte von der Bühne braucht: Kamera, Deckel, Aufstellung der Figuren. */
export interface Regie {
  /** Kamera an der Kapsel: 'schloss' = nah, 'rund' = langsamer Halbkreis, null = wieder normal */
  kapselKamera: (art: 'schloss' | 'rund' | null) => void;
  deckel: (offen: boolean) => void;
  /** Figuren neu aufstellen (Frau Brandl wandert, am Ende kommen vielleicht alle aufs Dach) */
  stelle: () => void;
  /** kurz abblenden und währenddessen f ausführen */
  blende: (f: () => void) => void;
  abschlusscode: () => void;
}

/** Mit eigenem Material einer Lehrperson: Die Zahl der Stationen je Raum ist offen, auch null. */
export interface Eigenes { titel: string; schluss: string }

export class Geschichte {
  private bekannt = new Map<string, number>();
  constructor(public aktiv: boolean, private stationen: () => Station[], private istGeloest: (id: string) => boolean, private nachAenderung: () => void, private regie: Regie, readonly eigenes: Eigenes | null = null) {
    for (const id of this.buchBereiche) this.bekannt.set(id, this.teile(id));
  }

  /** Bereiche, in denen Stationen ein Stück Papier bringen */
  private get buchBereiche() { return ['vorplatz', 'atrium', ...SEITEN.map((a) => a.id)]; }

  zaehle(id: string): { geloest: number; noetig: number; gesamt: number } {
    const s = this.stationen().filter((x) => x.bereich === id);
    // Beim eigenen Material zählt nur das Material, ein Minispiel ersetzt keine Aufgabe
    const spiel = !this.eigenes && SPIEL_SPUR[id] && (stand.best[SPIEL_SPUR[id]] !== undefined || stand.gespielt.includes(SPIEL_SPUR[id])) ? 1 : 0;
    return { geloest: s.filter((x) => this.istGeloest(x.aufgabe.id)).length + spiel, noetig: Math.min(3, s.length), gesamt: s.length };
  }
  /** Wie viele Drittel einer Seite im Buch sind (0 bis 3). */
  teile(id: string): number {
    const { geloest, noetig } = this.zaehle(id);
    return noetig === 0 ? (this.ohneStation(id) ? 3 : 0) : Math.floor((3 * Math.min(geloest, noetig)) / noetig);
  }
  /** Bereich ohne Aufgabe: Die Seite kommt aus dem Gespräch. Ist sie schon im Buch? */
  private ohneStation(id: string): boolean {
    return id === 'vorplatz' ? stand.gesprochen.includes('brandl') : id === 'atrium' ? stand.wende : stand.siegel.includes(id);
  }
  leer(id: string) { return this.zaehle(id).noetig === 0; }
  /** Gibt es in diesem Bereich nichts mehr zu lösen? */
  ganz(id: string) { return this.leer(id) || this.teile(id) === 3; }
  /** Stationen, die für die Geschichte nicht nötig waren und noch offen sind */
  get offene() { return this.stationen().filter((s) => !this.istGeloest(s.aufgabe.id)); }

  get alleSiegel() { return SEITEN.every((a) => stand.siegel.includes(a.id)); }
  /** Wo Frau Brandl gerade steht. */
  get brandlOrt(): 'vorplatz' | 'atrium' | 'dach' {
    if (!this.aktiv || (stand.siegel.length < 4 && !stand.wende)) return 'vorplatz';
    return stand.kapsel || (this.alleSiegel && stand.wende && this.ganz('atrium')) ? 'dach' : 'atrium';
  }
  /** Stehen die sieben gerade bei der Kapsel? */
  get alleAmDach() { return this.aktiv && stand.kapsel && stand.entscheidung === 'alle' && !stand.beitrag; }
  /** Weiß man schon, wo diese Seite zu suchen ist? */
  kennt(id: string) { return stand.besucht.includes(id) || stand.spuren.includes(id) || this.ganz('vorplatz') || this.teile(id) > 0; }

  private naechsteStation(id: string, pos: { x: number; y: number; z: number }): P3 | null {
    const s = this.stationen().filter((x) => x.bereich === id && !this.istGeloest(x.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
    return s ? (s.pos.toArray() as P3) : null;
  }

  /** Was als Nächstes zu tun ist: Text und Ziel für den Wegweiser. Zahlen stehen im Kapselbuch, nicht hier. */
  ziel(pos: { x: number; y: number; z: number }, hier = ''): { text: string; unter: string; ort: P3 | null } {
    if (!this.aktiv) {
      const offen = this.stationen().filter((s) => !this.istGeloest(s.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
      return offen ? { text: offen.aufgabe.titel || offen.aufgabe.fach || t().station, unter: bereichName(offen.bereich), ort: offen.pos.toArray() as P3 } : { text: t().alleGeloest, unter: '', ort: null };
    }
    const brandl = figur('brandl'), x = t();
    if (!stand.gesprochen.includes('brandl')) return { text: x.reden(brandl.name), unter: bereichName('vorplatz'), ort: brandl.ort };
    if (stand.kapsel && stand.beitrag) {
      const n = this.eigenes ? this.offene.sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never)) : [];
      return n.length ? { text: x.nochOffen(n.length), unter: bereichName(n[0].bereich), ort: n[0].pos.toArray() as P3 } : { text: x.zielEnde, unter: x.zielEndeUnter, ort: null };
    }
    if (stand.kapsel) return { text: x.zielKapselOffen, unter: bereichName('dach'), ort: PUNKTE.kapsel };
    if (stand.siegel.length >= 4 && !stand.wende) return { text: x.reden(brandl.name), unter: bereichName('atrium'), ort: brandl.ort };
    if (this.alleSiegel && !this.ganz('atrium')) return { text: x.seiteBrandl, unter: bereichName('atrium'), ort: this.naechsteStation('atrium', pos) };
    if (this.alleSiegel) return { text: x.zielKapsel, unter: bereichName('dach'), ort: PUNKTE.kapsel };
    // Prolog: die erste Spur liegt neben Frau Brandl
    const nochNichts = !this.buchBereiche.some((b) => this.teile(b) > 0) && !SEITEN.some((a) => stand.gesprochen.includes(a.figur));
    if (nochNichts && !this.ganz('vorplatz')) return { text: this.eigenes ? x.zielErsteSpurFrei : x.zielErsteSpur, unter: bereichName('vorplatz'), ort: this.naechsteStation('vorplatz', pos) };
    // Wo man gerade steht, hat Vorrang; sonst die nächste Person mit einem Siegel
    if ((hier === 'vorplatz' || hier === 'atrium') && !this.ganz(hier)) return { text: this.seitenTitel(hier), unter: bereichName(hier), ort: this.naechsteStation(hier, pos) };
    const offen = SEITEN.filter((a) => !stand.siegel.includes(a.id));
    const abst = (a: Seite) => { const o = figur(a.figur).ort; return Math.hypot(o[0] - pos.x, o[2] - pos.z) + Math.abs(o[1] - pos.y) * 4; };
    const a = offen.find((s) => s.id === hier) ?? offen.sort((p, q) => abst(p) - abst(q))[0];
    const c = figur(a.figur);
    if (!stand.gesprochen.includes(a.figur)) return { text: x.reden(c.name), unter: bereichName(a.id), ort: c.ort };
    if (this.ganz(a.id)) return { text: x.zielBring(c.name), unter: bereichName(a.id), ort: c.ort };
    return { text: l(a.titel), unter: bereichName(a.id), ort: this.naechsteStation(a.id, pos) ?? c.ort };
  }

  seitenTitel(id: string): string {
    if (id === 'vorplatz') return t().deckblatt;
    if (id === 'atrium') return stand.wende ? t().seiteBrandl : t().seiteOhneNamen;
    return l(SEITEN.find((a) => a.id === id)!.titel);
  }

  /** Hat diese Figur gerade etwas Neues zu sagen? (heller Punkt) */
  ruft(id: string): boolean {
    if (!this.aktiv) return false;
    if (id === 'brandl') return !stand.gesprochen.includes('brandl') || (stand.siegel.length >= 4 && !stand.wende) || (stand.kapsel && !stand.beitrag);
    if (!stand.gesprochen.includes('brandl')) return false;
    const a = SEITEN.find((x) => x.figur === id)!;
    if (stand.siegel.includes(a.id)) return false;
    return !stand.gesprochen.includes(id) || this.ganz(a.id);
  }

  /** Nach einer gelösten Station oder einem Minispiel: Ist ein neues Stück Papier im Buch? */
  pruefeSeiten() {
    if (!this.aktiv) return;
    for (const id of this.buchBereiche) {
      const neu = this.teile(id), alt = this.bekannt.get(id) ?? 0;
      this.bekannt.set(id, neu);
      if (this.leer(id)) continue;
      if (neu <= alt || !stand.gesprochen.includes('brandl')) continue;
      const a = SEITEN.find((s) => s.id === id);
      if (a && stand.siegel.includes(id)) continue;
      klang.spur();
      if (neu < 3) { meldung(t().teilGesichert, this.seitenTitel(id), 'journal'); continue; }
      klang.thema(Math.max(1, stand.siegel.length), 0.35);
      meldung(t().seiteGanz, a ? t().zielBring(figur(a.figur).name) : this.seitenTitel(id), 'journal');
    }
  }

  rede(c: Charakter) {
    const merke = () => { if (!stand.gesprochen.includes(c.id)) { stand.gesprochen.push(c.id); speichere(); } this.nachAenderung(); };
    if (!this.aktiv) { sprich(c, [sagt(this.eigenes ? z('Hallo. Hier gibt es nur Stationen, keine Geschichte. Viel Erfolg.', 'Hello. There are only stations here, no story. Good luck.') : z('Hallo. In diesem Paket gibt es keine Geschichte, nur Stationen. Viel Erfolg.', 'Hello. This pack has no story, only stations. Good luck.'))]); return; }
    if (c.id === 'brandl') { this.redeBrandl(c, merke); return; }
    if (!stand.gesprochen.includes('brandl')) { sprich(c, [sagt(z('Hat dich Frau Brandl schon gefunden? Sie steht am Vorplatz und sucht jemanden.', 'Has Frau Brandl found you yet? She is on the forecourt, looking for someone.'))]); return; }
    const a = SEITEN.find((x) => x.figur === c.id)!;
    if (stand.siegel.includes(a.id)) { sprich(c, [sagt(a.danach)]); return; }
    const neu = !stand.gesprochen.includes(c.id);
    if (!this.ganz(a.id)) {
      sprich(c, neu ? [sagt(a.gruss[0]), sagt(a.gruss[1]), { wahl: a.fragen.map(([frage, antwort]) => ({ text: frage, folgt: [sagt(antwort)] })) }] : [sagt(this.eigenes ? this.wartet(a) : a.warten)], merke);
      return;
    }
    // Übergabe: vorlesen, sagen, woher das Siegel kam, und auf die nächste Person zeigen
    const weiter = SEITEN.filter((s) => s.id !== a.id && !stand.siegel.includes(s.id) && !this.kennt(s.id))[0];
    const uebergabe = this.leer(a.id)
      ? [...(neu ? [sagt(a.gruss[0])] : []), sagt(SEITE_DA[a.id]), sagt(z(a.lesen.de.replace(/^Lass sehen\. /, ''), a.lesen.en.replace(/^Let me see\. /, '')))]
      : [...(neu ? [sagt(a.gruss[0])] : []), sagt(a.lesen)];
    sprich(c, [...uebergabe, sagt(stand.wende ? a.spaeter : a.woher), ...(weiter ? [sagt(weiter.spur)] : [])], () => {
      stand.siegel.push(a.id);
      if (weiter) stand.spuren.push(weiter.id);
      speichere(); // merke() speichert nur beim ersten Gespräch
      merke();
      this.zeigeSiegel(a);
    });
  }

  /** Was im Raum noch fehlt, passend zur Zahl der Stationen im eigenen Material. */
  private wartet(a: Seite): Zweisprachig {
    const { geloest, noetig } = this.zaehle(a.id), n = noetig - geloest;
    const satz = z(n === 1 ? 'Eine Station hier fehlt dir noch.' : `${n === 2 ? 'Zwei' : 'Drei'} Stationen hier fehlen dir noch.`, n === 1 ? 'You still need one station here.' : `You still need ${n === 2 ? 'two' : 'three'} stations here.`);
    const anfang = (s: string) => s.slice(0, s.indexOf('. ') + 1);
    return z(`${anfang(a.warten.de)} ${satz.de}`, `${anfang(a.warten.en)} ${satz.en}`);
  }

  private redeBrandl(c: Charakter, merke: () => void) {
    if (!stand.gesprochen.includes('brandl')) {
      sprich(c, this.leer('vorplatz') ? [...BRANDL.intro.slice(0, -1), sagt(BRANDL.introGanz)] : BRANDL.intro, () => { merke(); meldung(t().buchErhalten, document.body.classList.contains('touch') ? t().buchTouch : t().buchTaste, 'journal'); });
      return;
    }
    if (stand.kapsel) { if (stand.beitrag) sprich(c, [sagt(BRANDL.ende)]); else this.finale(); return; }
    if (stand.siegel.length >= 4 && !stand.wende) { this.wende(c, merke); return; }
    if (this.brandlOrt === 'dach') { sprich(c, [sagt(BRANDL.dach)]); return; }
    if (this.alleSiegel) { sprich(c, [sagt(BRANDL.fehltNoch)]); return; }
    if (stand.wende) { sprich(c, [sagt(BRANDL.wartet), ...(this.ganz('atrium') ? [] : [sagt(BRANDL.ihreSeite)])]); return; }
    sprich(c, [sagt(BRANDL.unterwegs)]);
  }

  /** Wendepunkt nach vier Siegeln: Frau Brandl erzählt, was 1998 war. */
  private wende(c: Charakter, merke: () => void) {
    const einstieg: Antwort[] = [
      { text: z('Sie waren das. 1998.', 'It was you. In 1998.'), folgt: [sagt(z('Ja.', 'Yes.'))] },
      ...(this.ganz('vorplatz') ? [{ text: z('Im Buch steht G. B. Das sind Sie.', 'The book says G. B. That is you.'), folgt: [sagt(z('Gerti Brandl. So hat mich lang niemand mehr genannt.', 'Gerti Brandl. Nobody has called me that for a long time.'))] }] : []),
      { text: z('Ich weiß noch nichts. Erzählen Sie.', 'I do not know anything yet. Tell me.'), folgt: [sagt(z('Dann sag ich es dir, bevor es ein anderer tut.', 'Then I will tell you before someone else does.'))] },
    ];
    sprich(c, [
      sagt(z('Du hast vier. Dann hast du gehört, was die Leute über ihr Siegel sagen.', 'You have four. So you have heard what people say about their seals.')),
      { wahl: einstieg },
      sagt(z('Ich war elf, als wir die Kapsel zugemacht haben. Erste Klasse, 1973. Ich habe das Buch geführt.', 'I was eleven when we closed the capsule. First year, 1973. I kept the book.')),
      sagt(z('1998 war ich hier Schulwartin. Am Abend vor dem Fest habe ich das Buch aufgeschlagen und meine Seite gelesen.', 'In 1998 I was the caretaker here. The evening before the celebration I opened the book and read my page.')),
      sagt(z('Da steht, dass ich sicher nicht hier bleibe. Am nächsten Tag hätten das alle gehört, und ich wäre daneben gestanden.', 'It says I would certainly not stay here. The next day everyone would have heard it, with me standing right there.')),
      sagt(z('Ich habe die Seiten herausgerissen und die Siegel verteilt. Ohne Seiten kein Schloss, ohne Schloss kein Fest.', 'I tore out the pages and spread the seals around. No pages, no lock. No lock, no celebration.')),
      { wahl: [
        { text: z('Das war feig.', 'That was cowardly.'), folgt: [sagt(z('Ja. Das sage ich mir seit damals selbst.', 'Yes. I have been telling myself that ever since.'))] },
        { text: z('Das verstehe ich.', 'I understand that.'), folgt: [sagt(z('Sag das nicht zu schnell. Sieben Leute haben damals umsonst gewartet.', 'Do not say that too quickly. Seven people waited for nothing back then.'))] },
        { text: z('Warum erzählen Sie es jetzt?', 'Why are you telling this now?'), folgt: [sagt(z('Im Sommer gehe ich in Pension. Ich will den Schlüsselbund nicht so abgeben.', 'I retire this summer. I do not want to hand in my keys like this.'))] },
      ] },
      sagt(this.leer('atrium') ? z('Drei Siegel fehlen dir noch. Meine Seite gebe ich dir gleich mit. Die gehört auch hinein.', 'You still need three seals. I will give you my page now. It belongs in there too.')
        : z('Drei Siegel fehlen dir noch. Und meine Seite liegt in Stücken hier im Atrium. Die gehört auch hinein.', 'You still need three seals. And my page is in pieces here in the atrium. It belongs in there too.')),
    ], () => { stand.wende = true; speichere(); merke(); meldung(t().buchNeu, '1998', 'journal'); });
  }

  /** Die Zeitkapsel am Dach. */
  kapsel() {
    if (stand.kapsel) { if (stand.beitrag) zeigeBrief(!!this.eigenes); else this.finale(); return; }
    const x = t();
    if (!this.alleSiegel || !stand.wende || !this.ganz('atrium')) {
      const w = oeffneFenster({ titel: x.kapsel, klasse: 'schmal' });
      const text = !this.alleSiegel ? x.kapselLeer(stand.siegel.length) : !stand.wende ? x.kapselBrandl : x.kapselSeite;
      w.inhalt.append(el('p', '', text), siegelLeiste());
      const b = knopf(x.weiter, 'haupt', w.schliessen);
      w.fuss.append(b); setTimeout(() => b.focus(), 30);
      return;
    }
    // Buchstabenschloss: Die Kamera bleibt an der Kapsel, das Fenster steht daneben
    let offen = false;
    this.regie.kapselKamera('schloss');
    const w = oeffneFenster({ titel: x.schloss, klasse: 'akte schloss', beiZu: () => { if (!offen) this.regie.kapselKamera(null); } });
    let vorrat = 'LZEHSMC'.split('').map((b, i) => ({ b, i, da: true }));
    let gelegt: { b: string; i: number }[] = [];
    const faecher = el('div', 'schloss-faecher'), steine = el('div', 'schloss-steine');
    const text = el('p', '', x.schlossHilfe);
    text.setAttribute('aria-live', 'polite');
    const zeichne = (fokus = -1) => {
      faecher.replaceChildren(...WORT.split('').map((_, k) => {
        const g = gelegt[k], b = el('button', `siegelstein ${g ? '' : 'leer'}`, el('span', '', g?.b ?? ''));
        b.type = 'button'; b.disabled = !g; b.setAttribute('aria-label', g ? `${k + 1}: ${g.b}` : `${k + 1}`);
        b.onclick = () => { klang.klick(); vorrat[g.i].da = true; gelegt = gelegt.filter((y) => y !== g); zeichne(g.i); };
        return b;
      }));
      steine.replaceChildren(...vorrat.map((v) => {
        const b = el('button', `siegelstein ${v.da ? '' : 'leer'}`, el('span', '', v.da ? v.b : ''));
        b.type = 'button'; b.disabled = !v.da; b.setAttribute('aria-label', v.b);
        b.onclick = () => {
          klang.klick(); v.da = false; gelegt.push({ b: v.b, i: v.i }); zeichne(v.i);
          if (gelegt.length < WORT.length) return;
          if (gelegt.map((g) => g.b).join('') === WORT) {
            stand.kapsel = true; speichere(); klang.siegel(); offen = true;
            faecher.classList.add('offen');
            setTimeout(() => { w.schliessen(); this.nachAenderung(); this.finale(); }, 900);
          } else {
            klang.falsch(); text.textContent = x.schlossFalsch;
            setTimeout(() => { vorrat.forEach((y) => { y.da = true; }); gelegt = []; zeichne(0); }, 700);
          }
        };
        return b;
      }));
      // Tastatur: Der Fokus bleibt bei den Steinen
      if (fokus >= 0) ((steine.children[fokus] as HTMLButtonElement).disabled ? steine.querySelector<HTMLElement>('button:not(:disabled)') : (steine.children[fokus] as HTMLElement))?.focus();
    };
    zeichne();
    const nach = el('details', 'schloss-buch', el('summary', '', x.schlossBuch), el('ul', '', ...[...SEITEN].sort((p, q) => p.kind.localeCompare(q.kind)).map((a) => el('li', '', el('b', '', a.buchstabe), el('span', '', `${a.kind}: ${l(a.teile[2]).split('. ').slice(-1)[0]}`)))));
    w.inhalt.append(text, faecher, steine, nach);
    setTimeout(() => steine.querySelector<HTMLElement>('button')?.focus(), 30);
  }

  /** Öffnung, Brief, Beitrag. Lässt sich nach einem Neuladen an derselben Stelle fortsetzen. */
  private finale() {
    const c = figur('brandl'), r = this.regie;
    r.kapselKamera('rund');
    if (stand.entscheidung) r.deckel(true);
    const auf: Schritt = { wer: KAPSEL, text: z('Der Deckel hebt sich. Innen ist es trocken. Es riecht nach Papier.', 'The lid lifts. Inside it is dry. It smells of paper.'), tu: () => { r.deckel(true); klang.thema(7, 0.3); } };
    const ihreSeite = {
      leise: z('Meine Seite habe ich dir vorgelesen und sonst niemandem. Das reicht mir. Sie kommt wieder hinein.', 'I read my page to you and to nobody else. That is enough for me. It goes back in.'),
      alle: z('Meine Seite haben jetzt alle gehört. Keiner hat gelacht. Sie kommt wieder hinein.', 'Everyone has heard my page now. Nobody laughed. It goes back in.'),
      selbst: z('Meine Seite lege ich selbst zurück. Das wollte ich seit damals tun.', 'I am putting my page back myself. I have wanted to do that ever since.'),
    };
    const funde = stand.fund.slice(-3).map((id) => FUNDE.find((f) => f.id === id)!).filter(Boolean);
    const lege = (id: string) => () => { stand.beitrag = id; speichere(); };
    const dazu: Antwort[] = [
      ...Object.entries(SAETZE).map(([id, satz]) => ({ text: z(`Einen Zettel: „${satz.de}“`, `A note: “${satz.en}”`), tu: lege(id) })),
      ...funde.map((f) => ({ text: z(`Ein Fundstück von 1973: ${f.name.de}`, `Something I found from 1973: ${f.name.en}`), tu: lege(`fund:${f.id}`) })),
    ];
    // Brief, ihre Seite, der eigene Beitrag: gleich für alle drei Wege, nur ein Satz unterscheidet sich
    const rest = (e: 'leise' | 'alle' | 'selbst'): Schritt[] => [
      ...BRIEF.map((satz) => sagt(satz, BRIEF_VON)),
      sagt(z('„Vielleicht etwas ganz anderes.“ Das haben wir mit elf schon gewusst. Ich habe es nur vergessen.', '“Perhaps something quite different.” We already knew that at eleven. I just forgot.')),
      sagt(ihreSeite[e]),
      sagt(z('Legt etwas dazu, steht da. Was legst du hinein?', 'Add something, it says. What will you put in?')),
      { wahl: dazu },
      { text: z('Gut. Das kommt ganz nach oben. Ich mache zu. In 25 Jahren soll jemand anderer aufsperren.', 'Good. That goes right on top. I will close it. In 25 years someone else should unlock it.'), tu: () => r.deckel(false) },
    ];
    const weg = (e: 'leise' | 'alle' | 'selbst', frage: Zweisprachig, antwort: Zweisprachig): Antwort => ({
      text: frage, tu: () => { stand.entscheidung = e; speichere(); if (e === 'alle') r.blende(r.stelle); }, folgt: [sagt(antwort), auf, ...rest(e)],
    });
    const schritte: Schritt[] = stand.entscheidung ? rest(stand.entscheidung) : [
      sagt(z('Das Schloss ist offen. Viel zu spät, und jetzt geht es ganz leicht.', 'The lock is open. Far too late, and now it is so easy.')),
      sagt(z('Wie machen wir sie auf?', 'How shall we open it?')),
      { wahl: [
        weg('leise', z('Nur wir zwei. Jetzt, und leise.', 'Just the two of us. Now, and quietly.'), z('Gut. Dann hört es heute nur, wer danach gesucht hat.', 'Good. Then today only the one who went looking will hear it.')),
        weg('alle', z('Mit allen sieben. So war es gedacht.', 'With all seven. That was the idea.'), z('Dann hole ich sie. Sie haben lang genug auf ein Siegel aufgepasst.', 'Then I will fetch them. They have looked after a seal for long enough.')),
        weg('selbst', z('Machen Sie auf. Es ist Ihre Kapsel.', 'You open it. It is your capsule.'), z('Unsere. Aber gut, ich mache es. Geh einen Schritt zurück.', 'Ours. But all right, I will do it. Take a step back.')),
      ] },
    ];
    sprich(c, schritte, () => {
      r.kapselKamera(null);
      r.blende(r.stelle);
      this.nachAenderung();
      this.zeigeEnde();
    }, 'kapsel', true);
  }

  private zeigeEnde() {
    const x = t(), w = oeffneFenster({ titel: x.endeTitel, klasse: 'schmal' });
    w.inhalt.append(el('p', '', x.endeText(beitragText())));
    if (this.eigenes) {
      if (this.eigenes.schluss) w.inhalt.append(el('blockquote', 'lehrwort', this.eigenes.schluss));
      if (this.offene.length) w.inhalt.append(el('p', '', x.endeOffen(this.offene.length)));
    }
    w.inhalt.append(el('p', 'hilfe', l(this.eigenes ? ERFUNDEN_QUEST : ERFUNDEN)));
    const fertig = knopf(x.endeWeiter, 'haupt', w.schliessen);
    w.fuss.append(knopf(x.abschluss, '', () => { w.schliessen(); this.regie.abschlusscode(); }, 'code'), fertig);
    setTimeout(() => fertig.focus(), 30);
  }

  /** Übergabe eines Siegels: Stempel, Stelle am Schloss, die Töne des Themas bis hierher. */
  private zeigeSiegel(a: Seite) {
    const n = stand.siegel.length, c = figur(a.figur), x = t();
    klang.siegel(); klang.thema(n, 0.7); klang.nachklang();
    const w = oeffneFenster({ titel: x.siegelTitel(a.buchstabe), unter: bereichName(a.id), klasse: 'schmal siegelkarte', beiZu: () => {
      if (n === 4 && !stand.wende) { klang.gong(); meldung(x.glocke, x.glockeUnter, 'journal'); }
      else if (this.alleSiegel) meldung(x.alleSiegel, this.ganz('atrium') ? x.alleSiegelDach : x.seiteBrandl, 'journal');
    } });
    const stempel = el('div', 'stempel', el('span', '', a.buchstabe));
    stempel.style.setProperty('--farbe', bereich(a.id).farbe);
    w.inhalt.append(stempel, el('p', 'siegel-text', x.siegelText(c.name, l(ORDNUNG)[a.stelle - 1])), siegelLeiste());
    const b = knopf(x.weiter, 'haupt', w.schliessen);
    w.fuss.append(b); setTimeout(() => b.focus(), 30);
  }
}

/** Die sieben Plätze am Schloss, besetzt mit den Siegeln, die man schon hat. */
export function siegelLeiste(): HTMLElement {
  return el('div', 'siegel-leiste', ...[...SEITEN].sort((p, q) => p.stelle - q.stelle).map((a) => {
    const da = stand.siegel.includes(a.id);
    const s = el('div', `siegelstein ${da ? '' : 'leer'}`, el('span', '', da ? a.buchstabe : ''));
    s.title = da ? bereichName(a.id) : '';
    s.style.setProperty('--farbe', bereich(a.id).farbe);
    return s;
  }));
}

function zeigeBrief(quest: boolean) {
  const x = t(), w = oeffneFenster({ titel: x.briefTitel, klasse: 'brief' });
  w.inhalt.append(el('div', 'briefpapier', BRIEF.map((b) => l(b)).join('\n\n')), el('p', '', x.endeText(beitragText())), el('p', 'hilfe', l(quest ? ERFUNDEN_QUEST : ERFUNDEN)));
  const b = knopf(x.weiter, 'haupt', w.schliessen);
  w.fuss.append(b); setTimeout(() => b.focus(), 30);
}

// ---------- Das Kapselbuch ----------
/** Die Seiten des Buchs: links die Liste, rechts das gewählte Blatt. */
export function kapselbuch(g: Geschichte): HTMLElement {
  const x = t(), kasten = el('div', 'buch');
  if (!g.aktiv) return kasten;
  if (!stand.gesprochen.includes('brandl')) { kasten.append(el('p', 'hilfe', x.buchFehlt)); return kasten; }
  interface Blatt { id: string; kopf: string; name: string; teile: Zweisprachig[]; da: number; siegel?: Seite; info: string }
  const ort = (a: Seite) => `${bereichName(a.id)}, ${figur(a.figur).name}`;
  const blaetter: Blatt[] = [
    { id: 'vorplatz', kopf: x.deckblatt, name: '', teile: DECKBLATT, da: g.teile('vorplatz'), info: g.ganz('vorplatz') ? x.buchGanz : x.buchWo(bereichName('vorplatz')) },
    ...[...SEITEN].sort((p, q) => p.stelle - q.stelle).map((a): Blatt => {
      const da = g.teile(a.id), hat = stand.siegel.includes(a.id);
      return { id: a.id, kopf: x.buchSeite(a.stelle), name: da ? a.kind : '', teile: a.teile, da, siegel: hat ? a : undefined,
        info: hat ? x.buchSiegelDa(a.buchstabe) : da === 3 ? x.buchSiegelBei(ort(a)) : g.kennt(a.id) ? (g.leer(a.id) ? x.buchFrag(ort(a)) : x.buchWo(ort(a))) : x.buchKeineSpur };
    }),
    { id: 'atrium', kopf: stand.wende ? x.seiteBrandl : x.seiteOhneNamen, name: stand.wende ? 'Gerti B.' : '', teile: GERTI, da: g.teile('atrium'),
      info: g.teile('atrium') === 3 ? (stand.wende ? x.buchGanz : x.buchSchrift) : g.teile('atrium') || stand.wende ? x.buchWo(bereichName('atrium')) : x.buchKeineSpur },
  ];
  const notizen: [string, string][] = [];
  if (stand.wende) notizen.push(['1998', l(NOTIZ_1998)]);
  if (stand.beitrag) notizen.push([x.buchBeitrag, x.endeText(beitragText())]);
  const liste = el('div', 'buch-liste'), blatt = el('div', 'buch-blatt');
  liste.setAttribute('role', 'tablist');
  let wahl = Math.max(0, blaetter.findIndex((b) => b.da > 0 && b.da < 3));
  if (!blaetter[wahl].da) wahl = Math.max(0, blaetter.map((b) => b.da > 0).lastIndexOf(true));
  const zeige = (i: number, fokus = false) => {
    wahl = i;
    liste.replaceChildren(
      ...blaetter.map((b, k) => {
        const e = el('button', k === i ? 'an' : '', el('span', 'buch-kopf', b.kopf), el('span', 'buch-drittel', ...[0, 1, 2].map((n) => el('i', n < b.da ? 'da' : ''))), b.siegel ? el('b', '', b.siegel.buchstabe) : null);
        e.type = 'button'; e.setAttribute('role', 'tab'); e.setAttribute('aria-selected', String(k === i));
        e.setAttribute('aria-label', `${b.kopf}: ${x.buchTeile(b.da)}`);
        e.onclick = () => { klang.klick(); zeige(k, true); };
        return e;
      }),
      ...notizen.map(([kopf], k) => {
        const e = el('button', blaetter.length + k === i ? 'an notiz' : 'notiz', el('span', 'buch-kopf', kopf));
        e.type = 'button'; e.setAttribute('role', 'tab'); e.setAttribute('aria-selected', String(blaetter.length + k === i));
        e.onclick = () => { klang.klick(); zeige(blaetter.length + k, true); };
        return e;
      }));
    if (fokus) (liste.querySelector('.an') as HTMLElement).focus();
    const b = blaetter[i];
    if (!b) { const [kopf, text] = notizen[i - blaetter.length]; blatt.replaceChildren(el('div', 'papier notizblatt', el('div', 'papier-kopf', kopf), el('p', '', text))); return; }
    const papier = el('div', `papier ${b.da ? '' : 'leer'}`, el('div', 'papier-kopf', b.name ? `${b.kopf} · ${b.name}` : b.kopf),
      ...b.teile.map((teil, n) => (n < b.da ? el('p', 'papier-teil', l(teil)) : el('p', 'papier-teil fehlt', x.buchFehltTeil))),
      b.siegel ? (() => { const s = el('div', 'stempel klein', el('span', '', b.siegel!.buchstabe)); s.style.setProperty('--farbe', bereich(b.id).farbe); return s; })() : null);
    blatt.replaceChildren(papier, el('p', 'hilfe', `${x.buchTeile(b.da)} ${b.info}`));
  };
  zeige(wahl);
  kasten.append(el('div', 'buch-stand', el('span', '', x.buchSiegel(stand.siegel.length)), siegelLeiste()), el('div', 'buch-reihe', liste, blatt), el('p', 'hilfe', l(g.eigenes ? ERFUNDEN_QUEST : ERFUNDEN)));
  return kasten;
}
