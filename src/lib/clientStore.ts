import { BUILD } from "./dataVersion";

/**
 * Responses kept between visits, so a page draws at once and updates behind the
 * scenes. IndexedDB instead of localStorage: a few megabytes of series fit, and
 * reading them does not block the page. Any failure means "no copy".
 */
export interface StoredResponse {
  savedAt: number;
  data: unknown;
}

const DB_NAME = "personal-hub";
const STORE = "responses";
const MAX_AGE_MS = 30 * 24 * 3_600_000;

let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
        prune(db);
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

function prune(db: IDBDatabase) {
  try {
    const cursor = db.transaction(STORE, "readwrite").objectStore(STORE).openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      const { savedAt } = row.value as StoredResponse;
      if (!String(row.key).startsWith(`${BUILD}:`) || Date.now() - savedAt > MAX_AGE_MS) row.delete();
      row.continue();
    };
  } catch {
    // Old copies are only wasted space.
  }
}

export async function readStored(url: string): Promise<StoredResponse | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE).objectStore(STORE).get(`${BUILD}:${url}`);
      request.onsuccess = () => resolve((request.result as StoredResponse | undefined) ?? null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeStored(url: string, entry: StoredResponse): Promise<void> {
  const db = await open();
  try {
    db?.transaction(STORE, "readwrite").objectStore(STORE).put(entry, `${BUILD}:${url}`);
  } catch {
    // Without a stored copy the next visit loads from the server.
  }
}

export async function deleteStored(url: string): Promise<void> {
  const db = await open();
  try {
    db?.transaction(STORE, "readwrite").objectStore(STORE).delete(`${BUILD}:${url}`);
  } catch {
    // Same as above.
  }
}
