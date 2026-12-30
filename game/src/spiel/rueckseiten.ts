// „Sieben Seiten“, zweite Ebene: Auf der Rückseite jeder Seite steht mit Bleistift ein Satz von 1998 an das Kind,
// das die Seite 1973 geschrieben hat. Lesen kann man ihn, wenn in dem Raum alle Aufgaben gelöst sind.
// Dazu, was Frau Brandl sagt, wenn man im Buch jemanden verdächtigt hat. Alles erfunden.

import type { Zweisprachig } from './orte';

const z = (de: string, en: string): Zweisprachig => ({ de, en });

/** Ohne Unterschrift: Wer aufpasst, weiß schon vor dem Gespräch im Atrium, von wem das ist. */
export const RUECKSEITEN: Record<string, Zweisprachig> = {
  bibliothek: z('Helga, du hast mir das Buch einmal geborgt. Zurückgegeben habe ich es nie. Das in der Kapsel hast du neu kaufen müssen.', 'Helga, you lent me that book once. I never gave it back. You had to buy a new one for the capsule.'),
  labor: z('Franz, die Erde hast du mit einem Suppenlöffel aus der Schulküche ausgegraben. Der Löffel fehlt bis heute. Ich habe nachgezählt.', 'Franz, you dug up that soil with a soup spoon from the school kitchen. The spoon’s still missing. I’ve counted.'),
  klasse: z('Brigitte, ich kenne den Fehler auf Seite 12. Ich bin neben dir gesessen und habe ihn abgeschrieben.', 'Brigitte, I know what the mistake on page 12 is. I was sitting next to you and I copied it.'),
  musik: z('Wolfgang, du hast gesagt, ändern darf man eine Seite nicht. Von der Rückseite hast du nichts gesagt. Also schreibe ich hier.', 'Wolfgang, you said nobody’s allowed to change a page. You never mentioned the back. So that’s where I’m writing.'),
  galerie: z('Renate, ich habe auf das Buch aufgepasst, wie versprochen. Fünfundzwanzig Jahre lang. Bis heute Abend.', 'Renate, I looked after the book, just as I promised. For twenty-five years. Until this evening.'),
  garten: z('Karl, du wolltest dableiben und ich wollte weg. Jetzt bist du fort und ich habe den Schlüssel zum Garten.', 'Karl, you wanted to stay and I wanted to leave. Now you’re gone and I’ve got the key to the garden.'),
  turnsaal: z('Monika, feig ist, wer 1998 nicht kommt. Das habe ich gesagt. Morgen kommt niemand, dafür sorge ich gerade.', 'Monika, anyone who doesn’t turn up in 1998 is a coward. I said that. Nobody’s turning up tomorrow. I’m seeing to that right now.'),
};

/** Wen man im Buch verdächtigt hat, und was Frau Brandl dazu sagt. */
export const VERDACHT: Record<string, Zweisprachig> = {
  novak: z('Die hat 1998 noch gar nicht hier gearbeitet. Bekommen hat sie das Siegel, versteckt hat sie nichts.', 'She wasn’t even working here in 1998. She was given a seal. She didn’t hide anything.'),
  yildiz: z('Dr. Yıldız hätte ein Protokoll darüber geschrieben. Drei Seiten, mit Datum.', 'Dr. Yıldız would’ve written a report about it. Three pages, with the date on top.'),
  winkler: z('Der Winkler? Der hat mich gefragt, was da unter seinem Tisch klebt. Wer es selbst hingeklebt hat, fragt nicht.', 'Winkler? He asked me what that thing under his desk was. You don’t ask if you put it there yourself.'),
  okafor: z('Frau Falkner hat einen Schlüssel zum Musiksaal, das stimmt. Den zweiten habe ich.', 'Frau Falkner’s got a key to the music room, that’s true. I’ve got the other one.'),
  pokorny: z('Dr. Wieland lässt keinen Ordner leer. Eher schreibt Dr. Wieland selbst etwas hinein.', 'Dr. Wieland would never leave a folder empty. Dr. Wieland would sooner write something to put in it.'),
  ferdl: z('Der Ferdl hat 1998 die Bänke aufgestellt und sich auf das Fest gefreut. Der war es nicht.', 'Ferdl put the benches out in 1998 and was looking forward to the celebration. It wasn’t him.'),
  sanja: z('Coach Sanja versteckt nichts. Coach Sanja räumt auf, was andere verstecken.', 'Coach Sanja doesn’t hide things. Coach Sanja tidies up what other people have hidden.'),
  brandl: z('Mich. Seit wann weißt du es?', 'Me. How long have you known?'),
};

/** Am Schluss oder danach, wenn alle sieben Rückseiten gelesen sind */
export const RUECK_SZENE = {
  anfang: z('Eines noch. Du hast auch die Rückseiten gelesen, alle sieben. Das hat außer mir noch niemand.', 'One more thing. You’ve read the backs as well, all seven of them. Nobody else has, apart from me.'),
  fragen: [
    [z('Warum haben Sie das nie abgeschickt?', 'Why did you never send them?'), z('Weil ich zuerst die Adressen hätte suchen müssen. Das war die Ausrede. Die Adressen habe ich seit Jahren in der Lade.', 'Because I’d have had to look up the addresses first. That was my excuse. I’ve had the addresses in my drawer for years.')],
    [z('Stimmt das mit dem Suppenlöffel?', 'Is it true about the soup spoon?'), z('Vierundzwanzig waren es, dreiundzwanzig sind es. Schau in der Küche nach.', 'There were twenty-four, now there are twenty-three. Go and look in the kitchen.')],
  ] as [Zweisprachig, Zweisprachig][],
  stift: z('Auf meiner eigenen Seite ist die Rückseite noch leer. Moment, das haben wir gleich.', 'The back of my own page is still blank. Hang on, we’ll soon fix that.'),
  text: z('„Gerti, zur See bist du nicht gefahren, und den Löffel hast du auch nicht gefunden. Sonst passt alles.“', '“Gerti, you never went to sea, and you never found that spoon either. Apart from that, everything’s fine.”'),
  post: z('So. Und morgen gehe ich mit sieben Kuverts zur Post.', 'There. And tomorrow I’m taking seven envelopes to the post office.'),
};
