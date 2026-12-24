// Texte für den Schluss der Geschichte: die drei Öffnungen der Kapsel und was die Leute danach sagen.
// Die Kapsel, die Kinder von 1973 und alle Personen sind erfunden. Echt ist nur das Buch
// („Die Omama im Apfelbaum“ von Mira Lobe erschien 1965).

import type { Ding } from './kapsel';
import type { Zweisprachig } from './orte';

export type Weg = 'leise' | 'alle' | 'selbst';
const z = (de: string, en: string): Zweisprachig => ({ de, en });

/** Was die sieben Kinder hineingelegt haben, in der Reihenfolge der Seiten. */
export const SACHEN: { id: string; ding: Ding; text: Record<Weg, Zweisprachig> }[] = [
  { id: 'bibliothek', ding: 'buch', text: {
    leise: z('„Die Omama im Apfelbaum“. Die Helga hat beim Lesen immer die Lippen bewegt.', '“Die Omama im Apfelbaum”, the one with the granny in the apple tree. Helga always moved her lips when she was reading.'),
    alle: z('„Die Omama im Apfelbaum“. Helga, das stimmt immer noch. Das borge ich mir aus.', '“Die Omama im Apfelbaum”, the granny in the apple tree. Helga, it’s still true. I’m borrowing this.'),
    selbst: z('Das Buch von der Helga. „Die Omama im Apfelbaum“. Das bekommt Ms Novak.', 'Helga’s book. “Die Omama im Apfelbaum”, the granny in the apple tree. That’s for Ms Novak.') } },
  { id: 'labor', ding: 'roehrchen', text: {
    leise: z('Das Röhrchen vom Franz. Der Hof ist seither zweimal aufgegraben worden. Die Erde da nicht.', 'Franz’s tube. They’ve dug up the yard twice since then. Not this bit of it.'),
    alle: z('Erde von 1973, dicht verschlossen. Bitte nicht schütteln. Und nicht niesen.', 'Soil from 1973, tightly sealed. Please don’t shake it. And don’t sneeze.'),
    selbst: z('Die Erde vom Franz. Für Dr. Yıldız, ungeschüttelt.', 'Franz’s soil. For Dr. Yıldız. Not shaken.') } },
  { id: 'klasse', ding: 'heft', text: {
    leise: z('Das Rechenheft der Brigitte, Seite 12. 7 mal 8 ist 54. Daneben ein rotes Hakerl. Das hat der Lehrer auch nicht gesehen.', 'Brigitte’s maths book, page 12. 7 times 8 is 54. With a red tick next to it. The teacher missed it as well.'),
    alle: z('Seite 12. 7 mal 8 ist 54, und daneben ein rotes Hakerl. Das war ein Kollege. Ich sage nichts.', 'Page 12. 7 times 8 is 54, with a red tick next to it. That was a colleague. I’m saying nothing.'),
    selbst: z('Das Rechenheft. Seite 12: 7 mal 8 ist 54, mit rotem Hakerl. Der Winkler wird eine Woche davon reden.', 'The maths book. Page 12: 7 times 8 is 54, with a red tick. Winkler will be on about it for a week.') } },
  { id: 'musik', ding: 'noten', text: {
    leise: z('Acht Takte vom Wolfgang. Ich kann Noten lesen, es hat nur nie wer gefragt. Das geht so.', 'Eight bars by Wolfgang. I can read music, it’s just that nobody’s ever asked. It goes like this.'),
    alle: z('Acht Takte. Der Flügel steht zwei Stockwerke tiefer, also summe ich sie euch vor.', 'Eight bars. The piano’s two floors down, so I’ll hum them for you.'),
    selbst: z('Die Noten vom Wolfgang. So klingt das also. Den Rest soll Frau Okafor machen.', 'Wolfgang’s music. So that’s what it sounds like. Frau Okafor can do the rest.') } },
  { id: 'galerie', ding: 'zeitung', text: {
    leise: z('Die Zeitung der Renate. Vorne steht: am Nachmittag Gewitter. Gestimmt hat es, wir sind beim Zumachen nass geworden.', 'Renate’s newspaper. The front page says: storms in the afternoon. They got that right, we were soaked by the time we’d closed the lid.'),
    alle: z('Eine Zeitung von 1973, ungelesen. Niemand greift sie an, bis ich Handschuhe habe.', 'A newspaper from 1973, unread. Nobody touches it until I’ve got gloves on.'),
    selbst: z('Die Zeitung der Renate. Die gehört in den Ordner von Dr. Pokorny. Leer ist er ja wegen mir.', 'Renate’s newspaper. That belongs in Dr. Pokorny’s folder. It’s my fault it’s empty, after all.') } },
  { id: 'garten', ding: 'kerne', text: {
    leise: z('Vierzehn Sonnenblumenkerne. Der Karl hat sie abgezählt, damit keiner sagt, er spart.', 'Fourteen sunflower seeds. Karl counted them so nobody could say he was being stingy.'),
    alle: z('Vierzehn Kerne. Zwölf setz ich ein, zwei heb ich auf. Man weiß ja nie.', 'Fourteen seeds. I’ll plant twelve and keep two. You never know.'),
    selbst: z('Vierzehn Kerne vom Karl. Der Ferdl soll sie bald setzen, solange ich noch zum Gießen da bin.', 'Fourteen seeds from Karl. Ferdl had better plant them soon, while I’m still here to water them.') } },
  { id: 'turnsaal', ding: 'seil', text: {
    leise: z('Das Springseil der Monika. Der Griff hält noch. Geklebt habe übrigens ich ihn.', 'Monika’s skipping rope. The handle’s still holding. I was the one who glued it, by the way.'),
    alle: z('Der Griff hält. Wer springt zuerst? Niemand? Gut, dann ich.', 'The handle’s holding. Who’s jumping first? Nobody? Right, me then.'),
    selbst: z('Das Springseil. Den Griff habe ich damals geklebt. Coach Sanja soll ihn prüfen, bevor wer springt.', 'The skipping rope. I glued that handle myself. Coach Sanja should check it before anyone jumps.') } },
];

export const DECKEL = z('Der Deckel hebt sich. Innen ist es trocken. Es riecht nach Papier.', 'The lid lifts. It’s dry inside. It smells of paper.');
export const ZEUGNIS: Record<Weg, Zweisprachig> = {
  leise: z('Und das ist meines. Das Jahreszeugnis der 1A. Geographie: Genügend. Und die wollte zur See.', 'And this one’s mine. My school report from class 1A. Geography: just about passed. And that girl wanted to go to sea.'),
  alle: z('Bleibt noch meines. Das Jahreszeugnis. Geographie: Genügend. Und die wollte zur See. Lachen ist erlaubt.', 'That leaves mine. My school report. Geography: just about passed. And that girl wanted to go to sea. You’re allowed to laugh.'),
  selbst: z('Zuerst meines, so war es ausgemacht. Mein Jahreszeugnis. Geographie: Genügend. Und die wollte zur See.', 'Mine first, that was the deal. My school report. Geography: just about passed. And that girl wanted to go to sea.'),
};
export const VOR_DER_SEITE: Record<Weg, Zweisprachig> = {
  leise: z('Jetzt die Seite. Setz dich, wenn du willst. Ich lese sie nur einmal.', 'Now the page. Sit down if you like. I’m only reading it once.'),
  alle: z('So. Und jetzt die Seite, wegen der ihr 1998 umsonst gewartet habt.', 'Right. And now the page that kept you all waiting for nothing in 1998.'),
  selbst: z('Und jetzt lese ich als Erste vor. Das habe ich 1973 versprochen.', 'And now I’m the first to read aloud. I promised that in 1973.'),
};

/** Nach ihrer Seite, wenn alle dabei sind: je ein Satz. */
export const ANTWORTEN: [string, Zweisprachig][] = [
  ['ferdl', z('Ich bin auch dageblieben, Gerti. Beschwert hat sich keiner.', 'I stayed as well, Gerti. Nobody’s complained.')],
  ['novak', z('Guter Text. Nur der letzte Satz stimmt nicht.', 'Good writing. It’s just the last sentence that’s wrong.')],
  ['yildiz', z('Fürs Protokoll: Die Vermutung ist widerlegt.', 'For the record: the hypothesis has been disproved.')],
  ['winkler', z('Seite 12 ist schlimmer.', 'Page 12 is worse.')],
  ['okafor', z('Den Schlüssel zum Musiksaal behalten Sie bis zum letzten Tag.', 'You’re keeping your key to the music room until your very last day.')],
  ['sanja', z('Feig ist, wer nicht kommt. Sie sind da.', 'It’s only cowardly if you don’t turn up. You’re here.')],
  ['pokorny', z('Darf das in den Ordner? Mit Ihrem Namen?', 'Can that go in the folder? With your name on it?')],
];
export const NACH_ALLEN = z('Mit Namen. Jetzt wissen es alle, und das Dach ist noch oben.', 'With my name. Now everyone knows, and the roof hasn’t fallen in.');

/** Nach ihrer Seite, wenn nur du dabei bist: Frage und Antwort. */
export const ZU_ZWEIT: [Zweisprachig, Zweisprachig][] = [
  [z('Sie haben nichts falsch gemacht.', 'You didn’t do anything wrong.'), z('Schreib mir das ins nächste Zeugnis.', 'Put that in my next report.')],
  [z('Waren Sie je auf See?', 'Did you ever go to sea?'), z('In Caorle, mit dem Tretboot. Mir ist schlecht geworden.', 'In Caorle, on a pedalo. I was sick.')],
  [z('(nichts sagen)', '(say nothing)'), z('Danke. Genau das wollte ich hören.', 'Thank you. That’s exactly what I wanted to hear.')],
];
export const NACH_ZWEIT = z('Meine Seite hast jetzt du gehört und sonst niemand. Das reicht mir.', 'You’ve heard my page now, and nobody else has. That’ll do for me.');

/** Wenn sie selbst aufmacht, schreibt sie etwas dazu. */
export const DAZU = z('Ändern darf man eine Seite nicht. Dazuschreiben schon. Hast du einen Stift?', 'You’re not allowed to change a page. Nobody said you can’t add to it. Have you got a pen?');
export const DAZU_TEXT = z('Unter dem letzten Satz steht jetzt: Auf der Schmelz geblieben. Jede Tür im Haus aufgesperrt. Gerti B., Schulwartin.', 'Under the last sentence it now says: Stayed on the Schmelz. Unlocked every door in the building. Gerti B., caretaker.');

/** Was mit den sieben Sachen passiert. */
export const VERTEILT: Record<Weg, Zweisprachig> = {
  leise: z('Die Sachen trage ich heute noch aus. Jede dorthin, wo das Siegel war. Wer fragt, bekommt keine Antwort.', 'I’ll take these things round today. Each one goes where its seal was. Anyone who asks won’t get an answer.'),
  alle: z('Die Sachen nehmt ihr mit hinunter. Hinein kommen die Seiten, der Brief und noch etwas.', 'You’re all taking your things down with you. The pages go back in, and the letter, and one more thing.'),
  selbst: z('Sieben Sachen, sieben Türen. Das gehe ich heute noch ab. Und diesmal sage ich dazu, von wem es kommt.', 'Seven things, seven doors. I’ll do the rounds today. And this time I’ll say who they’re from.'),
};
export const ZU: Record<Weg, Zweisprachig> = {
  leise: z('Zu. In 25 Jahren soll jemand anderer aufsperren. Und jetzt gehen wir, bevor wer fragt.', 'Closed. In 25 years someone else can unlock it. And now let’s go before anyone asks.'),
  alle: z('Zu. Bis in 25 Jahren, alle miteinander. Ich komme dann als Gast.', 'Closed. See you all in 25 years. I’ll be coming as a guest.'),
  selbst: z('Zu. Das wollte ich seit 1998 mit eigenen Händen machen. Hol du den Lift.', 'Closed. I’ve wanted to do that with my own hands since 1998. You go and call the lift.'),
};
/** Ein Absatz am letzten Bildschirm. */
export const SCHLUSSBILD: Record<Weg, Zweisprachig> = {
  leise: z('Frau Brandl dreht noch eine Runde durchs Haus. Danach liegt an sieben Stellen etwas, das vorher nicht dort war.', 'Frau Brandl does one more round of the building. Afterwards there’s something in seven places that wasn’t there before.'),
  alle: z('Sieben Leute gehen hinunter, alle mit etwas in der Hand. Das Fest von 1998 hat stattgefunden, nur später.', 'Seven people go back downstairs, each of them carrying something. The celebration of 1998 did take place, just a bit late.'),
  selbst: z('Frau Brandl hat für jede Tür im Haus einen Schlüssel. Heute klopft sie an.', 'Frau Brandl has a key to every door in the building. Today she knocks.'),
};

/** Was die Leute nach dem Schluss sagen, je nach Weg. */
export const NACHHER: Record<string, Record<Weg, Zweisprachig>> = {
  brandl: {
    leise: z('Im Sommer sperre ich hier zum letzten Mal zu. Das mit den sieben Sachen war niemand. Verstehen wir uns?', 'This summer I’ll lock up here for the last time. As for those seven things, nobody did that. Do we understand each other?'),
    alle: z('Im Sommer sperre ich hier zum letzten Mal zu. Die wollen mir ein Fest machen. Diesmal sage ich nicht ab.', 'This summer I’ll lock up here for the last time. They want to throw me a party. I won’t cancel this one.'),
    selbst: z('Im Sommer sperre ich hier zum letzten Mal zu. Dann fahre ich ans Meer. Mit dem Zug, ich bin ja nicht narrisch.', 'This summer I’ll lock up here for the last time. Then I’m off to the seaside. By train, I’m not daft.') },
  novak: {
    leise: z('In meinem Postfach lag ein Buch. Kein Name, nur ein Zettel: Gut aufheben. Die Schrift kenne ich jetzt.', 'There was a book in my pigeonhole. No name, just a note: keep it safe. I know that handwriting now.'),
    alle: z('Ich bin bei der „Omama“ auf Seite 40. Helga hatte recht, es fehlt einem, wenn man es weglegt.', 'I’m on page 40 of the granny book. Helga was right, you miss it when you put it down.'),
    selbst: z('Frau Brandl hat mir das Buch gebracht und gesagt, von wem damals der Zettel war. Dann hat sie sich hingesetzt und gelesen.', 'Frau Brandl brought me the book and told me who’d written that note. Then she sat down and read.') },
  yildiz: {
    leise: z('An meinem Schrankschlüssel hängt ein Röhrchen mit Erde. Ich frage nicht. Ich untersuche.', 'There’s a tube of soil hanging from my cupboard key. I’m not asking. I’m examining it.'),
    alle: z('Erste Ergebnisse vom Schulhof 1973: Sand, Lehm und ein Stück Kaugummi. Franz wäre zufrieden.', 'First results from the schoolyard of 1973: sand, clay and a bit of chewing gum. Franz would be pleased.'),
    selbst: z('Frau Brandl hat das Röhrchen über die Stiege heruntergetragen. Der Lift ruckelt ihr zu sehr.', 'Frau Brandl carried the tube down the stairs. She says the lift’s too bumpy.') },
  winkler: {
    leise: z('Unter meiner Tischlade klebt jetzt ein Rechenheft. 7 mal 8 ist 54. Ich lasse es kleben.', 'There’s a maths book stuck under my desk drawer now. 7 times 8 is 54. I’m leaving it there.'),
    alle: z('Ich habe es an die Tafel geschrieben: 7 mal 8 ist 54. Bis jetzt hat sich niemand gemeldet.', 'I’ve written it on the board: 7 times 8 is 54. Nobody’s put their hand up yet.'),
    selbst: z('Das Heft hat sie mir in die Hand gegeben. Und hergeschaut hat sie dabei auch.', 'She put the maths book in my hand. And this time she looked at me.') },
  okafor: {
    leise: z('Im Flügel lagen acht Takte, genau beim tiefen C. Ich habe sie gespielt, bei offenem Fenster.', 'There were eight bars inside the piano, right on the low C. I played them with the window open.'),
    alle: z('Die acht Takte habe ich jetzt dreimal gespielt. Takt sechs ist schwerer, als er ausschaut.', 'I’ve played the eight bars three times now. Bar six is harder than it looks.'),
    selbst: z('Sie hat mir die Noten gebracht und ist alle acht Takte lang geblieben. Geklatscht hat sie nicht, aber genickt.', 'She brought me the music and stayed for all eight bars. She didn’t clap, but she did nod.') },
  pokorny: {
    leise: z('Im Ordner 1998 liegt jetzt eine Zeitung von 1973. Falsches Jahr, richtiger Ordner. Ich lasse sie dort.', 'There’s a newspaper from 1973 in the 1998 folder. Wrong year, right folder. I’m leaving it there.'),
    alle: z('Im Ordner 1998 steht jetzt alles, mit Namen. Die Zeitung habe ich noch nicht aufgeschlagen. Ich genieße das.', 'It’s all in the 1998 folder now, with names. I still haven’t opened the newspaper. I’m enjoying that.'),
    selbst: z('Sie hat mir eine Stunde lang von 1998 erzählt. Der Ordner geht nicht mehr zu.', 'She talked to me about 1998 for an hour. The folder won’t shut any more.') },
  ferdl: {
    leise: z('Beim Hochbeet war schon wieder eine Dose, mit vierzehn Kernen drin. Die Gerti lernt es nicht mehr.', 'There was another tin by the raised bed, with fourteen seeds in it. Gerti will never learn.'),
    alle: z('Zwölf Kerne sind in der Erde. Komm im Sommer wieder, dann wissen wir mehr.', 'Twelve seeds are in the ground. Come back in summer, then we’ll know more.'),
    selbst: z('Die Gerti war da, mit den Kernen. Wir haben sie miteinander gesetzt. Geredet haben wir auch, aber nicht zu viel.', 'Gerti came by with the seeds. We planted them together. We talked as well, but not too much.') },
  sanja: {
    leise: z('Im Erste-Hilfe-Koffer liegt ein Springseil. Ich kontrolliere ihn ab jetzt zweimal in der Woche.', 'There’s a skipping rope in the first-aid kit. From now on I’m checking it twice a week.'),
    alle: z('Vierzig Sprünge ohne Fehler, und der Griff hält. Das Seil hängt jetzt im Turnsaal.', 'Forty jumps without a mistake, and the handle’s holding. The rope’s hanging in the gym now.'),
    selbst: z('Frau Brandl hat das Seil selbst aufgehängt. Vorher ist sie gesprungen. Achtmal, ich habe gezählt.', 'Frau Brandl hung the rope up herself. She had a go first. Eight jumps, I counted.') },
};
