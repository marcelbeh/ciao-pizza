import type { KeyValueStore } from "../../core/storage/KeyValueStore";
const STORE = "key-value";
/** Version 1 contains infrastructure only. Future schema changes need a versioned migration. */
export function createIndexedDbStore(name = "ciao-pizza"): KeyValueStore {
  let connection: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    if (!connection)
      connection = new Promise<IDBDatabase>((resolve, reject) => {
        if (!globalThis.indexedDB) {
          reject(new Error("IndexedDB ist nicht verfügbar."));
          return;
        }
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(STORE);
        };
        request.onerror = () =>
          reject(
            request.error ??
              new Error("Lokaler Speicher konnte nicht geöffnet werden."),
          );
        request.onblocked = () =>
          reject(
            new Error(
              "Speicheraktualisierung blockiert. Bitte weitere FORNO.-Tabs schließen.",
            ),
          );
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            connection = undefined;
          };
          resolve(db);
        };
      }).catch((error) => {
        connection = undefined;
        throw error;
      });
    return connection;
  }
  async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result as T);
      transaction.onabort = () =>
        reject(
          transaction.error ??
            request.error ??
            new Error("Speichervorgang abgebrochen."),
        );
      transaction.onerror = () =>
        reject(
          transaction.error ??
            request.error ??
            new Error("Speichervorgang fehlgeschlagen."),
        );
    });
  }
  return {
    async entries(): Promise<Record<string, unknown>> {
      const db = await open();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, "readonly");
        const request = transaction.objectStore(STORE).openCursor();
        const values: Record<string, unknown> = Object.create(null);
        request.onsuccess = () => {
          const cursor = request.result;
          if (cursor) {
            values[String(cursor.key)] = cursor.value;
            cursor.continue();
          }
        };
        transaction.oncomplete = () => resolve(values);
        transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error("Sicherung fehlgeschlagen."));
      });
    },
    async update<T>(
      key: string,
      change: (previous: T | undefined) => T,
    ): Promise<T> {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        let next: T;
        let failure: unknown;
        const request = store.get(key);
        request.onsuccess = () => {
          try {
            next = change(request.result);
            store.put(next, key);
          } catch (error) {
            failure = error;
            tx.abort();
          }
        };
        tx.oncomplete = () => resolve(next);
        tx.onabort = tx.onerror = () =>
          reject(failure ?? tx.error ?? new Error("Speichern fehlgeschlagen."));
      });
    },
    async replaceMany(keys: string[], change: (previous: Record<string, unknown>) => Record<string, unknown>): Promise<void> {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite'); const store = tx.objectStore(STORE);
        const previous: Record<string, unknown> = Object.create(null); let pending = keys.length; let failure: unknown;
        const apply = () => {
          try {
            const next = change(previous);
            for (const key of keys) { const value = next[key]; if (value === undefined) store.delete(key); else store.put(value, key); }
          } catch (error) { failure = error; tx.abort(); }
        };
        if (!pending) apply();
        for (const key of keys) {
          const request = store.get(key);
          request.onsuccess = () => { if (request.result !== undefined) previous[key] = request.result; if (--pending === 0) apply(); };
        }
        tx.oncomplete = () => resolve();
        tx.onabort = tx.onerror = () => reject(failure ?? tx.error ?? new Error('Wiederherstellung fehlgeschlagen. Es wurde nichts verändert.'));
      });
    },
    async compareAndRemove<T>(key: string, expected: T): Promise<void> {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite'); const store = tx.objectStore(STORE);
        let failure: unknown; const request = store.get(key);
        request.onsuccess = () => {
          if (request.result === undefined || JSON.stringify(request.result) !== JSON.stringify(expected)) {
            failure = new Error('Die gespeicherten Daten wurden inzwischen geändert oder gelöscht. Bitte neu laden.'); tx.abort();
          } else store.delete(key);
        };
        tx.oncomplete = () => resolve();
        tx.onabort = tx.onerror = () => reject(failure ?? tx.error ?? new Error('Löschen fehlgeschlagen.'));
      });
    },
    get: <T>(key: string) =>
      run<T | undefined>("readonly", (store) => store.get(key)),
    set: <T>(key: string, value: T) =>
      run<void>("readwrite", (store) => store.put(value, key)),
    remove: (key: string) =>
      run<void>("readwrite", (store) => store.delete(key)),
  };
}
