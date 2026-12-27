// innerWidth, style & Co. mitten im Bild zwingen den Browser, die Seite sofort neu zu berechnen, auf Handys mehrere Millisekunden je Bild.
// Darum: Größe nur beim Ändern lesen, und nur schreiben, was sich wirklich geändert hat.
export const schirm = { b: innerWidth, h: innerHeight };
addEventListener('resize', () => { schirm.b = innerWidth; schirm.h = innerHeight; });

const alt = new WeakMap<Element, Record<string, string>>();
export function stil(e: HTMLElement, name: string, wert: string) {
  let a = alt.get(e); if (!a) alt.set(e, (a = {}));
  if (a[name] === wert) return; a[name] = wert; e.style.setProperty(name, wert);
}
/** Verschiebung in ganzen halben Bildpunkten: Kleineres Zittern sieht niemand, kostet aber jedes Mal */
export const halb = (x: number) => Math.round(x * 2) / 2;
export function klasse(e: Element, name: string, an: boolean) { if (e.classList.contains(name) !== an) e.classList.toggle(name, an); }
