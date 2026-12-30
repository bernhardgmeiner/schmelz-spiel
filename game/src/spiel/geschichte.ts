// Die Rahmengeschichte „Sieben Seiten“: eine Zeitkapsel, die 1998 hätte aufgehen sollen,
// ein Kapselbuch mit sieben herausgerissenen Seiten, sieben Siegel.
// Alles hier ist frei erfunden: die Kapsel, das Buch, die Kinder von 1973 und alle Personen.

import { inSprache } from '../aufgaben/daten';
import { fachName, l, sprache, t } from '../i18n';
import { el, knopf, meldung, oeffneFenster, papierstreifen } from '../ui/dom';
import { sagt, sprich, type Antwort, type Schritt } from '../ui/gespraech';
import { klang } from '../kern/ton';
import { spieleTakte, type Ding } from './kapsel';
import { ANTWORTEN, DAZU, DAZU_TEXT, DECKEL, NACHHER, NACH_ALLEN, NACH_ZWEIT, SACHEN, SCHLUSSBILD, VERTEILT, VOR_DER_SEITE, ZEUGNIS, ZU, ZU_ZWEIT, type Weg } from './schluss';
import { RUECKSEITEN, RUECK_SZENE, VERDACHT } from './rueckseiten';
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
  /** Was es mit dem Siegel auf sich hat, für alle, die erst mit der fertigen Seite kommen und den Gruß nie gehört haben */
  fund?: Zweisprachig;
  /** Wie das Siegel zu ihr kam (vor der Wende) */
  woher: Zweisprachig;
  /** Kommt nach der Wende dazu, wenn man schon weiß, wer es war */
  spaeter: Zweisprachig;
  danach: Zweisprachig;
  /** Hinweis auf diese Person, den andere geben */
  spur: Zweisprachig;
}

const z = (de: string, en: string): Zweisprachig => ({ de, en });

export const SEITEN: Seite[] = [
  { id: 'bibliothek', figur: 'novak', buchstabe: 'S', stelle: 1, kind: 'Helga M.', titel: z('Die Seite aus der Bibliothek', 'The page from the library'),
    teile: [
      z('Ich bin die Helga. Ich lege mein Lieblingsbuch in die Kapsel. Es fehlt mir jetzt schon.', 'I’m Helga. I’m putting my favourite book into the capsule. I miss it already.'),
      z('1998 bin ich 36. Dann lese ich es noch einmal und schaue, ob es noch stimmt.', 'In 1998 I’ll be 36. Then I’ll read it again and see if it’s still true.'),
      z('Die Gerti schreibt am längsten von uns allen. Vor meinem Siegel kommt keines.', 'Gerti’s taking longer over hers than any of us. No seal comes before mine.')],
    gruss: [z('Du kommst wegen der Kapsel. Frau Brandl hat mich vorgewarnt.', 'You’ve come about the capsule. Frau Brandl did warn me.'),
      z('Ich habe ein Siegel, aber nicht die Seite dazu. Die liegt in drei Teilen irgendwo hier herinnen.', 'I’ve got a seal, but not the page that goes with it. That’s in three pieces, somewhere in this room.')],
    fragen: [
      [z('Warum haben Sie nie danach gesucht?', 'Why did you never look for it?'), z('Hab ich. Aber wer in einer Bibliothek ein Blatt Papier sucht, braucht Hilfe.', 'I did. But if you’re looking for one sheet of paper in a library, you need help.')],
      [z('Was steht auf der Seite?', 'What does the page say?'), z('Das wüsste ich selbst gern. Ich kenne nur den Buchstaben am Siegel.', 'I’d love to know. All I’ve seen is the letter on the seal.')]],
    warten: z('Die Seite ist noch nicht ganz. Bei jeder Aufgabe hier herinnen liegt ein Stück, drei genügen.', 'The page isn’t complete yet. There’s a piece with every task in here. Three will do.'),
    lesen: z('Lass sehen. „Ich lege mein Lieblingsbuch in die Kapsel. Es fehlt mir jetzt schon.“ Wer das geschrieben hat, hat gern gelesen.', 'Let me see. “I’m putting my favourite book into the capsule. I miss it already.” Whoever wrote that loved reading.'),
    woher: z('Das Siegel lag an meinem ersten Schultag in meinem Postfach. Ohne Namen, nur ein Zettel: Gut aufheben.', 'The seal was in my pigeonhole on my first day here. No name, just a note: keep it safe.'),
    spaeter: z('Der Zettel war also von ihr. Die Schrift hätte ich erkennen können, sie beschriftet jeden Schlüssel im Haus.', 'So that note was from her. I should’ve recognised the handwriting. She labels every key in the building.'),
    danach: z('Wenn alles vorbei ist, will ich wissen, welches Buch es war.', 'When this is all over, I want to know which book it was.'),
    spur: z('Ms Novak in der Bibliothek hat einmal etwas im Postfach gefunden, das nicht für den Unterricht war.', 'Ms Novak in the library once found something in her pigeonhole that had nothing to do with teaching.') },
  { id: 'labor', figur: 'yildiz', buchstabe: 'C', stelle: 2, kind: 'Franz K.', titel: z('Die Seite aus dem Labor', 'The page from the lab'),
    teile: [
      z('Ich bin der Franz. Von mir kommt ein Glasröhrchen mit Erde vom Schulhof hinein.', 'I’m Franz. I’m putting in a glass tube of soil from the schoolyard.'),
      z('Vielleicht kann man 1998 herausfinden, was alles drin ist. Ich weiß es nicht.', 'Maybe in 1998 someone can find out what’s in it. I don’t know.'),
      z('Die Gerti sagt, sie liest ihre Seite beim Aufmachen als Erste vor. Mein Siegel kommt gleich nach dem von der Helga.', 'Gerti says she’ll be the first to read her page aloud at the opening. My seal goes right after Helga’s.')],
    gruss: [z('Einen Moment, ich schreibe das noch fertig. So. Du suchst eine Seite, richtig?', 'One moment, let me just finish writing this. There. You’re looking for a page, aren’t you?'),
      z('Das Siegel dazu liegt bei mir im Schrank. Die Seite selbst ist zerrissen und im Labor verteilt.', 'I’ve got the seal that goes with it in my cupboard. The page itself is in pieces, all over the lab.')],
    fragen: [
      [z('Haben Sie die Teile nie gesucht?', 'Didn’t you ever look for the pieces?'), z('Ich suche nichts ohne Methode. Und für diese Methode hat mir bisher die Zeit gefehlt.', 'I never search without a method. And I haven’t had time for this one yet.')],
      [z('Was ist das für ein Siegel?', 'What kind of seal is it?'), z('Messing, schätze ich. Ein C ist eingeprägt. Mehr sage ich erst, wenn ich die Seite gesehen habe.', 'Brass, I’d say. There’s a C stamped into it. I’ll tell you more once I’ve seen the page.')]],
    warten: z('Noch unvollständig. Drei richtige Ergebnisse hier im Labor, dann passt das Blatt zusammen.', 'Still incomplete. Get three correct results here in the lab and the page will fit together.'),
    lesen: z('„Ein Glasröhrchen mit Erde vom Schulhof.“ Eine Bodenprobe von 1973. Die hätte ich gern unter dem Mikroskop.', '“A glass tube of soil from the schoolyard.” A soil sample from 1973. I’d really like to get that under a microscope.'),
    woher: z('Das Siegel hing am Schlüssel für den Chemikalienschrank. Den Schlüssel habe ich aus dem Schulwartbüro bekommen.', 'The seal was hanging on the key to the chemicals cupboard. That key came from the caretaker’s office.'),
    spaeter: z('Sie hat das Siegel an meinen Schrankschlüssel gehängt, damit es jeden Tag jemand in der Hand hat. Kein schlechtes Versteck.', 'She hung the seal on my cupboard key so that somebody would pick it up every day. Not a bad hiding place.'),
    danach: z('Wenn die Kapsel offen ist, das Röhrchen bitte nicht schütteln.', 'When the capsule’s open, please don’t shake the tube.'),
    spur: z('Dr. Yıldız im Labor hat etwas an einem Schlüssel hängen, das dort nicht hingehört.', 'Dr. Yıldız in the lab has something hanging on a key that doesn’t belong there.') },
  { id: 'klasse', figur: 'winkler', buchstabe: 'H', stelle: 3, kind: 'Brigitte S.', titel: z('Die Seite aus dem Klassenzimmer', 'The page from the classroom'),
    teile: [
      z('Ich bin die Brigitte. Ich gebe mein Rechenheft her. Auf Seite 12 ist ein Fehler, den hat niemand gefunden.', 'I’m Brigitte. I’m parting with my maths book. There’s a mistake on page 12 that nobody’s found.'),
      z('In 25 Jahren sage ich, welcher es ist. Vorher nicht.', 'In 25 years I’ll tell you what it is. Not before.'),
      z('Neben mir schreibt die Gerti und hält die Hand davor. Mein Siegel sitzt zwischen dem vom Franz und dem vom Wolfgang.', 'Gerti’s writing next to me and hiding it with her hand. My seal sits between Franz’s and Wolfgang’s.')],
    gruss: [z('Ah, die Sache mit der Kapsel. Setz dich ruhig, wenn du willst.', 'Ah, the capsule. Take a seat if you like.'),
      z('Unter meiner Tischlade klebt ein Siegel. Die Seite dazu steckt in Teilen hier in der Klasse, und ich finde sie nicht.', 'There’s a seal stuck under my desk drawer. The page that goes with it is in pieces somewhere in this classroom, and I can’t find it.')],
    fragen: [
      [z('Seit wann klebt es dort?', 'How long has it been there?'), z('Länger, als ich hier unterrichte. Ich habe den Tisch übernommen und das Siegel gleich mit.', 'Longer than I’ve been teaching here. I took over the desk, and the seal came with it.')],
      [z('Haben Sie niemanden gefragt?', 'Didn’t you ask anyone?'), z('Doch. Die Antwort war jedes Mal: Lass es kleben.', 'I did. I always got the same answer: leave it where it is.')]],
    warten: z('Da fehlt noch etwas. Löse drei Aufgaben hier in der Klasse, dann ist die Seite ganz. Lass dir Zeit.', 'There’s still something missing. Solve three tasks in this classroom and you’ll have the whole page. Take your time.'),
    lesen: z('„Auf Seite 12 ist ein Fehler, den hat niemand gefunden.“ Jetzt will ich dieses Heft sehen.', '“There’s a mistake on page 12 that nobody’s found.” Now I really want to see that book.'),
    fund: z('Das Siegel dazu klebt unter meiner Tischlade. Länger, als ich hier unterrichte.', 'The seal that goes with it is stuck under my desk drawer. It’s been there longer than I’ve been teaching here.'),
    woher: z('Gefragt habe ich übrigens Frau Brandl. Sie hat nur gesagt: Lass es kleben, das gehört dorthin.', 'It was Frau Brandl I asked, by the way. All she said was: leave it where it is, that’s where it belongs.'),
    spaeter: z('Jetzt verstehe ich auch, warum sie dabei nicht hergeschaut hat.', 'And now I know why she didn’t look at me when she said it.'),
    danach: z('Seite 12. Sag mir Bescheid, wenn du das Heft in der Hand hast.', 'Page 12. Let me know when you’ve got that maths book in your hands.'),
    spur: z('Herr Winkler im Klassenzimmer hat etwas unter seinem Tisch, das dort nicht hingehört.', 'Herr Winkler in the classroom has something under his desk that doesn’t belong there.') },
  { id: 'musik', figur: 'okafor', buchstabe: 'M', stelle: 4, kind: 'Wolfgang P.', titel: z('Die Seite aus dem Musiksaal', 'The page from the music room'),
    teile: [
      z('Ich bin der Wolfgang. Ich lege ein Notenblatt hinein. Acht Takte, selbst geschrieben.', 'I’m Wolfgang. I’m putting in a sheet of music. Eight bars, all my own work.'),
      z('Gespielt hat es noch niemand. 1998 soll es jemand spielen, der es besser kann als ich.', 'Nobody’s played it yet. In 1998 I want someone to play it who’s better than me.'),
      z('Die Gerti hat gefragt, ob man eine Seite später noch ändern darf. Darf man nicht. Mein Siegel kommt genau in die Mitte.', 'Gerti asked if you’re allowed to change your page later on. You’re not. My seal goes right in the middle.')],
    gruss: [z('Komm herein. Leise bitte, der Flügel ist frisch gestimmt.', 'Come in. Quietly, please, the piano’s just been tuned.'),
      z('Jemand hat ein Siegel in den Flügel gelegt, schon vor Jahren. Die Seite dazu ist in drei Stücken hier im Saal.', 'Someone put a seal inside the piano, years ago. The page that goes with it is in three pieces in this room.')],
    fragen: [
      [z('Hat das Siegel den Klang gestört?', 'Did the seal spoil the sound?'), z('Ein wenig, beim tiefen C. Ich habe es herausgenommen und aufgehoben.', 'A little, on the low C. I took it out and kept it.')],
      [z('Wer legt so etwas in einen Flügel?', 'Who puts something like that in a piano?'), z('Jemand mit einem Schlüssel zu diesem Saal. Das sind nicht viele.', 'Someone with a key to this room. There aren’t many of those.')]],
    warten: z('Die Seite ist noch nicht ganz. Drei Aufgaben hier im Saal, mehr braucht es nicht. Eine Runde am Flügel zählt bei mir auch.', 'The page isn’t complete yet. Three tasks in this room, that’s all it takes. A round on the piano counts too, as far as I’m concerned.'),
    lesen: z('„Acht Takte, selbst geschrieben. Gespielt hat es noch niemand.“ Das spiele ich, sobald die Kapsel offen ist.', '“Eight bars, all my own work. Nobody’s played it yet.” I’ll play it as soon as the capsule’s open.'),
    fund: z('Das Siegel dazu hat jemand in den Flügel gelegt, schon vor Jahren.', 'Someone put the seal that goes with it inside the piano, years ago.'),
    woher: z('Einen Schlüssel zum Musiksaal haben nur zwei Leute. Ich bin die eine.', 'Only two people have a key to the music room. I’m one of them.'),
    spaeter: z('Die andere ist sie. Ich habe es mir gedacht und nie gefragt.', 'The other one is her. I had my suspicions and never asked.'),
    danach: z('Acht Takte. Ich halte mir den Nachmittag frei.', 'Eight bars. I’m keeping my afternoon free.'),
    spur: z('Frau Falkner im Musiksaal hat einmal etwas im Flügel gefunden.', 'Frau Falkner in the music room once found something inside the piano.') },
  { id: 'galerie', figur: 'pokorny', buchstabe: 'E', stelle: 5, kind: 'Renate H.', titel: z('Die Seite von der Galerie', 'The page from the gallery'),
    teile: [
      z('Ich bin die Renate. Von mir ist die Zeitung von heute. Ich habe sie nicht gelesen, nur gefaltet.', 'I’m Renate. Mine’s today’s newspaper. I haven’t read it, I’ve only folded it.'),
      z('Wer sie 1998 aufschlägt, weiß mehr über heute als ich.', 'Whoever opens it in 1998 will know more about today than I do.'),
      z('Die Gerti führt das Buch. Sie sagt, sie passt darauf auf, bis wir wiederkommen. Mein Siegel kommt gleich nach dem vom Wolfgang.', 'Gerti’s in charge of the book. She says she’ll look after it until we come back. My seal goes right after Wolfgang’s.')],
    gruss: [z('Du bist wegen 1998 hier. Das ist das Jahr, das in unserem Archiv fehlt.', 'You’re here about 1998. That’s the year that’s missing from our archive.'),
      z('Ich habe ein Siegel aus der Ausstellung genommen, als ich gemerkt habe, was es ist. Die Seite dazu ist in Teilen hier auf der Galerie.', 'I took a seal out of the exhibition when I realised what it was. The page that goes with it is in pieces up here in the gallery.')],
    fragen: [
      [z('Was heißt, das Jahr fehlt?', 'What do you mean, the year’s missing?'), z('Es gibt einen Ordner für 1998. Er ist leer. Jemand hat ihn trotzdem ordentlich beschriftet.', 'There’s a folder for 1998. It’s empty. Somebody labelled it very neatly all the same.')],
      [z('Warum lag das Siegel in der Ausstellung?', 'Why was the seal in the exhibition?'), z('Als Leihgabe ohne Namen. So etwas sollte man in meinem Fach nicht hinnehmen. Ich habe es trotzdem getan.', 'It was a loan with no name on it. A historian shouldn’t accept that. I did anyway.')]],
    warten: z('Eine halbe Quelle ist keine Quelle. Hier oben gibt es zu vier Fragen etwas herauszufinden. Drei davon, und wir können die Seite lesen.', 'Half a source is no source at all. There are four questions up here to look into. Do three of them and we’ll be able to read the page.'),
    lesen: z('„Die Zeitung von heute. Ich habe sie nicht gelesen, nur gefaltet.“ Eine ungelesene Zeitung von 1973. Besser geht es nicht.', '“Today’s newspaper. I haven’t read it, I’ve only folded it.” An unread newspaper from 1973. It doesn’t get any better than that.'),
    fund: z('Das Siegel dazu lag in unserer Ausstellung. Ich habe es herausgenommen, als ich gemerkt habe, was es ist.', 'The seal that goes with it was in our exhibition. I took it out when I realised what it was.'),
    woher: z('Der Ordner für 1998 ist leer, aber in Blockschrift beschriftet. Dieselbe Schrift steht auf jedem Sicherungskasten im Haus.', 'The folder for 1998 is empty, but it’s labelled in block capitals. You’ll find the same writing on every fuse box in the building.'),
    spaeter: z('Sie hat den Ordner selbst beschriftet und leer gelassen. Das ist ehrlicher als manche volle Akte.', 'She labelled the folder herself and left it empty. That’s more honest than some of the full ones.'),
    danach: z('Ich schreibe das alles auf. Diesmal kommt es in den Ordner.', 'I’m writing it all down. This time it’s going in the folder.'),
    spur: z('Dr. Wieland auf der Galerie im ersten Stock sucht seit Langem nach dem Jahr 1998.', 'Dr. Wieland up in the first-floor gallery has been looking for the year 1998 for ages.') },
  { id: 'garten', figur: 'ferdl', buchstabe: 'L', stelle: 6, kind: 'Karl W.', titel: z('Die Seite aus dem Schulgarten', 'The page from the school garden'),
    teile: [
      z('Ich bin der Karl. Ich gebe Sonnenblumenkerne in einem Kuvert dazu.', 'I’m Karl. I’m putting in an envelope of sunflower seeds.'),
      z('Ich will wissen, ob sie nach 25 Jahren noch aufgehen. Bitte einsetzen und gießen.', 'I want to know if they’ll still grow after 25 years. Please plant them and water them.'),
      z('Die Gerti will einmal weit weg. Ich bleibe lieber da. Nach meinem Siegel kommt nur noch eines.', 'Gerti wants to go far away one day. I’d rather stay here. There’s only one seal after mine.')],
    gruss: [z('Grüß dich. Du schaust aus, als würdest du etwas suchen.', 'Hello there. You look as if you’ve lost something.'),
      z('Ich hab beim Umgraben eine Blechdose gefunden, mit einem Siegel drin. Die Seite dazu liegt in drei Teilen im Garten.', 'I dug up a tin with a seal in it. The page that goes with it is in three pieces, here in the garden.')],
    fragen: [
      [z('Waren Sie 1998 schon hier?', 'Were you already here in 1998?'), z('Freilich. Das Fest war angekündigt, die Bänke sind schon gestanden. Am nächsten Tag hat es geheißen: abgesagt.', '’Course I was. They’d announced the celebration, the benches were already out. Next day they told us it was off.')],
      [z('Wo war die Dose?', 'Where was the tin?'), z('Beim hinteren Hochbeet, eine Spatentiefe unten. Die Dose war nicht alt, das hat mich gewundert.', 'By the raised bed at the back, one spade deep. The tin wasn’t old. That’s what surprised me.')]],
    warten: z('Das braucht noch. Zwischen den Beeten warten vier Aufgaben. Wenn du drei hast, hast du die Seite beisammen.', 'Give it a bit longer. There are four tasks waiting among the beds. Do three and you’ll have your page.'),
    lesen: z('„Sonnenblumenkerne. Bitte einsetzen und gießen.“ Das mach ich. Versprechen kann ich nichts, aber ich setz sie ein.', '“Sunflower seeds. Please plant them and water them.” I will. Can’t promise anything, but in they go.'),
    fund: z('Das Siegel dazu hab ich beim Umgraben gefunden, in einer Blechdose.', 'I dug up the seal that goes with it. It was in a tin.'),
    woher: z('Wer die Dose vergraben hat, hat gewusst, wo ich jedes Frühjahr umgrabe. Das wissen nur Leute vom Haus.', 'Whoever buried the tin knew where I dig every spring. Only people from the school would know that.'),
    spaeter: z('Die Gerti also. Sie hat mir jedes Jahr beim Umgraben zugeschaut und nie etwas gesagt.', 'So it was Gerti. She’s watched me digging every year and never said a word.'),
    danach: z('Bring mir die Kerne, sobald die Kapsel offen ist. Das Beet hab ich schon hergerichtet.', 'Bring me those seeds once the capsule’s open. I’ve got the bed ready.'),
    spur: z('Der Ferdl im Schulgarten hat beim Umgraben etwas gefunden, das nicht in ein Beet gehört.', 'Ferdl in the school garden dug up something that doesn’t belong in a flower bed.') },
  { id: 'turnsaal', figur: 'sanja', buchstabe: 'Z', stelle: 7, kind: 'Monika T.', titel: z('Die Seite aus dem Turnsaal', 'The page from the gym'),
    teile: [
      z('Ich bin die Monika. Ich lege mein Springseil hinein. Der eine Griff ist geklebt.', 'I’m Monika. I’m putting in my skipping rope. One of the handles has been glued.'),
      z('Mit 36 kann ich sicher nicht mehr so springen. Aber ich probiere es beim Aufmachen.', 'I bet I won’t be able to skip like this when I’m 36. But I’ll have a go at the opening.'),
      z('Die Gerti hat gesagt, wer 1998 nicht kommt, ist feig. Mein Siegel macht den Schluss.', 'Gerti said anyone who doesn’t turn up in 1998 is a coward. My seal goes last.')],
    gruss: [z('Hallo. Du kommst von Frau Brandl, oder? Sie hat gesagt, dass jemand fragen wird.', 'Hi. Frau Brandl sent you, didn’t she? She said somebody would come asking.'),
      z('Im Erste-Hilfe-Koffer war ein Siegel, ganz unten. Die Seite dazu ist zerrissen und liegt irgendwo im Turnsaal.', 'There was a seal in the first-aid kit, right at the bottom. The page that goes with it is torn up and somewhere in the gym.')],
    fragen: [
      [z('Wie kommt ein Siegel in den Koffer?', 'How does a seal get into the kit?'), z('Das frage ich mich auch. Ich kontrolliere ihn jede Woche, und eines Tages war es da.', 'That’s what I’d like to know. I check it every week, and one day there it was.')],
      [z('Haben Sie es jemandem gezeigt?', 'Have you shown it to anyone?'), z('Nur Frau Brandl. Sie hat gesagt, ich soll es gut aufheben, und ist gegangen.', 'Only Frau Brandl. She told me to keep it safe and walked off.')]],
    warten: z('Noch nicht ganz. Drei Aufgaben hier im Turnsaal, dann hast du alle Stücke. Eine Runde Freiwürfe zählt als eine.', 'Not quite. Three tasks here in the gym and you’ll have all the pieces. A round of free throws counts as one.'),
    lesen: z('„Mein Springseil. Der eine Griff ist geklebt.“ Und sie wollte mit 36 noch einmal springen. Das gefällt mir.', '“My skipping rope. One of the handles has been glued.” And she wanted to have another go at 36. I like that.'),
    fund: z('Das Siegel dazu war im Erste-Hilfe-Koffer, ganz unten.', 'The seal that goes with it was in the first-aid kit, right at the bottom.'),
    woher: z('Den Koffer füllt außer mir nur eine Person auf. Sie hat für jede Tür hier einen Schlüssel.', 'There’s only one other person who restocks that kit. She’s got a key to every door in the place.'),
    spaeter: z('Sie hat das Siegel in den Koffer gelegt, damit es jemand findet, der genau hinschaut. Ich habe nur nie weitergefragt.', 'She put the seal in the kit so that someone who looks properly would find it. I just never asked any more questions.'),
    danach: z('Wenn das Seil in der Kapsel noch hält, hänge ich es im Turnsaal auf.', 'If the rope’s still in one piece, I’m hanging it up in the gym.'),
    spur: z('Coach Sanja im Turnsaal hat im Erste-Hilfe-Koffer etwas gefunden, das kein Pflaster ist.', 'Coach Sanja in the gym found something in the first-aid kit that’s not a plaster.') },
];

/** Das Deckblatt (Vorplatz) und Frau Brandls eigene Seite (Atrium): je drei Teile, aber kein Siegel. */
const DECKBLATT: [Zweisprachig, Zweisprachig, Zweisprachig] = [
  z('Kapselbuch der 1A. Verschlossen im Juni 1973. Zu öffnen im Juni 1998.', 'Capsule book of class 1A. Sealed in June 1973. To be opened in June 1998.'),
  z('Sieben Siegel. Sieben Kinder hüten je eines. Auf jeder Seite steht, wo ihr Siegel am Schloss sitzt. Das Buch führt G. B.', 'Seven seals. Seven children keep one each. Every page tells you where its seal sits on the lock. The book is kept by G. B.'),
  z('Auf der Rückseite steht mit Bleistift, in neuerer Schrift: Bibliothek, Labor, Klasse, Musiksaal, Galerie, Garten, Turnsaal.', 'On the back, in pencil and written much later: library, lab, classroom, music room, gallery, garden, gym.'),
];
const GERTI: [Zweisprachig, Zweisprachig, Zweisprachig] = [
  z('Ich bin die Gerti und führe das Buch. Ich lege mein Zeugnis hinein, damit man später sieht, wie ich war.', 'I’m Gerti and I’m in charge of the book. I’m putting in my school report, so people can see what I was like.'),
  z('1998 bin ich längst nicht mehr hier. Ich fahre zur See und war dann schon überall.', 'By 1998 I’ll be long gone. I’m going to sea, and by then I’ll have been everywhere.'),
  z('Wer in 25 Jahren noch auf der Schmelz sitzt, hat etwas falsch gemacht. Ich sicher nicht.', 'Anyone who’s still stuck on the Schmelz in 25 years has done something wrong. It won’t be me.'),
];
const NOTIZ_1998 = z(
  'Juni 1998. Das Fest war angesetzt. Am Abend davor hat Frau Brandl ihre eigene Seite gelesen. Sie hat die sieben Seiten herausgerissen, zerteilt und mit den Siegeln im Haus versteckt. Ohne Seiten kennt niemand die Reihenfolge am Schloss. Die Öffnung wurde abgesagt.',
  'June 1998. The celebration was planned. The evening before, Frau Brandl read her own page. She tore out the seven pages, ripped them up and hid them around the building, along with the seals. Without the pages nobody knows the order on the lock. The opening was cancelled.');

/** Frau Brandl kommt am Dach auf das zurück, was man ihr im Atrium gesagt hat. */
const HALTUNG: Record<'feig' | 'verstehe' | 'warum', Zweisprachig> = {
  feig: z('Feig war das, hast du gesagt. Hat gestimmt. Heute war ich es einmal nicht.', 'You said it was cowardly. You were right. Today, for once, I wasn’t.'),
  verstehe: z('Du hast gesagt, du verstehst es. Ich glaube, ich verstehe es jetzt auch.', 'You said you understood. I think I do too, now.'),
  warum: z('Du wolltest wissen, warum ich es erst jetzt erzähle. Weil jemand gefragt hat.', 'You wanted to know why I’m only telling it now. Because someone asked.'),
};

const ZAHL = { de: ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben'], en: ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'] };
/** Zu dieser Person schickt Frau Brandl zuerst (Seite 1, gleich beim Atrium). */
const ERSTE = 'bibliothek';
/** Ein Durchgang dieses Minispiels zählt im Raum als eine Spur. */
const SPIEL_SPUR: Record<string, string> = { musik: 'klavier', turnsaal: 'freiwurf' };

const BRANDL = {
  intro: [
    sagt(z('Da bist du ja. Ich bin Frau Brandl, die Schulwartin. Ich brauche jemanden, der Fragen stellt.', 'There you are. I’m Frau Brandl, the caretaker. I need someone who asks questions.')),
    sagt(z('Am Dach steht eine Zeitkapsel. 1973 haben Kinder etwas hineingelegt. 1998 hätte sie aufgehen sollen. Ist sie nie.', 'There’s a time capsule on the roof. Some children put things in it in 1973. It should’ve been opened in 1998. It never was.')),
    sagt(z('Dieses Buch gehört dazu. Sieben Seiten fehlen, und ohne die weiß keiner, wie das Schloss aufgeht.', 'This book goes with it. Seven pages are missing, and without them nobody knows how to open the lock.')),
    { wahl: [
      { text: z('Warum ist sie nie aufgegangen?', 'Why was it never opened?'), folgt: [sagt(z('Das Fest ist abgesagt worden. Warum, fragst du am besten im Haus herum. Ich bin gespannt, was du hörst.', 'The celebration was cancelled. As for why, you’d better ask around. I’d be curious to know what they tell you.'))] },
      { text: z('Was soll ich tun?', 'What do you want me to do?'), folgt: [sagt(z('Lesen, fragen und die sieben Seiten finden. In der Reihenfolge, die dir passt.', 'Read, ask questions and find the seven pages. In any order you like.'))] },
      { text: z('Warum fragen Sie mich?', 'Why are you asking me?'), folgt: [sagt(z('Weil du neu fragst. Wir anderen haben uns an die Kapsel gewöhnt.', 'Because you’ll be asking for the first time. The rest of us have got used to the capsule.'))] },
    ] },
  ] as Schritt[],
  /** letzter Satz der Begrüßung, je nachdem, was am Vorplatz steht */
  introStation: z('Nimm das Buch. Das Deckblatt ist in drei Teile zerrissen. Der erste steckt in der Station mit dem Bildschirm, gleich neben mir. Lös die Aufgabe, dann hast du ihn.', 'Take the book. The cover sheet’s been torn into three pieces. The first one’s in the station with the screen, right next to me. Solve the task and it’s yours.'),
  /** wer schon vor dem ersten Gespräch Stationen gelöst hat */
  introTeil: z('Nimm das Buch. Ein Stück vom Deckblatt hast du schon in der Hand. Der Rest steckt in den Stationen hier am Vorplatz.', 'Take the book. You’re already holding a piece of the cover sheet. The rest is in the stations out here on the forecourt.'),
  introSchonGanz: z('Nimm das Buch. Was du da in der Hand hast, gehört hinein.', 'Take the book. What you’ve got in your hand belongs in it.'),
  introKurz: z('Nimm das Buch. Das Deckblatt ist zerrissen, die Stücke stecken in der Station mit dem Bildschirm, gleich neben mir. Lös die Aufgabe, dann ist es wieder ganz.', 'Take the book. The cover sheet’s been torn up. The pieces are in the station with the screen, right next to me. Solve the task and it’ll be whole again.'),
  introFrei: z('Nimm das Buch. Das Deckblatt ist zerrissen, es steckt in den Stationen hier am Vorplatz. Lös eine Aufgabe, dann hast du ein Stück.', 'Take the book. The cover sheet’s been torn up. It’s in the stations out here on the forecourt. Solve a task and you’ll get a piece.'),
  introGanz: z('Nimm das Buch. Sieben Leute im Haus haben je ein Siegel für das Schloss. Fang bei Ms Novak in der Bibliothek an. Beim Haupteingang hinein, dann links am Buffet vorbei und durch die Glastüren.', 'Take the book. Seven people in the building each have a seal for the lock. Start with Ms Novak in the library. In through the main entrance, then left past the snack bar and through the glass doors.'),
  erstDeckblatt: z('Zuerst das Deckblatt. Es steckt in den Stationen hier am Vorplatz. Wenn du nicht weißt, wohin: Der Wegweiser zeigt es dir.', 'The cover sheet first. It’s in the stations out here on the forecourt. If you’re not sure where to go, the marker will show you.'),
  unterwegs: z('Sieben Leute, sieben Siegel. Bring ihnen ihre Seite, dann geben sie es her. Ich sperre dir jede Tür auf, mehr kann ich nicht tun.', 'Seven people, seven seals. Bring them their page and they’ll hand it over. I’ll unlock any door for you. That’s all I can do.'),
  wartet: z('Geh nur. Ich bleibe hier, bis du alle sieben hast.', 'Off you go. I’ll stay here until you’ve got all seven.'),
  ihreSeite: z('Meine Seite liegt in drei Stücken hier im Atrium. Lies sie ruhig. Sie gehört auch hinein.', 'My page is in three pieces, here in the atrium. Go on, read it. It belongs in there too.'),
  fehltNoch: z('Sieben Siegel. Jetzt fehlt nur noch meine Seite, die Stücke sind hier im Atrium.', 'Seven seals. Now it’s just my page that’s missing. The pieces are here in the atrium.'),
  dach: z('Die Reihenfolge steht auf den Seiten. Mach du auf, ich schaue zu.', 'The order’s on the pages. You open it, I’ll watch.'),
};

/** Personen, in deren Raum keine Station steht, haben die Seite schon beisammen. */
const SEITE_DA: Record<string, Zweisprachig> = {
  bibliothek: z('Die Seite ist zwischen zwei Büchern gesteckt. Ich habe sie schon geklebt. Hier.', 'The page was stuck between two books. I’ve already taped it together. Here.'),
  labor: z('Die Seite habe ich beim Aufräumen gefunden und zusammengeklebt. Hier ist sie.', 'I found the page while tidying up and taped it together. Here it is.'),
  klasse: z('Die Seite ist hinter der Tafel hervorgekommen. In drei Stücken, jetzt ist sie wieder ganz.', 'The page turned up behind the board. It was in three pieces. Now it’s whole again.'),
  musik: z('Deine Seite habe ich schon. Sie war zwischen den Noten, und geklebt ist sie auch.', 'I’ve already got your page. It was in with the sheet music, and I’ve taped it as well.'),
  galerie: z('Eine der Seiten habe ich gefunden und geklebt. Nimm sie bitte vorsichtig.', 'I’ve found one of the pages and taped it. Careful with it, please.'),
  garten: z('Ich glaub, das hier. Ist im Gartenhaus gelegen, ich hab es zusammengeklebt.', 'It’s this one, I think. It was in the garden shed. I’ve taped it together.'),
  turnsaal: z('Ich habe die Seite schon. Sie war im Gerätekasten, jetzt ist sie wieder geklebt.', 'I’ve already got the page. It was in the equipment cupboard. All taped up again.'),
};

const BRIEF: Zweisprachig[] = [
  z('Schmelz, Juni 1973. An uns in 25 Jahren, und an alle, die beim Aufmachen dabei sind.', 'Schmelz, June 1973. To us in 25 years, and to everyone who’s there for the opening.'),
  z('Wir sind die Ersten hier. Es riecht noch nach Farbe, und der Turnsaal hallt.', 'We’re the first ones here. It still smells of paint, and the gym echoes.'),
  z('Wir wissen nicht, was aus uns geworden ist. Vielleicht etwas ganz anderes, als auf unseren Seiten steht.', 'We don’t know what’s become of us. Maybe something quite different from what it says on our pages.'),
  z('Sieben Siegel haben wir verteilt, damit wir miteinander reden müssen, bevor das hier jemand liest.', 'We’ve handed out seven seals so that we’ll have to talk to each other before anyone reads this.'),
  z('Legt etwas dazu und macht die Kapsel wieder zu. Die Nächsten sollen auch etwas finden.', 'Add something and close the capsule again. Whoever comes next should find something too.'),
];
const BRIEF_VON = z('Brief von 1973', 'Letter from 1973'), KAPSEL = z('Die Zeitkapsel', 'The time capsule');
const SAETZE: Record<string, Zweisprachig> = {
  satz1: z('Es ist in Ordnung, wenn es anders kommt.', 'It’s all right if things turn out differently.'),
  satz2: z('Fragt die Leute im Haus. Sie wissen mehr, als auf den Tafeln steht.', 'Ask the people in the building. They know more than the signs do.'),
  satz3: z('Ich war dabei, als sie aufgegangen ist.', 'I was there when it opened.'),
};
const ERFUNDEN_QUEST = z('Diese Geschichte, die Zeitkapsel und alle Personen sind erfunden. Was auf den Wissenstafeln und Plakaten im Haus steht, ist belegt. Die Aufgaben stammen von einer Lehrkraft.', 'This story, the time capsule and all characters are made up. What the information signs and posters in the building say is documented. The tasks were written by a teacher.');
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

/** 'schloss' = nah vor den Fassungen, 'ding' = nah an der Öffnung, 'sprecher' = wer gerade spricht (siehe spricht), 'rund' = langsamer Halbkreis */
export type Kapselsicht = 'schloss' | 'ding' | 'sprecher' | 'rund';

/** Was die Geschichte von der Bühne braucht: Kamera, Deckel, Aufstellung der Figuren. */
export interface Abendbuch { spuren: { wer: string; text: Zweisprachig; da: boolean }[]; raeume: { name: Zweisprachig; tafeln: number; durch: boolean }[] }
export interface Regie {
  /** Kamera an der Kapsel, null = wieder normal */
  kapselKamera: (art: Kapselsicht | null) => void;
  /** Ein Ding aus der Kapsel über der Öffnung zeigen */
  ding: (d: Ding | null) => void;
  /** Wer gerade spricht (nur für die Bewegung der Figur) */
  spricht: (id: string) => void;
  /** Abblenden, die Spielfigur vor Frau Brandl stellen, dann f ausführen */
  zuBrandl: (f: () => void) => void;
  deckel: (offen: boolean) => void;
  /** Figuren neu aufstellen (Frau Brandl wandert, am Ende kommen vielleicht alle aufs Dach) */
  stelle: () => void;
  /** kurz abblenden und währenddessen f ausführen */
  blende: (f: () => void) => void;
  abschlusscode: () => void;
}

/** Mit eigenem Material einer Lehrkraft: Die Zahl der Stationen je Raum ist offen, auch null. */
export interface Eigenes { titel: string; schluss: string }

type Brandlort = 'vorplatz' | 'atrium' | 'dach';
/** Wert von stand.finale, wenn der letzte Bildschirm zu sehen war */
export const ENDE_GESEHEN = 9;

export class Geschichte {
  private bekannt = new Map<string, number>();
  /** Rückseiten, die schon gemeldet sind */
  private gelesen = new Set<string>();
  /** Blatt, das zuletzt ein Stück dazubekommen hat: Dort geht das Buch auf */
  zuletzt = '';
  /** Wo Frau Brandl zuletzt hingestellt wurde */
  brandlStand: Brandlort = 'vorplatz';
  constructor(public aktiv: boolean, private stationen: () => Station[], private istGeloest: (id: string) => boolean, private nachAenderung: () => void, private regie: Regie, readonly eigenes: Eigenes | null = null) {
    for (const id of this.buchBereiche) this.bekannt.set(id, this.teile(id));
    for (const a of SEITEN) if (this.rueckseite(a.id)) this.gelesen.add(a.id);
  }

  /** Notizen am offenen Abend (abend.ts), sonst null */
  get abendbuch(): Abendbuch | null { return null; }

  /** Bereiche, in denen Stationen ein Stück Papier bringen */
  private get buchBereiche() { return ['vorplatz', 'atrium', ...SEITEN.map((a) => a.id)]; }

  zaehle(id: string): { geloest: number; noetig: number; gesamt: number } {
    const s = this.stationen().filter((x) => x.bereich === id);
    // Beim eigenen Material zählt nur das Material, ein Minispiel ersetzt keine Aufgabe
    const spiel = !this.eigenes && SPIEL_SPUR[id] && (stand.best[SPIEL_SPUR[id]] !== undefined || stand.gespielt.includes(SPIEL_SPUR[id])) ? 1 : 0;
    return { geloest: s.filter((x) => this.istGeloest(x.aufgabe.id)).length + spiel, noetig: Math.min(this.kurz ? 1 : 3, s.length), gesamt: s.length };
  }
  /** Kurze Fassung: eine Aufgabe je Seite. Bei eigenem Material zählt, was die Lehrkraft gebaut hat. */
  private get kurz() { return stand.kurz && !this.eigenes; }
  /** Rückseite lesbar? Dafür braucht es alle Aufgaben im Raum (ein Minispiel darf eine ersetzen) */
  rueckseite(id: string): boolean {
    if (!this.aktiv || this.eigenes || !RUECKSEITEN[id] || !stand.gesprochen.includes('brandl')) return false;
    const { geloest, gesamt } = this.zaehle(id);
    return gesamt > 0 && geloest >= gesamt;
  }
  get rueckseiten() { return SEITEN.filter((a) => this.rueckseite(a.id)).length; }
  /** Alle sieben gelesen, aber mit Frau Brandl noch nicht darüber geredet */
  private get rueckOffen() { return this.rueckseiten === SEITEN.length && !stand.gesprochen.includes('rueck'); }

  /** Wie viele Drittel einer Seite im Buch sind (0 bis 3). */
  teile(id: string): number {
    // Wer mittendrin von „kurz“ auf „ganz“ stellt, verliert nichts, was schon abgegeben ist
    if (stand.siegel.includes(id) || (id === 'vorplatz' && stand.siegel.length) || (id === 'atrium' && stand.kapsel)) return 3;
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
  get brandlOrt(): Brandlort {
    if (!this.aktiv || (stand.siegel.length < 4 && !stand.wende)) return 'vorplatz';
    return stand.kapsel || (this.alleSiegel && stand.wende && this.ganz('atrium')) ? 'dach' : 'atrium';
  }
  /** Ist die Geschichte ganz zu Ende erzählt? */
  get fertig() { return stand.kapsel && !!stand.beitrag && stand.finale >= ENDE_GESEHEN; }
  /** Stehen die sieben gerade bei der Kapsel? */
  get alleAmDach() { return this.aktiv && stand.kapsel && stand.entscheidung === 'alle' && !this.fertig; }
  /** Weiß man schon, wo diese Seite zu suchen ist? */
  kennt(id: string) { return stand.besucht.includes(id) || stand.spuren.includes(id) || this.ganz('vorplatz') || this.teile(id) > 0; }

  private naechsteStation(id: string, pos: { x: number; y: number; z: number }): P3 | null {
    const s = this.stationen().filter((x) => x.bereich === id && !this.istGeloest(x.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
    return s ? (s.pos.toArray() as P3) : null;
  }

  /** Die nächste Person, die ihr Siegel noch hat. Ganz am Anfang immer dieselbe, damit Frau Brandl sie nennen kann. */
  private naechste(pos: { x: number; y: number; z: number }, ohne = ''): Seite {
    const offen = SEITEN.filter((a) => a.id !== ohne && !stand.siegel.includes(a.id));
    if (!SEITEN.some((a) => stand.gesprochen.includes(a.figur))) return offen.find((a) => a.id === ERSTE) ?? offen[0];
    const abst = (a: Seite) => { const o = figur(a.figur).ort; return Math.hypot(o[0] - pos.x, o[2] - pos.z) + Math.abs(o[1] - pos.y) * 4; };
    return offen.sort((p, q) => abst(p) - abst(q))[0];
  }

  /** Auftrag für eine Seite, die noch nicht ganz ist */
  private sucheTeile(id: string): string {
    if (this.kurz) return l(z('Lös hier eine Aufgabe, dann ist die Seite ganz', 'Solve one task here to complete the page'));
    const w = t().teileVon;
    return t().zielTeile(id === 'vorplatz' ? w.vorplatz : id === 'atrium' ? (stand.wende ? w.brandl : w.atrium) : w.seite, this.teile(id));
  }

  /** Was als Nächstes zu tun ist: Text und Ziel für den Wegweiser. */
  ziel(pos: { x: number; y: number; z: number }, hier = ''): { text: string; unter: string; ort: P3 | null } {
    if (!this.aktiv) {
      const offen = this.stationen().filter((s) => !this.istGeloest(s.aufgabe.id)).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
      return offen ? { text: inSprache(offen.aufgabe, sprache()).titel || fachName(offen.aufgabe.fach) || t().station, unter: bereichName(offen.bereich), ort: offen.pos.toArray() as P3 } : { text: t().alleGeloest, unter: '', ort: null };
    }
    const brandl = figur('brandl'), x = t();
    if (!stand.gesprochen.includes('brandl')) return { text: x.reden(brandl.name), unter: bereichName('vorplatz'), ort: brandl.ort };
    if (this.fertig) {
      const n = this.eigenes ? this.offene.sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never)) : [];
      return n.length ? { text: x.nochOffen(n.length), unter: bereichName(n[0].bereich), ort: n[0].pos.toArray() as P3 } : this.nachgefragt(pos);
    }
    if (stand.kapsel) return { text: x.zielKapselOffen, unter: bereichName('dach'), ort: PUNKTE.kapsel };
    if (stand.siegel.length >= 4 && !stand.wende) return { text: x.reden(brandl.name), unter: bereichName('atrium'), ort: brandl.ort };
    if (this.alleSiegel && !this.ganz('atrium')) return { text: this.sucheTeile('atrium'), unter: bereichName('atrium'), ort: this.naechsteStation('atrium', pos) };
    if (this.alleSiegel) return { text: x.zielKapsel, unter: bereichName('dach'), ort: PUNKTE.kapsel };
    // Prolog: die erste Spur liegt neben Frau Brandl
    const nochNichts = !this.buchBereiche.some((b) => this.teile(b) > 0) && !SEITEN.some((a) => stand.gesprochen.includes(a.figur));
    if (nochNichts && !this.ganz('vorplatz')) return { text: this.eigenes ? x.zielErsteSpurFrei : x.zielErsteSpur, unter: bereichName('vorplatz'), ort: this.naechsteStation('vorplatz', pos) };
    // Zuerst das ganze Deckblatt, solange man noch niemanden mit einem Siegel kennt
    const imRaum = SEITEN.some((s) => s.id === hier);
    if (!imRaum && !this.ganz('vorplatz') && !SEITEN.some((a) => stand.gesprochen.includes(a.figur))) hier = 'vorplatz';
    // Wo man gerade steht, hat Vorrang; sonst die nächste Person mit einem Siegel.
    // Das Atrium liegt am Weg zu allen Räumen: Es zählt erst, wenn man dort schon etwas gefunden hat oder von der Seite weiß.
    if ((hier === 'vorplatz' || (hier === 'atrium' && (stand.wende || this.teile('atrium') > 0))) && !this.ganz(hier)) return { text: this.sucheTeile(hier), unter: bereichName(hier), ort: this.naechsteStation(hier, pos) };
    const a = SEITEN.find((s) => s.id === hier && !stand.siegel.includes(s.id)) ?? this.naechste(pos);
    const c = figur(a.figur);
    if (!stand.gesprochen.includes(a.figur)) return { text: x.reden(c.name), unter: bereichName(a.id), ort: c.ort };
    if (this.ganz(a.id)) return { text: x.zielBring(c.name), unter: bereichName(a.id), ort: c.ort };
    return { text: this.sucheTeile(a.id), unter: bereichName(a.id), ort: this.naechsteStation(a.id, pos) ?? c.ort };
  }

  /** Nach dem Schluss haben alle acht noch etwas zu sagen. */
  private nachgefragt(pos: { x: number; y: number; z: number }): { text: string; unter: string; ort: P3 | null } {
    const x = t();
    if (this.rueckOffen) return { text: x.reden(figur('brandl').name), unter: bereichName(this.brandlOrt), ort: figur('brandl').ort };
    const fern = (c: Charakter) => Math.hypot(c.ort[0] - pos.x, c.ort[2] - pos.z) + Math.abs(c.ort[1] - pos.y) * 4;
    const c = CHARAKTERE.filter((p) => !stand.nachher.includes(p.id)).sort((p, q) => fern(p) - fern(q))[0];
    return c ? { text: x.zielNachher, unter: `${c.name}, ${bereichName(c.id === 'brandl' ? this.brandlOrt : c.bereich)}`, ort: c.ort } : this.offeneRueckseite(pos) ?? { text: x.zielEnde, unter: x.zielEndeUnter, ort: null };
  }
  /** Ganz am Ende, für alle, die noch wollen: die Rückseiten */
  private offeneRueckseite(pos: { x: number; y: number; z: number }) {
    const n = this.rueckseiten;
    if (this.eigenes || n === SEITEN.length) return null;
    const s = this.offene.filter((o) => RUECKSEITEN[o.bereich]).sort((a, b) => a.pos.distanceTo(pos as never) - b.pos.distanceTo(pos as never))[0];
    return s ? { text: l(z(`Rückseiten im Kapselbuch lesen: ${n} von 7`, `Read the backs of the pages: ${n} of 7`)), unter: bereichName(s.bereich), ort: s.pos.toArray() as P3 } : null;
  }

  seitenTitel(id: string): string {
    if (id === 'vorplatz') return t().deckblatt;
    if (id === 'atrium') return stand.wende ? t().seiteBrandl : t().seiteOhneNamen;
    return l(SEITEN.find((a) => a.id === id)!.titel);
  }

  /** Hat diese Figur gerade etwas Neues zu sagen? (heller Punkt) */
  ruft(id: string): boolean {
    if (!this.aktiv) return false;
    if (this.fertig) return !stand.nachher.includes(id) || (id === 'brandl' && this.rueckOffen);
    if (id === 'brandl') return !stand.gesprochen.includes('brandl') || (stand.siegel.length >= 4 && !stand.wende) || (stand.kapsel && !this.fertig);
    if (!stand.gesprochen.includes('brandl')) return false;
    const a = SEITEN.find((x) => x.figur === id)!;
    if (stand.siegel.includes(a.id)) return false;
    return !stand.gesprochen.includes(id) || this.ganz(a.id);
  }

  /** Nach einer gelösten Station oder einem Minispiel: Ist ein neues Stück Papier im Buch? */
  pruefeSeiten() {
    if (!this.aktiv) return;
    let ganzNeu = '';
    const ort = this.brandlStand;
    for (const id of this.buchBereiche) {
      const neu = this.teile(id), alt = this.bekannt.get(id) ?? 0;
      this.bekannt.set(id, neu);
      if (this.leer(id)) continue;
      if (neu <= alt || !stand.gesprochen.includes('brandl')) continue;
      const a = SEITEN.find((s) => s.id === id);
      if (a && stand.siegel.includes(id)) continue;
      klang.spur();
      this.zuletzt = id;
      const saetze = (a ? a.teile : id === 'atrium' ? GERTI : DECKBLATT).slice(alt, neu).map((satz) => l(satz));
      const kopf = a ? `${this.seitenTitel(id)} · ${a.kind}` : this.seitenTitel(id);
      if (neu < 3) { papierstreifen(kopf, saetze, t().teilVon(neu)); continue; }
      klang.thema(Math.max(1, stand.siegel.length), 0.35);
      ganzNeu = id;
      if (id === 'vorplatz' && ort === 'vorplatz') continue; // das sagt Frau Brandl gleich selbst
      const dann = a ? t().zielBring(figur(a.figur).name) : id === 'atrium' && this.brandlOrt === 'dach' ? t().brandlAmDach : '';
      papierstreifen(kopf, saetze, `${t().seiteGanz}.${dann && ` ${dann}${dann.endsWith('.') ? '' : '.'}`}`);
    }
    for (const a of SEITEN) {
      if (this.gelesen.has(a.id) || !this.rueckseite(a.id)) continue;
      this.gelesen.add(a.id); this.zuletzt = a.id; klang.spur();
      papierstreifen(`${l(z('Rückseite', 'On the back'))} · ${a.kind}`, [l(RUECKSEITEN[a.id])], l(z(`Mit Bleistift, Juni 1998. Rückseite ${this.rueckseiten} von 7.`, `In pencil, June 1998. Back ${this.rueckseiten} of 7.`)));
    }
    if (!ganzNeu) { if (this.fertig) this.nachAenderung(); return; }
    // Frau Brandl geht erst weiter, wenn man es nicht sieht
    if (this.brandlOrt !== ort) this.regie.blende(() => this.nachAenderung());
    else if (ganzNeu === 'vorplatz' && ort === 'vorplatz') this.regie.zuBrandl(() => sprich(figur('brandl'), this.uebergang(), () => this.nachAenderung()));
    else this.nachAenderung();
  }

  /** Das Deckblatt ist ganz: sieben Siegel, sieben Leute, und wo es losgeht. */
  private uebergang(): Schritt[] {
    const neu = !SEITEN.some((a) => stand.gesprochen.includes(a.figur));
    return [
      sagt(z('Zeig her. Das Deckblatt ist wieder ganz.', 'Let’s see. The cover sheet’s in one piece again.')),
      sagt(z('Sieben Kinder, sieben Seiten, sieben Siegel. Ohne Siegel geht das Schloss am Dach nicht auf.', 'Seven children, seven pages, seven seals. Without the seals, the lock on the roof won’t open.')),
      sagt(z('Die Siegel haben heute sieben Leute im Haus. Bring ihnen ihre Seite, dann bekommst du das Siegel.', 'Seven people in the building have the seals now. Bring them their page and they’ll give you the seal.')),
      sagt(neu ? z('Fang bei Ms Novak in der Bibliothek an. Beim Haupteingang hinein, dann links am Buffet vorbei und durch die Glastüren.', 'Start with Ms Novak in the library. In through the main entrance, then left past the snack bar and through the glass doors.')
        : z('Mit wem du weitermachst, ist mir gleich. Die Räume stehen hinten am Deckblatt.', 'I don’t mind who you try next. The rooms are on the back of the cover sheet.')),
    ];
  }

  rede(c: Charakter) {
    const merke = () => { if (!stand.gesprochen.includes(c.id)) { stand.gesprochen.push(c.id); speichere(); } this.nachAenderung(); };
    if (!this.aktiv) { sprich(c, [sagt(this.eigenes ? z('Hallo. Hier gibt es nur Stationen, keine Geschichte. Viel Erfolg.', 'Hello. There’s no story here, just stations. Good luck.') : z('Hallo. In diesem Paket gibt es keine Geschichte, nur Stationen. Viel Erfolg.', 'Hello. There’s no story in this pack, just stations. Good luck.'))]); return; }
    if (c.id === 'brandl') { this.redeBrandl(c, merke); return; }
    if (!stand.gesprochen.includes('brandl')) { sprich(c, [sagt(z('Hat dich Frau Brandl schon gefunden? Sie steht am Vorplatz und sucht jemanden.', 'Has Frau Brandl found you yet? She’s out on the forecourt, looking for someone.'))]); return; }
    const a = SEITEN.find((x) => x.figur === c.id)!;
    if (stand.siegel.includes(a.id)) { sprich(c, [sagt(this.fertig ? NACHHER[c.id][stand.entscheidung || 'leise'] : a.danach)], () => this.merkeNachher(c.id)); return; }
    const neu = !stand.gesprochen.includes(c.id);
    if (!this.ganz(a.id)) {
      sprich(c, neu ? [sagt(a.gruss[0]), sagt(a.gruss[1]), { wahl: a.fragen.map(([frage, antwort]) => ({ text: frage, folgt: [sagt(antwort)] })) }] : [sagt(this.eigenes || this.kurz ? this.wartet(a) : a.warten)], merke);
      return;
    }
    // Übergabe: vorlesen, sagen, woher das Siegel kam, und auf die nächste Person zeigen
    // (nicht, wenn zuerst Frau Brandl an der Reihe ist)
    const [ox, oy, oz] = c.ort, zuerstBrandl = !stand.wende && stand.siegel.length >= 3;
    const nach = zuerstBrandl || stand.siegel.length >= 6 ? null : this.naechste({ x: ox, y: oy, z: oz }, a.id);
    const weiter = nach && !stand.gesprochen.includes(nach.figur) && !stand.spuren.includes(nach.id) ? nach : null;
    const uebergabe = this.leer(a.id)
      ? [...(neu ? [sagt(a.gruss[0])] : []), sagt(SEITE_DA[a.id]), sagt(z(a.lesen.de.replace(/^Lass sehen\. /, ''), a.lesen.en.replace(/^Let me see\. /, '')))]
      : [...(neu ? [sagt(a.gruss[0])] : []), sagt(a.lesen)];
    sprich(c, [...uebergabe, ...(neu && a.fund ? [sagt(a.fund)] : []), sagt(a.woher), ...(stand.wende ? [sagt(a.spaeter)] : []), ...(weiter ? [sagt(weiter.spur)] : [])], () => {
      stand.siegel.push(a.id);
      if (weiter) stand.spuren.push(weiter.id);
      speichere(); // merke() speichert nur beim ersten Gespräch
      merke();
      this.zeigeSiegel(a);
    });
  }

  private merkeNachher(id: string) {
    if (!this.fertig || stand.nachher.includes(id)) return;
    stand.nachher.push(id); speichere(); this.nachAenderung();
  }

  /** Was im Raum noch fehlt, passend zur Zahl der Stationen im eigenen Material. */
  private wartet(a: Seite): Zweisprachig {
    const { geloest, noetig } = this.zaehle(a.id), n = noetig - geloest;
    const satz = z(n === 1 ? 'Eine Station fehlt dir hier noch.' : `${n === 2 ? 'Zwei' : 'Drei'} Stationen fehlen dir hier noch.`, n === 1 ? 'You’ve got one more station to do here.' : `You’ve got ${n === 2 ? 'two' : 'three'} more stations to do here.`);
    const anfang = (s: string) => s.slice(0, s.indexOf('. ') + 1);
    return z(`${anfang(a.warten.de)} ${satz.de}`, `${anfang(a.warten.en)} ${satz.en}`);
  }

  private redeBrandl(c: Charakter, merke: () => void) {
    if (!stand.gesprochen.includes('brandl')) {
      const schluss = this.leer('vorplatz') ? [sagt(BRANDL.introGanz)] : this.ganz('vorplatz') ? [sagt(BRANDL.introSchonGanz), ...this.uebergang()]
        : [sagt(this.teile('vorplatz') ? BRANDL.introTeil : this.eigenes ? BRANDL.introFrei : this.kurz ? BRANDL.introKurz : BRANDL.introStation)];
      sprich(c, [...BRANDL.intro, ...schluss], () => { merke(); meldung(t().buchErhalten, document.body.classList.contains('touch') ? t().buchTouch : t().buchTaste, 'journal'); });
      return;
    }
    if (stand.kapsel) { if (this.fertig) sprich(c, this.rueckOffen ? this.rueckSzene() : [sagt(NACHHER.brandl[stand.entscheidung || 'leise'])], () => { this.merkeNachher('brandl'); this.nachAenderung(); }); else this.finale(); return; }
    if (stand.siegel.length >= 4 && !stand.wende) { this.wende(c, merke); return; }
    if (this.brandlOrt === 'dach') { sprich(c, [sagt(BRANDL.dach)]); return; }
    if (this.alleSiegel) { sprich(c, [sagt(BRANDL.fehltNoch)]); return; }
    if (stand.wende) { sprich(c, [sagt(BRANDL.wartet), ...(this.ganz('atrium') ? [] : [sagt(BRANDL.ihreSeite)])]); return; }
    sprich(c, this.ganz('vorplatz') ? [sagt(BRANDL.unterwegs)] : [sagt(BRANDL.erstDeckblatt)]);
  }

  /** Frau Brandl und die sieben Rückseiten, am Dach oder später */
  private rueckSzene(satz: (text: Zweisprachig, wer?: Zweisprachig) => Schritt = (text, wer) => (wer ? { text, wer } : sagt(text))): Schritt[] {
    const post = satz(RUECK_SZENE.post) as { text: Zweisprachig; tu?: () => void };
    return [
      satz(RUECK_SZENE.anfang),
      { wahl: RUECK_SZENE.fragen.map(([frage, antwort]) => ({ text: frage, folgt: [satz(antwort)] })) },
      satz(RUECK_SZENE.stift), satz(RUECK_SZENE.text, z('Rückseite, Gerti B.', 'On the back, Gerti B.')),
      { ...post, tu: () => { post.tu?.(); if (!stand.gesprochen.includes('rueck')) stand.gesprochen.push('rueck'); speichere(); } },
    ];
  }

  /** Wendepunkt nach vier Siegeln: Frau Brandl erzählt, was 1998 war. */
  private wende(c: Charakter, merke: () => void) {
    const n = stand.siegel.length, fehlt = 7 - n, seite = !this.ganz('atrium');
    const rest = fehlt === 0 ? null : z(`${fehlt === 1 ? 'Ein' : ZAHL.de[fehlt][0].toUpperCase() + ZAHL.de[fehlt].slice(1)} Siegel ${fehlt === 1 ? 'fehlt' : 'fehlen'} dir noch.`, `You still need ${ZAHL.en[fehlt]} ${fehlt === 1 ? 'seal' : 'seals'}.`);
    const zuletzt = this.leer('atrium') ? z('Meine Seite gebe ich dir gleich mit. Die gehört auch hinein.', 'I’ll give you my page now. That belongs in there too.')
      : seite ? z('Meine Seite liegt in Stücken hier im Atrium. Die gehört auch hinein.', 'My page is in pieces, here in the atrium. That belongs in there too.')
      : fehlt ? z('Meine Seite hast du ja schon gelesen. Die gehört auch hinein.', 'You’ve already read my page. That belongs in there too.')
      : z('Meine Seite hast du auch schon. Wir sehen uns am Dach.', 'You’ve got my page as well. I’ll see you on the roof.');
    const einstieg: Antwort[] = stand.verdacht === 'brandl' ? [
      ...(['labor', 'musik'].some((r) => stand.siegel.includes(r)) ? [{ text: z('Seit den Schlüsseln.', 'Since I heard about the keys.'), folgt: [sagt(z('Die Schlüssel. Ich habe an alles gedacht, nur daran nicht.', 'The keys. I thought of everything except that.'))] }] : []),
      ...(stand.siegel.includes('galerie') ? [{ text: z('Seit der Schrift am Ordner.', 'Since I heard about the handwriting on the folder.'), folgt: [sagt(z('Blockschrift. Ich kann keine andere, die man lesen kann.', 'Block capitals. It’s the only writing of mine anyone can read.'))] }] : []),
      { text: z('Es passt alles zusammen.', 'It all fits together.'), folgt: [sagt(z('Leider.', 'It does, unfortunately.'))] },
      { text: z('Ich habe geraten.', 'I guessed.'), folgt: [sagt(z('Dann hast du gut geraten.', 'Then you’re a good guesser.'))] },
    ] : [
      { text: z('Sie waren das. 1998.', 'It was you. In 1998.'), folgt: [sagt(z('Ja.', 'Yes.'))] },
      ...(this.ganz('vorplatz') ? [{ text: z('Im Buch steht G. B. Das sind Sie.', 'The book says G. B. That’s you.'), folgt: [sagt(z('Gerti Brandl. So hat mich lang niemand mehr genannt.', 'Gerti Brandl. Nobody’s called me that for a long time.'))] }] : []),
      { text: z('Ich weiß noch nichts. Erzählen Sie.', 'I don’t know anything yet. Tell me.'), folgt: [sagt(z('Dann sag ich es dir, bevor es ein anderer tut.', 'Then I’d better tell you before someone else does.'))] },
    ];
    const v = stand.verdacht && VERDACHT[stand.verdacht] ? figur(stand.verdacht) : null;
    sprich(c, [
      sagt(z(`Du hast ${n === 7 ? 'alle sieben' : ZAHL.de[n]}. Dann hast du gehört, was die Leute über ihr Siegel sagen.`, `You’ve got ${n === 7 ? 'all seven' : ZAHL.en[n]}. So you’ve heard what people say about their seals.`)),
      ...(v ? [sagt(v.id === 'brandl' ? z('Und du hast im Buch aufgeschrieben, wen du verdächtigst.', 'And you’ve written down in the book who you suspect.') : z(`Im Buch hast du aufgeschrieben, wen du verdächtigst: ${v.name}.`, `You’ve written down in the book who you suspect: ${v.name}.`)), sagt(VERDACHT[v.id])] : []),
      { wahl: einstieg },
      sagt(z('Ich war elf, als wir die Kapsel zugemacht haben. Erste Klasse, 1973. Ich habe das Buch geführt.', 'I was eleven when we closed the capsule. First year, 1973. I was in charge of the book.')),
      sagt(z('1998 war ich hier Schulwartin. Am Abend vor dem Fest habe ich das Buch aufgeschlagen und meine Seite gelesen.', 'In 1998 I was the caretaker here. The evening before the celebration I opened the book and read my page.')),
      sagt(z('Da steht, dass ich sicher nicht hier bleibe. Am nächsten Tag hätten das alle gehört, und ich wäre daneben gestanden.', 'It says I definitely won’t be staying here. The next day everyone would’ve heard that, with me standing right next to it.')),
      sagt(z('Ich habe die Seiten herausgerissen und die Siegel verteilt. Ohne Seiten kein Schloss, ohne Schloss kein Fest.', 'So I tore out the pages and hid the seals. No pages, no lock. No lock, no celebration.')),
      { wahl: [
        { text: z('Das war feig.', 'That was cowardly.'), tu: () => { stand.haltung = 'feig'; }, folgt: [sagt(z('Ja. Das sage ich mir seither selbst.', 'Yes. I’ve been telling myself that ever since.'))] },
        { text: z('Das verstehe ich.', 'I understand that.'), tu: () => { stand.haltung = 'verstehe'; }, folgt: [sagt(z('Sag das nicht zu schnell. Sieben Leute haben damals umsonst gewartet.', 'Don’t be too quick to say that. Seven people waited for nothing back then.'))] },
        { text: z('Warum erzählen Sie es jetzt?', 'Why are you telling me now?'), tu: () => { stand.haltung = 'warum'; }, folgt: [sagt(z('Im Sommer gehe ich in Pension. Ich will den Schlüsselbund nicht so abgeben.', 'I’m retiring this summer. I don’t want to hand in my keys with this hanging over me.'))] },
      ] },
      ...(rest ? [sagt(rest)] : []), sagt(zuletzt),
    ], () => { stand.wende = true; speichere(); if (this.brandlOrt === this.brandlStand) merke(); else this.regie.blende(merke); meldung(t().buchNeu, '1998', 'journal'); });
  }

  /** Die Zeitkapsel am Dach. */
  kapsel() {
    if (stand.kapsel) { if (this.fertig) zeigeBrief(!!this.eigenes); else this.finale(); return; }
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
        const kind = SEITEN.find((a) => a.buchstabe === v.b)!.kind.split(' ')[0], b = el('button', `siegelstein ${v.da ? '' : 'leer'}`, el('span', '', v.da ? v.b : ''));
        b.type = 'button'; b.disabled = !v.da; b.setAttribute('aria-label', v.b); b.setAttribute('aria-description', kind);
        b.onclick = () => {
          klang.klick(); v.da = false; gelegt.push({ b: v.b, i: v.i }); zeichne(v.i);
          if (gelegt.length < WORT.length) return;
          if (gelegt.map((g) => g.b).join('') === WORT) {
            stand.kapsel = true; speichere(); klang.siegel(); offen = true;
            faecher.classList.add('offen');
            setTimeout(() => { w.schliessen(); this.nachAenderung(); this.finale(); }, 900);
          } else {
            // Was vorne schon stimmt, bleibt liegen: Man sucht ab der ersten falschen Stelle weiter
            const n = gelegt.findIndex((g, i) => g.b !== WORT[i]);
            klang.falsch(); text.textContent = x.schlossFalsch(n);
            setTimeout(() => { gelegt = gelegt.slice(0, n); vorrat.forEach((y) => { y.da = !gelegt.some((g) => g.i === y.i); }); zeichne(vorrat.findIndex((y) => y.da)); }, 700);
          }
        };
        return el('div', '', b, el('small', '', kind));
      }));
      // Tastatur: Der Fokus bleibt bei den Steinen
      const alle = steine.querySelectorAll('button');
      if (fokus >= 0) (alle[fokus].disabled ? steine.querySelector<HTMLElement>('button:not(:disabled)') : alle[fokus])?.focus();
    };
    zeichne();
    const nach = el('details', 'schloss-buch', el('summary', '', x.schlossBuch), el('ul', '', ...[...SEITEN].sort((p, q) => p.kind.localeCompare(q.kind)).map((a) => el('li', '', el('b', '', a.buchstabe), el('span', '', `${a.kind}: ${l(a.teile[2]).split('. ').slice(-1)[0]}`)))));
    w.inhalt.append(text, faecher, steine, nach);
    setTimeout(() => steine.querySelector<HTMLElement>('button')?.focus(), 30);
  }

  /** Auspacken, ihre Seite, Brief, Beitrag. Lässt sich nach einem Neuladen am selben Abschnitt fortsetzen (stand.finale). */
  private finale() {
    const c = figur('brandl'), r = this.regie;
    /** Ein Satz, zu dem Kamera, Ding und sprechende Figur gehören */
    const zeig = (text: Zweisprachig, o: { wer?: Zweisprachig; figur?: string; ding?: Ding | null; sicht?: Kapselsicht; tu?: () => void } = {}): Schritt => ({
      text, wer: o.figur ? z(figur(o.figur).name, figur(o.figur).name) : o.wer,
      tu: () => { r.kapselKamera(o.sicht ?? 'rund'); r.ding(o.ding ?? null); r.spricht(o.figur ?? (o.wer ? '' : 'brandl')); o.tu?.(); },
    });
    const abschnitt = (nr: number, schritte: Schritt[]): Schritt[] => {
      const [erster, ...weitere] = schritte as { text: Zweisprachig; wer?: Zweisprachig; tu?: () => void }[];
      return [{ ...erster, tu: () => { stand.finale = nr; speichere(); erster.tu?.(); } }, ...weitere];
    };
    r.kapselKamera('rund');
    if (stand.entscheidung) r.deckel(true);
    const auf = (e: Weg) => zeig(DECKEL, { wer: KAPSEL, tu: () => {
      const hebe = () => { r.deckel(true); klang.thema(7, 0.3); };
      // Die sieben kommen erst, wenn Frau Brandl gesagt hat, dass sie sie holt
      if (e === 'alle') r.blende(() => { r.stelle(); hebe(); }); else hebe();
    } });
    const sachen = (e: Weg) => SACHEN.map((s) => zeig(s.text[e], { ding: s.ding, sicht: 'ding', figur: e === 'alle' ? SEITEN.find((a) => a.id === s.id)!.figur : undefined, tu: s.ding === 'noten' ? spieleTakte : () => klang.spur() }));
    const ihreSeite = (e: Weg) => [
      zeig(ZEUGNIS[e], { ding: 'zeugnis', sicht: 'ding' }), zeig(VOR_DER_SEITE[e], { ding: 'seite', sicht: 'ding' }),
      ...GERTI.map((satz) => zeig(z(`„${satz.de}“`, `“${satz.en}”`), { sicht: 'sprecher' })),
    ];
    const funde = stand.fund.slice(-3).map((id) => FUNDE.find((f) => f.id === id)!).filter(Boolean);
    const lege = (id: string) => () => { stand.beitrag = id; speichere(); };
    const dazu: Antwort[] = [
      ...Object.entries(SAETZE).map(([id, satz]) => ({ text: z(`Einen Zettel: „${satz.de}“`, `A note: “${satz.en}”`), tu: lege(id) })),
      ...funde.map((f) => ({ text: z(`Ein Fundstück von 1973: ${f.name.de}`, `Something I found from 1973: ${f.name.en}`), tu: lege(`fund:${f.id}`) })),
    ];
    const brief = (e: Weg): Schritt[] => abschnitt(2, [
      ...BRIEF.map((satz, i) => zeig(satz, i ? { wer: BRIEF_VON } : { wer: BRIEF_VON, ding: 'brief', sicht: 'ding' })),
      zeig(z('„Vielleicht etwas ganz anderes.“ Das haben wir mit elf schon gewusst. Ich habe es nur vergessen.', '“Maybe something quite different.” So we knew that when we were eleven. I’d just forgotten.')),
      ...(stand.haltung ? [zeig(HALTUNG[stand.haltung])] : []),
      zeig(VERTEILT[e]),
      ...(this.rueckOffen ? this.rueckSzene((text, wer) => zeig(text, { wer, sicht: 'sprecher' })) : []),
    ]);
    const beitrag: Schritt[] = [...abschnitt(3, [zeig(z('Legt etwas dazu, steht da. Was legst du hinein?', 'Add something, it says. What are you putting in?'))]), { wahl: dazu }];
    const zu = (e: Weg): Schritt[] => [
      { text: z('Gut. Das kommt ganz nach oben, über die Seiten und den Brief.', 'Good. That goes right on top, over the pages and the letter.'), tu: () => { r.kapselKamera('ding'); r.ding(stand.beitrag.startsWith('fund:') ? 'kuvert' : 'zettel'); r.spricht('brandl'); } },
      zeig(ZU[e], { tu: () => { r.deckel(false); klang.siegel(); } }),
    ];
    // Drei Wege: zu zweit packt sie aus und liest leise, mit allen nimmt jede Person ihr Ding selbst,
    // und wenn sie selbst aufmacht, liest sie als Erste vor, wie 1973 versprochen.
    const abschnitte: Record<Weg, () => Schritt[][]> = {
      leise: () => [
        abschnitt(0, sachen('leise')),
        [...abschnitt(1, ihreSeite('leise')), { wahl: ZU_ZWEIT.map(([text, antwort]) => ({ text, folgt: [zeig(antwort, { sicht: 'sprecher' })] })) }, zeig(NACH_ZWEIT)],
        brief('leise'), beitrag, zu('leise'),
      ],
      alle: () => [
        abschnitt(0, sachen('alle')),
        [...abschnitt(1, ihreSeite('alle')), ...ANTWORTEN.map(([id, text]) => zeig(text, { figur: id, sicht: 'sprecher' })), zeig(NACH_ALLEN, { sicht: 'sprecher' })],
        brief('alle'), beitrag, zu('alle'),
      ],
      selbst: () => [
        [...abschnitt(0, ihreSeite('selbst')), zeig(DAZU, { sicht: 'sprecher' }), zeig(DAZU_TEXT, { wer: z('Frau Brandls Seite', 'Frau Brandl’s page'), ding: 'seite', sicht: 'ding' })],
        abschnitt(1, sachen('selbst')),
        brief('selbst'), beitrag, zu('selbst'),
      ],
    };
    const ab = (e: Weg, n: number) => abschnitte[e]().slice(n).flat();
    const weg = (e: Weg, frage: Zweisprachig, antwort: Zweisprachig): Antwort => ({
      text: frage, tu: () => { stand.entscheidung = e; stand.finale = 0; speichere(); }, folgt: [zeig(antwort), auf(e), ...ab(e, 0)],
    });
    const schritte: Schritt[] = stand.entscheidung ? ab(stand.entscheidung, stand.beitrag ? 4 : Math.min(stand.finale, 3)) : [
      zeig(z('Das Schloss ist offen. Viel zu spät, und jetzt geht es ganz leicht.', 'The lock’s open. Far too late, and now it’s this easy.')),
      zeig(z('Wie machen wir sie auf?', 'So how do we do this?')),
      { wahl: [
        weg('leise', z('Nur wir zwei. Jetzt, und leise.', 'Just the two of us. Now, and quietly.'), z('Gut. Dann hört es heute nur, wer danach gesucht hat.', 'Good. Then the only one who hears it today is the one who went looking.')),
        weg('alle', z('Mit allen sieben. So war es gedacht.', 'With all seven. That was the idea.'), z('Dann hole ich sie. Sie haben lang genug auf ein Siegel aufgepasst.', 'I’ll go and get them, then. They’ve been looking after those seals for long enough.')),
        weg('selbst', z('Machen Sie auf. Es ist Ihre Kapsel.', 'You open it. It’s your capsule.'), z('Unsere. Aber gut, ich mache es. Geh einen Schritt zurück.', 'Ours. But all right, I’ll do it. Take a step back.')),
      ] },
    ];
    sprich(c, schritte, () => {
      r.ding(null); r.kapselKamera(null);
      stand.finale = ENDE_GESEHEN; speichere();
      r.blende(r.stelle);
      this.nachAenderung();
      this.zeigeEnde();
    }, 'kapsel', true);
  }

  private zeigeEnde() {
    const x = t(), w = oeffneFenster({ titel: x.endeTitel, klasse: 'schmal' });
    w.inhalt.append(el('p', '', l(SCHLUSSBILD[stand.entscheidung || 'leise'])), el('p', '', x.endeText(beitragText())));
    if (this.eigenes) {
      if (this.eigenes.schluss) w.inhalt.append(el('blockquote', 'lehrwort', this.eigenes.schluss));
      if (this.offene.length) w.inhalt.append(el('p', '', x.endeOffen(this.offene.length)));
    }
    if (!this.eigenes && this.rueckseiten < SEITEN.length) w.inhalt.append(el('p', '', l(z(`Auf den Rückseiten der sieben Seiten steht auch etwas. ${this.rueckseiten} von 7 hast du gelesen. Lös in einem Raum alle Aufgaben, dann kannst du seine Rückseite im Kapselbuch lesen.`, `There’s something on the backs of the seven pages, too. You’ve read ${this.rueckseiten} of 7. Solve all the tasks in a room and you can read its back in the capsule book.`))));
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
      if (n === 2 && !stand.wende) meldung(l(z('Wer hat die Seiten versteckt?', 'Who hid the pages?')), l(z('Im Kapselbuch kannst du aufschreiben, wen du verdächtigst', 'You can write down who you suspect in the capsule book')), 'journal');
      if (n === 4 && !stand.wende) { klang.gong(); meldung(x.glocke, x.glockeUnter, 'journal'); }
      else if (this.alleSiegel) meldung(x.alleSiegel, !stand.wende ? x.glockeUnter : this.ganz('atrium') ? x.alleSiegelDach : this.sucheTeile('atrium'), 'journal');
    } });
    const stempel = el('div', 'stempel', el('span', '', a.buchstabe));
    stempel.style.setProperty('--farbe', bereich(a.id).farbe);
    w.inhalt.append(stempel, el('p', 'siegel-text', x.siegelText(c.name, a.kind.split(' ')[0])), siegelLeiste());
    const b = knopf(x.weiter, 'haupt', w.schliessen);
    w.fuss.append(b); setTimeout(() => b.focus(), 30);
  }
}

/** Die Siegel, die man schon hat, in der Reihenfolge, in der man sie bekommen hat: Die richtige verrät erst das Schloss. */
export function siegelLeiste(): HTMLElement {
  return el('div', 'siegel-leiste', ...SEITEN.map((_, i) => SEITEN.find((a) => a.id === (stand.kapsel ? SEITEN[i].id : stand.siegel[i]))).map((a) => {
    const s = el('div', `siegelstein ${a ? '' : 'leer'}`, el('span', '', a?.buchstabe ?? ''));
    if (!a) return s;
    s.title = bereichName(a.id);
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
  if (!stand.gesprochen.includes('brandl')) return kasten; // dafür gibt es in ui/seiten.ts eine eigene Ansicht
  interface Blatt { id: string; kopf: string; name: string; teile: Zweisprachig[]; da: number; siegel?: Seite; info: string }
  const ort = (a: Seite) => `${bereichName(a.id)}, ${figur(a.figur).name}`;
  // Gefundenes zuerst, dann das Nächste: So verrät das Buch die Reihenfolge am Schloss nicht
  const rang = (a: Seite) => (stand.siegel.includes(a.id) ? stand.siegel.indexOf(a.id) : g.teile(a.id) ? 10 - g.teile(a.id) : g.kennt(a.id) ? 11 : 12);
  const blaetter: Blatt[] = [
    { id: 'vorplatz', kopf: x.deckblatt, name: '', teile: DECKBLATT, da: g.teile('vorplatz'), info: g.ganz('vorplatz') ? x.buchGanz : x.buchWo(bereichName('vorplatz')) },
    ...[...SEITEN].sort((p, q) => rang(p) - rang(q) || p.kind.localeCompare(q.kind)).map((a): Blatt => {
      const da = g.teile(a.id), hat = stand.siegel.includes(a.id);
      return { id: a.id, kopf: hat || da || g.kennt(a.id) ? bereichName(a.id) : x.buchSeite, name: da ? a.kind : '', teile: a.teile, da, siegel: hat ? a : undefined,
        info: hat ? x.buchSiegelDa(a.buchstabe) : da === 3 ? x.buchSiegelBei(ort(a)) : g.kennt(a.id) ? (g.leer(a.id) ? x.buchFrag(ort(a)) : x.buchWo(ort(a))) : x.buchKeineSpur };
    }),
    { id: 'atrium', kopf: stand.wende ? x.seiteBrandl : x.seiteOhneNamen, name: stand.wende ? 'Gerti B.' : '', teile: GERTI, da: g.teile('atrium'),
      info: g.teile('atrium') === 3 ? (stand.wende ? x.buchGanz : x.buchSchrift) : g.teile('atrium') || stand.wende ? x.buchWo(bereichName('atrium')) : x.buchKeineSpur },
  ];
  const notizen: [string, string | (() => HTMLElement[])][] = [];
  if (stand.siegel.length >= 2 && !stand.wende) notizen.push([l(z('Wer war es?', 'Who was it?')), verdachtblatt]);
  if (stand.wende) notizen.push(['1998', l(NOTIZ_1998)]);
  if (stand.beitrag) notizen.push([x.buchBeitrag, x.endeText(beitragText())]);
  const liste = el('div', 'buch-liste'), blatt = el('div', 'buch-blatt');
  liste.setAttribute('role', 'tablist');
  // Zuerst das Blatt, das sich zuletzt geändert hat, sonst ein angefangenes, sonst das letzte vollständige
  let wahl = blaetter.findIndex((b) => b.id === g.zuletzt);
  if (wahl < 0) wahl = blaetter.findIndex((b) => b.da > 0 && b.da < 3);
  if (wahl < 0) wahl = Math.max(0, blaetter.map((b) => b.da > 0).lastIndexOf(true));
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
    // Am Handy ist die Liste eine Zeile zum Wischen: Das gewählte Blatt soll zu sehen sein
    requestAnimationFrame(() => { const an = liste.querySelector<HTMLElement>('.an'); if (an && liste.scrollWidth > liste.clientWidth) liste.scrollLeft = an.offsetLeft - liste.offsetLeft - 20; });
    const b = blaetter[i];
    if (!b) { const [kopf, text] = notizen[i - blaetter.length]; blatt.replaceChildren(el('div', 'papier notizblatt', el('div', 'papier-kopf', kopf), ...(typeof text === 'string' ? [el('p', '', text)] : text()))); return; }
    const papier = el('div', `papier ${b.da ? '' : 'leer'}`, el('div', 'papier-kopf', b.name ? `${b.kopf} · ${b.name}` : b.kopf),
      ...b.teile.map((teil, n) => (n < b.da ? el('p', 'papier-teil', l(teil)) : el('p', 'papier-teil fehlt', x.buchFehltTeil))),
      b.siegel ? (() => { const s = el('div', 'stempel klein', el('span', '', b.siegel!.buchstabe)); s.style.setProperty('--farbe', bereich(b.id).farbe); return s; })() : null);
    const { geloest, gesamt } = g.zaehle(b.id), hinten = g.rueckseite(b.id) ? l(RUECKSEITEN[b.id]) : '';
    if (hinten) papier.append(el('div', 'papier-rueck', el('small', '', l(z('Rückseite, mit Bleistift, Juni 1998', 'On the back, in pencil, June 1998'))), el('p', '', hinten)));
    blatt.replaceChildren(papier, el('p', 'hilfe', `${x.buchTeile(b.da)} ${b.info}`),
      ...(b.da === 3 && RUECKSEITEN[b.id] && !hinten && !g.eigenes && gesamt ? [el('p', 'hilfe', l(z(`Auf der Rückseite scheint Bleistift durch. Lesen kannst du sie, wenn hier alle Aufgaben gelöst sind: ${geloest} von ${gesamt}.`, `There’s pencil showing through from the back. You can read it once all the tasks here are solved: ${geloest} of ${gesamt}.`)))] : []));
  };
  zeige(wahl);
  kasten.append(el('div', 'buch-stand', el('span', '', x.buchSiegel(stand.siegel.length)), siegelLeiste()), el('div', 'buch-reihe', liste, blatt), el('p', 'hilfe', l(g.eigenes ? ERFUNDEN_QUEST : ERFUNDEN)));
  return kasten;
}

/** Hinweise der Leute und wen man verdächtigt. Frau Brandl kommt im Atrium darauf zurück. */
function verdachtblatt(): HTMLElement[] {
  const leute = [...stand.siegel.map((id) => figur(SEITEN.find((a) => a.id === id)!.figur)), figur('brandl')];
  const reihe = el('div', 'verdacht'), zeichne = () => {
    reihe.replaceChildren(...leute.map((c) => {
      const b = knopf(c.name, stand.verdacht === c.id ? 'an' : '', () => { stand.verdacht = stand.verdacht === c.id ? '' : c.id; speichere(); zeichne(); reihe.querySelectorAll('button')[leute.indexOf(c)].focus(); });
      b.setAttribute('aria-pressed', String(stand.verdacht === c.id));
      return b;
    }));
  };
  zeichne();
  return [
    ...stand.siegel.map((id) => { const a = SEITEN.find((q) => q.id === id)!; return el('p', '', el('b', '', `${figur(a.figur).name}: `), l(a.woher)); }),
    el('p', 'verdacht-frage', l(z('Jemand hat 1998 die Seiten herausgerissen und die Siegel verteilt. Wen verdächtigst du?', 'In 1998 someone tore out the pages and hid the seals. Who do you suspect?'))), reihe,
  ];
}
