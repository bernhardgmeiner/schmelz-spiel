// Anzeigename eines Aufgabenpakets, für das Spiel und für die Seite „Codes prüfen“.

import { t } from './i18n';

/** Titel eigener Quests: Das Paket heißt q-<Kennung>, gezeigt wird der Titel der Lehrperson. */
const questTitel = new Map<string, string>();
export const merkeTitel = (p: string, titel: string) => questTitel.set(p, titel);
export const paketName = (p: string) => questTitel.get(p) ?? (p === 'abenteuer' ? t().abenteuer : p === 'demo' ? t().demo : p === 'probe' ? 'Probe' : p);
