// Mitgeliefertes Beispiel in der einfachen Schreibweise und der Prompt für ein KI-Werkzeug.
// Der Inhalt des Beispiels ist für das Spiel geschrieben und enthält keine Schulbuchtexte.

import { l } from '../i18n';

export const BEISPIEL = () => l({
  de: `# Wetter und Klima
Fach: Geographie

1. Womit misst man den Luftdruck?
a) Thermometer
b) Barometer *
c) Hygrometer
Tipp: In dem Wort steckt die Einheit Bar.
Wissen: Steigt der Luftdruck, wird das Wetter meistens schöner.

2. Wetter und Klima bedeuten dasselbe. (falsch)
Wissen: Wetter ist das, was heute passiert. Klima ist der Durchschnitt über 30 Jahre.

3. Warme Luft {steigt} auf und kühlt dabei {ab}.

Zuordnen: Was gehört zusammen?
Cumulus = Haufenwolke
Stratus = Schichtwolke
Cirrus = Federwolke

Reihenfolge: Wie entsteht Regen?
1. Wasser verdunstet.
2. Die feuchte Luft steigt auf.
3. Es bilden sich Wolken.
4. Es regnet.

Am Morgen hat es 4 Grad, zu Mittag 11 Grad. Um wie viel Grad ist es wärmer geworden?
Lösung: 7

Was zählt zu den Treibhausgasen?
[x] Kohlendioxid
[x] Methan
[ ] Sauerstoff

Gespräch: Am Wandertag
Lena: Der Wind frischt auf und im Westen wird es dunkel. Was machen wir?
* Wir gehen zur Hütte zurück.
- Wir stellen uns unter den einzelnen Baum.
Lena: Gute Idee. Bei Gewitter ist ein einzelner Baum gefährlich.`,
  en: `# Weather and climate
Subject: Geography

1. What do you use to measure air pressure?
a) a thermometer
b) a barometer *
c) a hygrometer
Hint: The word contains the unit bar.
Info: When air pressure rises, the weather usually gets better.

2. Weather and climate mean the same thing. (false)
Info: Weather is what happens today. Climate is the average over 30 years.

3. Warm air {rises} and cools {down} on its way.

Match: What belongs together?
cumulus = heap cloud
stratus = layer cloud
cirrus = feather cloud

Order: How does rain form?
1. Water evaporates.
2. The moist air rises.
3. Clouds form.
4. It rains.

It is 4 degrees in the morning and 11 degrees at noon. By how many degrees has it become warmer?
Solution: 7

Which of these are greenhouse gases?
[x] carbon dioxide
[x] methane
[ ] oxygen

Conversation: On the school hike
Lena: The wind is picking up and it is getting dark in the west. What shall we do?
* We go back to the hut.
- We stand under that single tree.
Lena: Good idea. A single tree is dangerous in a thunderstorm.`,
});

export const KI_PROMPT = () => l({
  de: `Wandle das Arbeitsblatt, das ich dir danach gebe, in Aufgaben für ein Lernspiel um. Halte dich genau an die Schreibweise unten.

Regeln:
- Verwende nur, was im Arbeitsblatt steht. Erfinde keine Fakten dazu. Falsche Antworten darfst du selbst formulieren, sie müssen eindeutig falsch sein.
- Schreib höchstens 40 Aufgaben, jede kurz und ohne Verweis auf Seiten, Bilder oder andere Aufgaben.
- Offene Fragen, die man nicht eindeutig prüfen kann, machst du zu Auswahl- oder Lückenaufgaben.
- Bist du bei einer Lösung unsicher, schreib unter die Aufgabe eine Zeile: Prüfen: und den Grund.
- Lass die Sprache der Aufgaben so, wie sie ist. Schreib zu jeder Aufgabe eine Zeile „Tipp:“, die hilft und die Lösung nicht verrät.
- Antworte nur mit den Aufgaben, als reiner Text in einem Codeblock. Zwischen zwei Aufgaben steht eine leere Zeile.

Schreibweise:

# Titel des Arbeitsblatts

Auswahl: Frage?
- falsche Antwort
- richtige Antwort *
- falsche Antwort
Tipp: …

Wahr oder falsch: Eine Aussage. (wahr)

Lückentext: Ein Satz mit einer {Lösung} in geschweiften Klammern. Zwei gültige Lösungen: {colour/color}

Zuordnen: Was gehört zusammen?
Begriff = Gegenstück
Begriff = Gegenstück
Begriff = Gegenstück

Reihenfolge: Frage oder Anweisung
1. kommt zuerst
2. kommt danach
3. kommt zuletzt

Zahl: Frage, deren Antwort eine Zahl ist, mit der Einheit in der Frage?
Lösung: 12,5

Hier ist das Arbeitsblatt:
`,
  en: `Turn the worksheet I give you below into tasks for a learning game. Follow the notation below exactly.

Rules:
- Only use what is in the worksheet. Do not add facts. You may write wrong answers yourself, but they must be clearly wrong.
- Write at most 40 tasks. Keep each one short, without references to pages, pictures or other tasks.
- Turn open questions that cannot be checked clearly into multiple choice or gap tasks.
- If you are not sure about a solution, add a line below the task: Check: and the reason.
- Keep the language of the tasks as it is. Add a line “Hint:” to every task that helps without giving away the solution.
- Answer with the tasks only, as plain text in a code block. Leave an empty line between two tasks.

Notation:

# Title of the worksheet

Multiple choice: Question?
- wrong answer
- correct answer *
- wrong answer
Hint: …

True or false: A statement. (true)

Gap text: A sentence with a {solution} in curly brackets. Two valid solutions: {colour/color}

Match: What belongs together?
term = counterpart
term = counterpart
term = counterpart

Order: Question or instruction
1. comes first
2. comes next
3. comes last

Number: A question whose answer is a number, with the unit in the question?
Solution: 12.5

Here is the worksheet:
`,
});

/** Schreibweise auf einen Blick: Name und Muster. */
export const MUSTER = (): [string, string][] => l({
  de: [
    ['Auswahl', 'Was ist die Hauptstadt von Italien?\n- Mailand\n- Rom *\n- Turin'],
    ['Stimmt oder stimmt nicht', 'Der Mond ist ein Planet. (falsch)'],
    ['Lückentext', 'She {goes} to school every day.'],
    ['Zuordnen', 'Zuordnen: Tiere\nHund = dog\nKatze = cat'],
    ['Reihenfolge', 'Reihenfolge: Vom kleinsten zum größten\n1. Maus\n2. Hund\n3. Pferd'],
    ['Zahl', 'Wie viele Minuten hat ein Tag?\nLösung: 1440'],
    ['Wort eintippen', 'Wie heißt der längste Fluss Österreichs?\nLösung: Donau'],
    ['Gespräch', 'Gespräch: Im Café\nKellnerin: Was darf es sein?\n* Einen Tee, bitte.\n- Gib Tee.'],
    ['Dazu, wenn du willst', 'Tipp: Hilft nach einem Fehler.\nWissen: Steht nach dem Lösen da.\nFach: Englisch'],
  ] as [string, string][],
  en: [
    ['Multiple choice', 'What is the capital of Italy?\n- Milan\n- Rome *\n- Turin'],
    ['True or false', 'The moon is a planet. (false)'],
    ['Gap text', 'She {goes} to school every day.'],
    ['Matching', 'Match: Animals\nHund = dog\nKatze = cat'],
    ['Put in order', 'Order: From smallest to largest\n1. mouse\n2. dog\n3. horse'],
    ['Number', 'How many minutes are there in a day?\nSolution: 1440'],
    ['Type a word', 'What is the longest river in Austria?\nSolution: Danube'],
    ['Conversation', 'Conversation: At the café\nWaiter: What would you like?\n* A cup of tea, please.\n- Give me tea.'],
    ['Optional lines', 'Hint: Helps after a mistake.\nInfo: Shown after solving.\nSubject: English'],
  ] as [string, string][],
});
