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
  de: `Wandle das Arbeitsblatt, das am Ende steht oder angehängt ist, in Aufgaben für ein Lernspiel um. Ein Programm liest deine Antwort. Halte dich deshalb genau an die Schreibweise im Muster.

Inhalt:
- Verwende nur, was im Arbeitsblatt steht. Erfinde keine Fakten dazu. Falsche Antworten darfst du selbst formulieren, sie müssen eindeutig falsch sein.
- Steht auf dem Arbeitsblatt ein Lösungsschlüssel, dann übernimm ihn. Sonst löse die Aufgaben selbst.
- Bist du bei einer Lösung unsicher, schreib unter die Aufgabe eine Zeile „Prüfen:“ mit dem Grund.
- Offene Fragen (warum, beschreibe, erkläre) kann das Spiel nicht prüfen. Mach daraus Auswahl- oder Lückenaufgaben.
- Schreib höchstens 40 Aufgaben. Jede ist kurz und allein verständlich, ohne Verweis auf Seiten, Bilder oder andere Aufgaben.
- Lass die Sprache der Aufgaben so, wie sie ist. Die Kennwörter vor dem Doppelpunkt bleiben immer deutsch.

Form:
- Antworte nur mit einem einzigen Codeblock, ohne Einleitung und ohne Schlusssatz.
- Keine Fettschrift, keine Nummern vor den Aufgaben, keine Tabellen, kein Lösungsteil am Ende.
- Jede Aufgabe beginnt mit einem dieser Kennwörter: Auswahl, Wahr oder falsch, Lückentext, Zuordnen, Reihenfolge, Zahl.
- Zwischen zwei Aufgaben steht eine leere Zeile, innerhalb einer Aufgabe keine.
- Bei „Auswahl“ steht hinter jeder richtigen Antwort ein Stern. Die richtige Antwort steht nicht immer an derselben Stelle.
- In jeder Aufgabe steht am Ende eine Zeile „Tipp:“. Sie hilft und verrät die Lösung nicht.

Muster (nur für die Schreibweise, den Inhalt nicht übernehmen):

# Titel des Arbeitsblatts

Auswahl: Welcher Planet ist der Sonne am nächsten?
- Venus
- Merkur *
- Mars
Tipp: Er ist auch der kleinste Planet.

Wahr oder falsch: Der Mond ist ein Planet. (falsch)
Tipp: Er kreist um die Erde.

Lückentext: She {goes} to school and her favourite {colour/color} is blue.
Tipp: Achte auf he, she, it.

Zuordnen: Was gehört zusammen?
Hund = dog
Katze = cat
Pferd = horse
Tipp: Fang mit dem Tier an, das du kennst.

Reihenfolge: Ordne vom kleinsten zum größten Tier.
1. Maus
2. Hund
3. Pferd
Tipp: Denk daran, was in eine Hand passt.

Zahl: Wie viele Minuten sind 1,5 Stunden?
Lösung: 90
Tipp: Eine Stunde hat 60 Minuten.

Hier ist das Arbeitsblatt:
`,
  en: `Turn the worksheet at the end of this message or in the attachment into tasks for a learning game. A program reads your answer, so follow the notation in the sample exactly.

Content:
- Only use what is in the worksheet. Do not add facts. You may write wrong answers yourself, but they must be clearly wrong.
- If the worksheet has an answer key, use it. Otherwise solve the tasks yourself.
- If you are not sure about a solution, add a line “Check:” with the reason below the task.
- The game cannot check open questions (why, describe, explain). Turn them into multiple choice or gap tasks.
- Write at most 40 tasks. Each one is short and makes sense on its own, without references to pages, pictures or other tasks.
- Keep the language of the tasks as it is. The keywords before the colon always stay in English.

Form:
- Answer with one single code block only, without an introduction or closing sentence.
- No bold type, no numbers in front of the tasks, no tables, no answer section at the end.
- Every task starts with one of these keywords: Multiple choice, True or false, Gap text, Match, Order, Number.
- Leave one empty line between two tasks and none inside a task.
- In “Multiple choice”, put an asterisk after every correct answer. Do not always put the correct answer in the same position.
- End every task with a line “Hint:”. It helps and does not give away the solution.

Sample (for the notation only, do not copy its content):

# Title of the worksheet

Multiple choice: Which planet is closest to the sun?
- Venus
- Mercury *
- Mars
Hint: It is also the smallest planet.

True or false: The moon is a planet. (false)
Hint: It travels around the Earth.

Gap text: She {goes} to school and her favourite {colour/color} is blue.
Hint: Think about he, she, it.

Match: What belongs together?
Hund = dog
Katze = cat
Pferd = horse
Hint: Start with the animal you know.

Order: Put the animals in order from smallest to largest.
1. mouse
2. dog
3. horse
Hint: Think about what fits into your hand.

Number: How many minutes are 1.5 hours?
Solution: 90
Hint: One hour has 60 minutes.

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
