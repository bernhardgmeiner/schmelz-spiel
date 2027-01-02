// Lange Bauarbeiten in Häppchen: Dazwischen bekommt der Browser Luft, damit Knöpfe und Ladebalken auf dem Startbildschirm nie stehen.
// Bewusst kein setTimeout: Im Hintergrund darf das nur einmal pro Sekunde laufen, und das Laden würde dort ewig dauern.
let zuletzt = performance.now();
const AM_STUECK = 60; // ms
const weiter = () => new Promise<void>((r) => { const k = new MessageChannel(); k.port1.onmessage = () => { k.port1.close(); r(); }; k.port2.postMessage(0); });

/** Macht eine kurze Pause, wenn schon länger am Stück gearbeitet wurde */
export async function luft(): Promise<void> { if (performance.now() - zuletzt < AM_STUECK) return; await weiter(); zuletzt = performance.now(); }
/** Arbeitet einen Generator ab und macht bei seinen yields Pausen */
export async function haeppchen<T>(g: Generator<void, T>): Promise<T> { zuletzt = performance.now(); for (;;) { const s = g.next(); if (s.done) return s.value; await luft(); } }
