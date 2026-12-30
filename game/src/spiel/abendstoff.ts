// „Der offene Abend“: vier Räume mit je drei Aufgaben, dazu vier Gäste mit ihren Nachfragen. Hier stehen nur Texte und Orte,
// der Ablauf ist in abend.ts, das Dunkel in welt/stoffe.ts (ABEND_GLSL, dieselbe Reihenfolge der Räume).
// Alles ist frei erfunden, auch die Personen.

import type { Aufgabe } from '../aufgaben/daten';
import type { FigurOpt } from '../welt/figur2';
import { BODEN, OG2 } from '../welt/masse';
import { BLICK, type Charakter, type Zweisprachig } from './orte';

const z = (de: string, en: string): Zweisprachig => ({ de, en });
export type Punkt2 = [x: number, z: number];

/** Was ein Gast zu einer Tafel wissen will. Die erste Antwort ist die richtige, gezeigt werden sie gemischt. */
export interface Nachfrage { frage: Zweisprachig; antworten: [Zweisprachig, Zweisprachig, Zweisprachig]; danke: Zweisprachig }
export interface Stueck {
  aufgabe: Aufgabe; nachfrage: Nachfrage;
  /** Wo die Tafel hängt. seite: Kamera beim Aufgehen, Meter nach rechts */
  tafel: { x: number; z: number; blick: number; seite?: number };
  /** Dort steht der Gast */
  gast: Punkt2;
  /** Dort steht man beim Reden: Hinter dem Gast ist dann die Tafel zu sehen, und die Kamera hat hinter einem Platz */
  ich: Punkt2;
  /** Welches Drittel des Raums hell wird */
  lampe: 0 | 1 | 2;
}
export interface Abendraum {
  id: string; name: Zweisprachig; /** in der Bibliothek, im Klassenzimmer … */ wo: Zweisprachig; y: number; stuecke: Stueck[];
  gast: Charakter; koerper: Partial<FigurOpt>;
  /** Vom Gang zur Tür herein; der letzte Punkt liegt auf der Gehlinie */
  herein: Punkt2[];
  /** Gehlinie im Raum, an der alle drei Tafeln liegen */
  linie: Punkt2[];
  /** Womit der Gast anfängt, womit er geht, und was er von Ida gehört hat */
  gruss: Zweisprachig; ab: Zweisprachig; ida: Zweisprachig;
  /** Wer sonst hier unterrichtet, wo diese Person an dem Abend steht, und was sie sagt: vorher, nachher */
  lehrkraft: { id: string; ort: [number, number, number]; blick: number; bereich: string; vorher: Zweisprachig; nachher: Zweisprachig };
}

const aufgabe = (a: Partial<Aufgabe> & Pick<Aufgabe, 'id' | 'typ' | 'fach' | 'ort'>): Aufgabe => ({
  pakete: ['abend'], sprache: 'de', figur: '', frage: '', antworten: [], richtig: [], medien: '', hinweis: '', punkte: 10, quelle: '', titel: '', wissen: '', stufe: '', ...a,
});
const O = Math.PI / 2; // Tafel an der Westwand, schaut nach Osten

export const RAEUME: Abendraum[] = [
  // ------------------------------------------------------------ Bibliothek
  {
    id: 'bibliothek', name: z('Bibliothek', 'Library'), wo: z('in der Bibliothek', 'in the library'), y: BODEN, herein: [[16.9, 1.9], [19.2, 3.2], [22.9, 3.2]], linie: [[22.9, 3.2], [31.4, 3.15]],
    gast: { id: 'lindner', name: 'Frau Lindner', rolle: z('Gast', 'Guest'), bereich: 'bibliothek', ort: [16.9, BODEN, 1.9], blick: BLICK.O, aussehen: { haut: 0xf0c4a0, haar: 0x5a3823, frisur: 'lang', jacke: 0x7a4a3a, hose: 0x2d3444 } },
    koerper: { koerper: 'ew', alter: 40, art: 'w', eigen: { schnitt: 'strick', hosenart: 'jeans', hals: 'kette', sack: 'nein' } },
    gruss: z('Guten Abend. Meine Tochter kommt im Herbst in die erste Klasse, darum schau ich mir alles genau an.', 'Good evening. My daughter’s starting here in autumn, so I’m having a good look at everything.'),
    ab: z('Danke. Hier wird sie sich wohlfühlen, sie liest unter der Decke weiter, wenn das Licht aus ist.', 'Thank you. She’ll like it here. She goes on reading under the covers when the light’s off.'),
    ida: z('Hast du sie übrigens gesehen? Ida, zehn Jahre, gelber Schal. Sie geht gern voraus, vor allem, wenn es irgendwo laut ist.', 'Have you seen her, by the way? Ida, ten years old, yellow scarf. She likes to go on ahead, especially when it gets noisy.'),
    lehrkraft: { id: 'novak', ort: [17.4, BODEN, -4.1], blick: BLICK.N, bereich: 'speise', vorher: z('Geh du ruhig in die Bibliothek. Ich schneide hier noch den Kuchen auf.', 'You go on to the library. I’m still cutting the cake here.'), nachher: z('Ich hab bis hierher gesehen, dass drüben Licht ist. Ein Stück Kuchen heb ich dir auf.', 'I could see the light over there from here. I’ll save you a piece of cake.') },
    stuecke: [
      {
        aufgabe: aufgabe({
          id: 'abend-1', typ: 'reihenfolge', fach: 'Geschichte', ort: 'bibliothek-1', titel: 'Vom Ton zum Schirm', frage: 'Worauf haben Menschen gelesen? Ordne von alt nach neu.',
          antworten: ['Tontafel', 'Papyrusrolle', 'Gedrucktes Buch', 'E-Book'], hinweis: 'Papyrus wächst am Nil, Ton gibt es fast überall. Mit Ton haben die Menschen angefangen.',
          wissen: 'Keilschrift auf Tontafeln gab es schon um 3300 v. Chr., beschriebenen Papyrus rund 700 Jahre später. Papier kommt aus China und ist viel jünger.',
          en: { titel: 'From clay to screen', frage: 'What have people read from? Put these in order, oldest first.', antworten: ['Clay tablet', 'Papyrus scroll', 'Printed book', 'E-book'], hinweis: 'Papyrus grows along the Nile, clay is found almost everywhere. Clay is where people started.', wissen: 'Cuneiform on clay tablets goes back to about 3300 BC. Written papyrus came some 700 years later. Paper comes from China and is much younger.' },
        }),
        nachfrage: {
          frage: z('Meine Tochter sagt, die Ägypter haben das Papier erfunden. Stimmt das?', 'My daughter says the Egyptians invented paper. Is that right?'),
          antworten: [z('Nein, die hatten Papyrus. Papier kommt aus China.', 'No, they had papyrus. Paper comes from China.'), z('Ja, Papyrus und Papier sind dasselbe.', 'Yes, papyrus and paper are the same thing.'), z('Nein, das erste Papier waren Tontafeln.', 'No, the first paper was clay tablets.')],
          danke: z('Dann muss ich daheim etwas richtigstellen. Sie wird sich freuen, sie streitet gern.', 'Then I’ve got something to put right at home. She’ll be pleased, she loves a good argument.'),
        },
        tafel: { x: 25.35, z: 6.74, blick: Math.PI, seite: 0.62 }, gast: [25.12, 5.15], ich: [24.72, 3.75], lampe: 0,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-2', typ: 'zahl', fach: 'Deutsch', ort: 'bibliothek-2', titel: 'Die lange Nummer', frage: 'Fast jedes neue Buch hat auf der Rückseite eine ISBN, damit man es überall findet. Wie viele Ziffern hat sie heute?',
          richtig: ['13'], einheit: 'Ziffern', hinweis: 'Nimm ein Buch aus deiner Schultasche und zähl nach. Die Bindestriche zählen nicht.',
          wissen: 'Seit 1. Jänner 2007 hat eine ISBN 13 Ziffern. Davor waren es zehn Stellen, und die letzte konnte auch ein X sein.',
          en: { titel: 'The long number', frage: 'Nearly every new book has an ISBN on the back so that you can find it anywhere. How many digits does it have today?', einheit: 'digits', hinweis: 'Take a book out of your school bag and count. Hyphens don’t count.', wissen: 'Since 1 January 2007 an ISBN has had 13 digits. Before that it had ten characters, and the last one could be an X.' },
        }),
        nachfrage: {
          frage: z('Ich hab daheim einen Roman, da hat die Nummer nur zehn Stellen. Ist das ein Druckfehler?', 'I’ve got a novel at home, and its number has only ten digits. Is that a misprint?'),
          antworten: [z('Nein, der ist vor 2007 erschienen.', 'No, it came out before 2007.'), z('Ja, es waren immer schon 13.', 'Yes, it’s always been 13.'), z('Nein, Romane haben immer zehn.', 'No, novels always have ten.')],
          danke: z('Stimmt, den hab ich noch als Schülerin gekauft. Jetzt fühle ich mich alt.', 'True, I bought it when I was still at school. Now I feel old.'),
        },
        tafel: { x: 28.0, z: 0.5, blick: 0 }, gast: [28.35, 1.68], ich: [28.1, 2.9], lampe: 1,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-3', typ: 'multiple_choice', fach: 'Englisch', ort: 'bibliothek-3', titel: 'Borrow oder lend?', frage: 'Can I ___ this book from you until Friday?',
          antworten: ['lend', 'borrow', 'give'], richtig: ['borrow'], hinweis: 'Schau auf das Wort „from“: Das Buch kommt zu dir.',
          wissen: 'Wer etwas bekommt, sagt borrow: I borrow a book from you. Wer es hergibt, sagt lend: I lend you a book.',
          en: { titel: 'Borrow or lend?', hinweis: 'Look at the word “from”: the book is coming to you.', wissen: 'If you get something, you borrow it: I borrow a book from you. If you hand it over, you lend it: I lend you a book.' },
        }),
        nachfrage: {
          frage: z('Und umgekehrt? Wenn ich dir mein Buch gebe, sag ich dann: I borrow you my book?', 'What about the other way round? If I give you my book, do I say: I borrow you my book?'),
          antworten: [z('Nein: I lend you my book.', 'No: I lend you my book.'), z('Ja, borrow passt immer.', 'Yes, borrow always works.'), z('Nein: I give you my book from you.', 'No: I give you my book from you.')],
          danke: z('Lend. Das hab ich dreißig Jahre lang falsch gesagt, und niemand hat etwas gesagt.', 'Lend. I’ve been getting that wrong for thirty years, and nobody ever told me.'),
        },
        tafel: { x: 31.3, z: 0.5, blick: 0 }, gast: [31.0, 1.68], ich: [31.07, 2.9], lampe: 2,
      },
    ],
  },
  // ------------------------------------------------------------ Klassenzimmer
  {
    id: 'klasse', name: z('Klassenzimmer', 'Classroom'), wo: z('im Klassenzimmer', 'in the classroom'), y: BODEN, herein: [[12.7, 32.4], [13.1, 30], [14.8, 30]], linie: [[14.8, 25.6], [14.8, 34.9]],
    gast: { id: 'moser', name: 'Herr Moser', rolle: z('Gast', 'Guest'), bereich: 'klasse', ort: [12.7, BODEN, 32.4], blick: BLICK.N, aussehen: { haut: 0xf0c4a0, haar: 0xd8d8d4, frisur: 'kurz', jacke: 0x4c5a3a, hose: 0x4a4038 } },
    koerper: { koerper: 'am', alter: 70, art: 'm', eigen: { schnitt: 'hemd', muster: 'karo', zweit: 0, hosenart: 'stoff', brille: 'rund', schuhe: 7, sack: 'nein' } },
    gruss: z('Grüß Gott. Mein Enkel schickt mich vor. Ich soll nachschauen, ob man hier etwas lernt, das man auch brauchen kann.', 'Hello there. My grandson’s sent me ahead. I’m to find out whether you learn anything useful here.'),
    ab: z('Ich sag ihm, er kann kommen. Und dass er Fragen stellen soll, das hab ich in der Schule nie getan.', 'I’ll tell him he can come. And that he should ask questions. I never did when I was at school.'),
    ida: z('Vorhin war ein Mädchen da, gelber Schal. Sie wollte wissen, ob man in dieser Schule hinauskann, ohne hinauszugehen. So etwas gibt es nicht, hab ich gesagt.', 'There was a girl here earlier, yellow scarf. She wanted to know if there’s a way to be outside at this school without leaving it. There’s no such thing, I told her.'),
    lehrkraft: { id: 'winkler', ort: [13.0, BODEN, 34.4], blick: BLICK.W, bereich: 'atrium', vorher: z('Mein Klassenzimmer ist noch finster. Ich würde dir ja helfen, aber dann wäre es wieder meine Tafel und nicht deine.', 'My classroom’s still dark. I’d help you, but then it would be my board again and not yours.'), nachher: z('Hell ist es. Ich hab vom Gang aus mitgelesen, da stimmt alles.', 'It’s bright now. I read your boards from the corridor. It’s all correct.') },
    stuecke: [
      {
        aufgabe: aufgabe({
          id: 'abend-4', typ: 'zahl', fach: 'Mathematik', ort: 'klasse-1', titel: 'Vier Zentimeter', frage: 'Auf einer Karte im Maßstab 1 : 25 000 sind zwei Orte 4 cm voneinander entfernt. Wie viele Meter sind das in Wirklichkeit?',
          richtig: ['1000'], einheit: 'Meter', hinweis: '1 cm auf der Karte sind 25 000 cm in Wirklichkeit. Das sind 250 Meter.',
          wissen: '1 : 25 000 heißt: In Wirklichkeit ist alles 25 000-mal so lang wie auf der Karte. Aus 4 cm werden 100 000 cm, also 1 Kilometer.',
          en: { titel: 'Four centimetres', frage: 'On a map with a scale of 1 : 25,000, two places are 4 cm apart. How many metres is that in real life?', einheit: 'metres', hinweis: '1 cm on the map is 25,000 cm in real life. That’s 250 metres.', wissen: '1 : 25,000 means that everything’s 25,000 times as long in real life as it is on the map. So 4 cm becomes 100,000 cm, or 1 kilometre.' },
        }),
        nachfrage: {
          frage: z('Auf meiner Wanderkarte steht 1 : 50 000. Sind 4 cm dort auch ein Kilometer?', 'My hiking map says 1 : 50,000. Are 4 cm a kilometre on that one too?'),
          antworten: [z('Nein, dort sind es zwei Kilometer.', 'No, on that map it’s two kilometres.'), z('Ja, 4 cm bleiben 4 cm.', 'Yes, 4 cm is always 4 cm.'), z('Nein, dort ist es nur ein halber.', 'No, on that map it’s only half a kilometre.')],
          danke: z('Zwei! Darum war ich voriges Jahr erst im Finstern bei der Hütte.', 'Two! So that’s why it was dark when I got to the hut last year.'),
        },
        tafel: { x: 14.85, z: 24.07, blick: 0 }, gast: [15.3, 25.3], ich: [14.85, 26.7], lampe: 0,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-5', typ: 'zuordnen', fach: 'GWB', ort: 'klasse-4', titel: 'Stadt am Fluss', frage: 'Welcher Fluss fließt durch welche Landeshauptstadt?',
          antworten: ['Graz = Mur', 'Linz = Donau', 'Innsbruck = Inn', 'Salzburg = Salzach'], hinweis: 'Zwei Städte tragen ihren Fluss im Namen, oder wenigstens den Anfang davon.',
          wissen: 'Flüsse waren Verkehrswege, lange bevor es Bahnen gab. Klagenfurt kommt ohne großen Fluss aus: Die Drau fließt südlich an der Stadt vorbei.',
          en: { titel: 'City on a river', frage: 'Which river flows through which Austrian city?', antworten: ['Graz = Mur', 'Linz = Danube', 'Innsbruck = Inn', 'Salzburg = Salzach'], hinweis: 'Two of the cities have their river in their name, or at least the first part of it.', wissen: 'Rivers were transport routes long before there were railways. Klagenfurt gets by without a big river: the Drau passes south of the city.' },
        }),
        nachfrage: {
          frage: z('Und Klagenfurt? Dort fließt doch die Drau durch.', 'What about Klagenfurt? The Drau flows through it, doesn’t it?'),
          antworten: [z('Nein, die Drau fließt südlich an der Stadt vorbei.', 'No, the Drau passes south of the city.'), z('Ja, mitten durch die Altstadt.', 'Yes, right through the old town.'), z('Nein, dort ist es die Donau.', 'No, it’s the Danube there.')],
          danke: z('Da hab ich drei Jahre gewohnt. Sag das bitte niemandem.', 'I lived there for three years. Please don’t tell anyone.'),
        },
        tafel: { x: 14.08, z: 31.76, blick: O, seite: -0.6 }, gast: [15.1, 32.15], ich: [16.35, 32.8], lampe: 1,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-6', typ: 'multiple_choice', fach: 'Informatik', ort: 'klasse-3', titel: 'Das gute Passwort', frage: 'Welches Passwort ist am schwersten zu knacken?',
          antworten: ['Sommer2027!', 'P@ssw0rt', 'gurke-tram-wolke-sieben-knopf', '19082015'], richtig: ['gurke-tram-wolke-sieben-knopf'], hinweis: 'Programme probieren zuerst bekannte Wörter, Jahreszahlen und die üblichen Tricks wie 0 statt o.',
          wissen: 'Länge bringt mehr als Rufzeichen und Ziffern. Und jedes Konto braucht sein eigenes Passwort: Wird eines gestohlen, bleiben die anderen zu.',
          en: { titel: 'A good password', frage: 'Which password is the hardest to crack?', antworten: ['Summer2027!', 'P@ssw0rd', 'cucumber-tram-cloud-seven-button', '19082015'], richtig: ['cucumber-tram-cloud-seven-button'], hinweis: 'Programs start with well-known words, years and the usual tricks such as 0 instead of o.', wissen: 'Length does more than exclamation marks and digits. And every account needs its own password: if one’s stolen, the others stay locked.' },
        }),
        nachfrage: {
          frage: z('Ich nehm überall dasselbe, dafür ein ganz langes. Das reicht, oder?', 'I use the same one everywhere, but it’s a really long one. That’s enough, isn’t it?'),
          antworten: [z('Nein. Wird es einmal gestohlen, sind alle Konten offen.', 'No. If it’s stolen once, all your accounts are open.'), z('Ja, lang genug ist lang genug.', 'Yes, long enough is long enough.'), z('Ja, wenn ein Rufzeichen dabei ist.', 'Yes, as long as there’s an exclamation mark in it.')],
          danke: z('Dann hab ich heute noch Arbeit. Elf Konten, mindestens.', 'Then I’ve got some work to do tonight. Eleven accounts at least.'),
        },
        tafel: { x: 14.95, z: 36.44, blick: Math.PI }, gast: [15.25, 35.2], ich: [14.95, 33.8], lampe: 2,
      },
    ],
  },
  // ------------------------------------------------------------ BIO-Saal
  {
    id: 'labor', name: z('BIO-Saal', 'Biology room'), wo: z('im BIO-Saal', 'in the biology room'), y: OG2, herein: [[-12.3, 20.8], [-12.7, 18.2], [-15.1, 18.1]], linie: [[-19.6, 18.2], [-15.1, 18.1], [-15.1, 11.5], [-20.0, 11.5]],
    gast: { id: 'haddad', name: 'Frau Haddad', rolle: z('Gast', 'Guest'), bereich: 'labor', ort: [-12.3, OG2, 20.8], blick: BLICK.N, aussehen: { haut: 0xd9a278, haar: 0x2a1d18, frisur: 'dutt', jacke: 0x3f6286, hose: 0x2d3444 } },
    koerper: { koerper: 'aw', alter: 57, art: 'w', eigen: { schnitt: 'jacke', zweit: 0, hosenart: 'stoff', arm: 'uhr', sack: 'nein' } },
    gruss: z('Hallo! Ich bin Krankenpflegerin und komm direkt vom Dienst. Meine Nichte will hierher, also zeig mir, was ihr da macht.', 'Hi! I’m a nurse and I’ve come straight from work. My niece wants to go to this school, so show me what you do here.'),
    ab: z('Das hätte ich in der Ausbildung gebraucht, so an der Wand, zum Nachlesen. Danke dir.', 'I could have done with that when I was training, up on a wall where you can look it up. Thank you.'),
    ida: z('Auf der Stiege ist mir ein Mädchen begegnet, gelber Schal. Sie hat gefragt, ob man mit einem Mikroskop Sterne sieht. Nein, hab ich gesagt, dafür musst du an die frische Luft.', 'I met a girl on the stairs, yellow scarf. She asked me if you can see stars through a microscope. No, I said, for that you need to be out in the fresh air.'),
    lehrkraft: { id: 'yildiz', ort: [-12.6, OG2, 15.6], blick: BLICK.O, bereich: 'stock2', vorher: z('Ich darf nicht hinein, sonst räume ich auf. Pass auf die Hocker auf, die sieht man im Finstern nicht.', 'I mustn’t go in, or I’ll start tidying up. Watch out for the stools, you can’t see them in the dark.'), nachher: z('Drei Tafeln, und kein einziger Kolben ist umgefallen. Ich bin beeindruckt.', 'Three boards and not a single flask knocked over. I’m impressed.') },
    stuecke: [
      {
        aufgabe: aufgabe({
          id: 'abend-7', typ: 'reihenfolge', fach: 'Biologie', ort: 'labor-1', titel: 'Der Weg der Jause', frage: 'Du beißt in ein Käsebrot. Wo kommt es vorbei? Ordne von oben nach unten.',
          antworten: ['Mund', 'Speiseröhre', 'Magen', 'Dünndarm', 'Dickdarm'], hinweis: 'Der dicke kommt nach dem dünnen.',
          wissen: 'Der Dünndarm ist bei Erwachsenen mehrere Meter lang. Dort gelangen die Nährstoffe ins Blut, im Dickdarm wird vor allem noch Wasser entzogen.',
          en: { titel: 'Where your snack goes', frage: 'You take a bite of a cheese sandwich. Where does it go? Put the stops in order.', antworten: ['Mouth', 'Gullet', 'Stomach', 'Small intestine', 'Large intestine'], hinweis: 'The large one comes after the small one.', wissen: 'In adults the small intestine is several metres long. That’s where nutrients get into the blood. The large intestine mostly takes out water.' },
        }),
        nachfrage: {
          frage: z('Eine Prüfungsfrage: Wo kommen die Nährstoffe ins Blut? Im Magen, oder?', 'Here’s a test question: where do the nutrients get into the blood? In the stomach, right?'),
          antworten: [z('Nein, vor allem im Dünndarm.', 'No, mostly in the small intestine.'), z('Ja, dafür ist der Magen da.', 'Yes, that’s what the stomach’s for.'), z('Nein, erst im Dickdarm.', 'No, not until the large intestine.')],
          danke: z('Richtig. Bei uns auf der Station rätseln da manche auch noch.', 'Correct. Some people on my ward still have to think about that one.'),
        },
        tafel: { x: -20.1, z: 10.07, blick: 0 }, gast: [-19.65, 11.25], ich: [-20.0, 12.45], lampe: 0,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-8', typ: 'wahr_falsch', fach: 'Physik', ort: 'labor-2', titel: 'Laut unter Wasser', frage: 'Schall ist im Wasser schneller als in der Luft.',
          richtig: ['wahr'], hinweis: 'Im Wasser liegen die Teilchen viel enger beisammen als in der Luft.',
          wissen: 'In der Luft kommt der Schall rund 340 Meter in der Sekunde weit, im Wasser rund 1500 Meter. Er braucht Teilchen, die ihn weitergeben: Im leeren Raum ist es still.',
          en: { titel: 'Loud under water', frage: 'Sound travels faster in water than in air.', hinweis: 'The particles in water are much closer together than in air.', wissen: 'In air, sound travels about 340 metres per second. In water it’s about 1,500 metres. It needs particles to pass it on: in empty space it’s silent.' },
        }),
        nachfrage: {
          frage: z('Dann muss er im Weltall ja noch schneller sein. Da ist gar nichts im Weg.', 'Then it must be even faster in space. There’s nothing in the way at all.'),
          antworten: [z('Nein, wo nichts ist, kommt auch kein Schall weiter.', 'No, where there’s nothing, sound can’t travel.'), z('Ja, dort ist er am schnellsten.', 'Yes, it’s fastest there.'), z('Nein, dort ist er so schnell wie in der Luft.', 'No, it’s as fast there as it is in air.')],
          danke: z('Dann stimmen die Explosionen in den Filmen alle nicht. Schade eigentlich.', 'So all those explosions in films are wrong. That’s a shame, really.'),
        },
        tafel: { x: -17.75, z: 19.74, blick: Math.PI }, gast: [-18.2, 18.8], ich: [-17.7, 17.75], lampe: 1,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-9', typ: 'zahl', fach: 'Chemie', ort: 'labor-3', titel: 'H₂O', frage: 'Aus wie vielen Atomen besteht ein einziges Wassermolekül?',
          richtig: ['3'], einheit: 'Atome', hinweis: 'Lies die Formel H₂O genau: Die kleine Zahl gehört zum Buchstaben davor.',
          wissen: 'Zwei Atome Wasserstoff und ein Atom Sauerstoff. Steht hinter einem Buchstaben keine Zahl, ist es genau ein Atom.',
          en: { titel: 'H₂O', frage: 'How many atoms are there in a single water molecule?', einheit: 'atoms', hinweis: 'Look closely at the formula H₂O: the small number belongs to the letter in front of it.', wissen: 'Two hydrogen atoms and one oxygen atom. If there’s no number after a letter, it’s exactly one atom.' },
        }),
        nachfrage: {
          frage: z('Und CO₂? Wie viele sind es da?', 'What about CO₂? How many are there in that?'),
          antworten: [z('Auch drei: ein Kohlenstoff, zwei Sauerstoff.', 'Three as well: one carbon, two oxygen.'), z('Zwei: ein C und ein O.', 'Two: one C and one O.'), z('Vier: zwei C und zwei O.', 'Four: two Cs and two Os.')],
          danke: z('Genau. Und davon atmen wir hier herinnen gerade ganz schön viel aus. Machst du ein Fenster auf?', 'Exactly. And we’re breathing out quite a lot of it in here. Would you open a window?'),
        },
        tafel: { x: -14.95, z: 10.07, blick: 0 }, gast: [-15.0, 11.3], ich: [-15.25, 12.6], lampe: 2,
      },
    ],
  },
  // ------------------------------------------------------------ Musiksaal
  {
    id: 'musik', name: z('Musiksaal', 'Music room'), wo: z('im Musiksaal', 'in the music room'), y: OG2, herein: [[-4.8, 35.4], [-3.3, 36.0], [-3.3, 39.1]], linie: [[-11.0, 39.1], [-1.2, 39.1]],
    gast: { id: 'berger', name: 'Herr Berger', rolle: z('Gast', 'Guest'), bereich: 'musik', ort: [-4.8, OG2, 35.4], blick: BLICK.S, aussehen: { haut: 0xe8b48e, haar: 0x5a3823, frisur: 'kurz', jacke: 0x7a2f3a, hose: 0x22252c } },
    koerper: { koerper: 'em', alter: 46, art: 'm', eigen: { schnitt: 'college', muster: 'aermel', zweit: 0, motiv: 'note', hosenart: 'jeans', schuhe: 7, sack: 'nein' } },
    gruss: z('Servus. Ich spiel Trompete in einer Blasmusik, darum bin ich gleich da herauf. Der Rest vom Haus interessiert mich ehrlich gesagt weniger.', 'Hi. I play the trumpet in a brass band, so I’ve come straight up here. I’m less interested in the rest of the building, to be honest.'),
    ab: z('Gut gemacht. Wenn ihr einmal eine Trompete braucht: Ich wohn gleich ums Eck.', 'Well done. If you ever need a trumpet player, I live just round the corner.'),
    ida: z('Da ist ein Mädchen in der Tür gestanden, gelber Schal. Sie hat auf das Licht gezeigt und gesagt: „Schon wieder eins.“ Dann ist sie zur Glastür hinüber, und weg war sie.', 'There was a girl standing in the doorway, yellow scarf. She pointed at the light and said, “There’s another one.” Then she went over to the glass door and was gone.'),
    lehrkraft: { id: 'okafor', ort: [-1.7, OG2, 36.0], blick: BLICK.N, bereich: 'stock2', vorher: z('Ich steh vor der Tür und höre zu, wie still es da drin ist. Mach du das Licht, ich mach nachher die Musik.', 'I’m standing at the door listening to how quiet it is in there. You do the light, I’ll do the music afterwards.'), nachher: z('Sehr schön. Und niemand hat das Schlagzeug angerührt, das hab ich gehört.', 'Lovely. And nobody touched the drums, I would’ve heard that.') },
    stuecke: [
      {
        aufgabe: aufgabe({
          id: 'abend-10', typ: 'zuordnen', fach: 'Musik', ort: 'musik-2', titel: 'Wer gehört wohin?', frage: 'Ordne die Instrumente ihrer Familie zu.',
          antworten: ['Geige = Streicher', 'Trompete = Blech', 'Querflöte = Holz', 'Pauke = Schlagwerk'], hinweis: 'Bei einem ist das Material eine falsche Spur.',
          wissen: 'Es zählt, wie der Ton entsteht. Die Querflöte ist heute meist aus Metall und gehört trotzdem zu den Holzbläsern: Die Luft bricht sich an einer Kante, die Lippen schwingen nicht mit.',
          en: { titel: 'Who belongs where?', frage: 'Match each instrument to its family.', antworten: ['Violin = strings', 'Trumpet = brass', 'Flute = woodwind', 'Timpani = percussion'], hinweis: 'For one of them, the material will mislead you.', wissen: 'What counts is how the sound is made. Most flutes are metal today, but they’re still woodwind: the air splits at an edge, and the player’s lips don’t vibrate.' },
        }),
        nachfrage: {
          frage: z('Unsere Flötistin hat eine aus Silber. Dann gehört sie jetzt zu uns, zum Blech?', 'Our flute player’s got a silver one. So she’s with us now, in the brass section?'),
          antworten: [z('Nein, es zählt, wie der Ton entsteht.', 'No, what counts is how the sound is made.'), z('Ja, Silber ist ja ein Metall.', 'Yes, silver’s a metal, after all.'), z('Nein, sie gehört zum Schlagwerk.', 'No, she belongs to percussion.')],
          danke: z('Das wird sie freuen. Sie will nämlich auf keinen Fall neben uns sitzen.', 'She’ll be glad. She really doesn’t want to sit next to us.'),
        },
        tafel: { x: -11.1, z: 37.38, blick: 0 }, gast: [-10.65, 38.55], ich: [-11.05, 39.8], lampe: 0,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-11', typ: 'zahl', fach: 'Musik', ort: 'musik-3', titel: 'Acht Takte Walzer', frage: 'Ein Walzer steht im Dreivierteltakt. Wie viele Viertelschläge haben acht Takte?',
          richtig: ['24'], einheit: 'Viertel', hinweis: 'Ein Takt hat drei Schläge.',
          wissen: 'Im Dreivierteltakt ist der erste Schlag betont, zwei leichte folgen: eins, zwei, drei. Acht Takte sind 24 Viertel.',
          en: { titel: 'Eight bars of waltz', frage: 'A waltz is in three-four time. How many crotchet beats are there in eight bars?', einheit: 'beats', hinweis: 'There are three beats in a bar.', wissen: 'In three-four time the first beat is strong and two light ones follow: one, two, three. Eight bars are 24 crotchets.' },
        }),
        nachfrage: {
          frage: z('Beim Tanzen komm ich immer raus. Auf welchen Schlag muss ich eigentlich fest auftreten?', 'I always lose the beat when I dance. Which beat am I supposed to step on firmly?'),
          antworten: [z('Auf den ersten, der ist betont.', 'On the first one, that’s the strong beat.'), z('Auf den dritten.', 'On the third.'), z('Auf alle drei gleich.', 'On all three, the same.')],
          danke: z('Eins, zwei, drei. Meine Frau wird sich wundern.', 'One, two, three. My wife will be surprised.'),
        },
        tafel: { x: -8.4, z: 37.38, blick: 0 }, gast: [-7.95, 38.55], ich: [-8.35, 39.8], lampe: 1,
      },
      {
        aufgabe: aufgabe({
          id: 'abend-12', typ: 'multiple_choice', fach: 'Kunst', ort: 'musik-4', titel: 'Grün aus zwei Tuben', frage: 'Im Malkasten fehlt das Grün. Welche zwei Farben mischst du?',
          antworten: ['Gelb', 'Rot', 'Blau', 'Weiß'], richtig: ['Gelb', 'Blau'], hinweis: 'Eine davon hat der Himmel, die andere die Sonne in jeder Kinderzeichnung.',
          wissen: 'Malfarben schlucken einen Teil des Lichts. Gelb und Blau lassen gemeinsam Grün übrig. Ein Bildschirm leuchtet selbst und mischt anders: aus Rot, Grün und Blau.',
          en: { titel: 'Green from two tubes', frage: 'There’s no green in your paintbox. Which two colours do you mix?', antworten: ['Yellow', 'Red', 'Blue', 'White'], richtig: ['Yellow', 'Blue'], hinweis: 'One’s the colour of the sky, the other’s the sun in every child’s drawing.', wissen: 'Paints swallow part of the light. Together, yellow and blue leave green. A screen gives off light itself and mixes differently: from red, green and blue.' },
        }),
        nachfrage: {
          frage: z('Und am Handy? Macht das sein Grün auch aus Gelb und Blau?', 'What about a phone? Does that make its green from yellow and blue too?'),
          antworten: [z('Nein, Grün leuchtet dort selbst.', 'No, green has its own light there.'), z('Ja, Farbe ist Farbe.', 'Yes, colour is colour.'), z('Nein, aus Rot und Weiß.', 'No, from red and white.')],
          danke: z('Ha. Und ich hab gedacht, hier heroben erfahr ich nichts Neues mehr.', 'Ha. And I thought there was nothing new left for me to learn up here.'),
        },
        tafel: { x: -1.5, z: 37.47, blick: 0 }, gast: [-1.25, 38.75], ich: [-1.7, 40.05], lampe: 2,
      },
    ],
  },
];

export const IDA: Charakter = {
  id: 'ida', name: 'Ida', rolle: z('kommt im Herbst', 'starts in autumn'), bereich: 'dach', ort: [-3.1, OG2, 15.4], blick: BLICK.S,
  aussehen: { haut: 0xf0c4a0, haar: 0x5a3823, frisur: 'zopf', jacke: 0x3f6f9f, hose: 0x4a3f5a, schal: 0xf0b63a },
};
/** Der gelbe Schal ist das Einzige, woran man sie nach den Beschreibungen erkennt: Er muss auch in der endgültigen Fassung der Figur da sein (halsfarbe 4) */
export const IDA_KOERPER: Partial<FigurOpt> = { koerper: 'kw', alter: 10, art: 'w', groesse: 0.94, eigen: { schnitt: 'jacke', zweit: 0, hosenart: 'jeans', hals: 'schal', halsfarbe: 4, sack: 'nein' } };
