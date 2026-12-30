// Kopfleiste der Seiten für Lehrkräfte: Quests, Ergebnisse, zurück zum Spiel, Sprache.

import { NAME } from '../name';
import { l, setzeSprache, sprache, t } from '../i18n';
import { el, knopf } from './dom';

/** hier: auf welcher Seite man ist. zuQuests: ohne Neuladen zur Übersicht, wenn gerade eine Quest offen ist */
export function maleLeiste(hier: 'quests' | 'ergebnisse', zuQuests?: () => void) {
  const box = document.getElementById('leiste')!;
  const a = (text: string, href: string, klasse = '') => { const x = el('a', klasse, text); x.href = href; return x; };
  const quests = a(l({ de: 'Meine Quests', en: 'My quests' }), './werkstatt.html'), ergebnisse = a(l({ de: 'Ergebnisse', en: 'Results' }), './pruefung.html');
  (hier === 'quests' ? quests : ergebnisse).setAttribute('aria-current', 'page');
  const marke = a('', './werkstatt.html', 'leiste-marke'); marke.append(el('b', '', NAME), el('span', '', l({ de: 'Quest-Werkstatt', en: 'Quest workshop' })));
  if (zuQuests) for (const x of [quests, marke]) x.onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); zuQuests(); };
  const nav = el('nav', '', quests, ergebnisse); nav.setAttribute('aria-label', l({ de: 'Bereiche', en: 'Sections' }));
  box.replaceChildren(marke, nav, el('div', 'leiste-rechts', a(l({ de: 'Zum Spiel', en: 'To the game' }), './index.html'), knopf(t().sprache, 'still', () => setzeSprache(sprache() === 'de' ? 'en' : 'de'), 'sprache')));
}
