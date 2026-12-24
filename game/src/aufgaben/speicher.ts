// Quests im eigenen Browser (IndexedDB, wegen der Bilder zu groß für localStorage).
// „bibliothek“: was die Lehrperson angelegt hat. „gespielt“: was als Datei oder Tabelle geöffnet wurde.

import { bereinige, type Quest } from './quest';

export type Regal = 'bibliothek' | 'gespielt';
let db: Promise<IDBDatabase> | null = null;

function oeffne(): Promise<IDBDatabase> {
  db ??= new Promise((ja, nein) => {
    const a = indexedDB.open('schmelz-quests', 1);
    a.onupgradeneeded = () => { for (const r of ['bibliothek', 'gespielt']) a.result.createObjectStore(r, { keyPath: 'id' }); };
    a.onsuccess = () => ja(a.result);
    a.onerror = () => nein(a.error);
    a.onblocked = () => nein(new Error('blockiert'));
  });
  db.catch(() => { db = null; });
  return db;
}
async function tu<T>(regal: Regal, art: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await oeffne();
  return new Promise((ja, nein) => {
    const t = d.transaction(regal, art), r = f(t.objectStore(regal));
    t.oncomplete = () => ja(r.result);
    t.onerror = t.onabort = () => nein(t.error ?? r.error);
  });
}

export const lege = (regal: Regal, q: Quest) => tu(regal, 'readwrite', (s) => s.put(structuredClone(q)));
export const hole = async (regal: Regal, id: string): Promise<Quest | null> => { const x = await tu(regal, 'readonly', (s) => s.get(id)); return x ? bereinige(x) : null; };
export const entferne = (regal: Regal, id: string) => tu(regal, 'readwrite', (s) => s.delete(id));
export const alle = async (regal: Regal): Promise<Quest[]> => (await tu(regal, 'readonly', (s) => s.getAll())).map(bereinige).filter((q): q is Quest => !!q).sort((a, b) => b.geaendert - a.geaendert);
