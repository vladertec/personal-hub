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

/** Set once the device has been cleared. Answers still on their way must not bring the figures back. */
let closed = false;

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

/** False when there is no copy, and the next visit loads from the server. */
export async function writeStored(url: string, entry: StoredResponse): Promise<boolean> {
  const db = await open();
  if (!db || closed) return false;
  try {
    db.transaction(STORE, "readwrite").objectStore(STORE).put(entry, `${BUILD}:${url}`);
    return true;
  } catch {
    return false;
  }
}

/** Leaves nothing of the hub's data on the device. */
export async function clearStored(): Promise<void> {
  closed = true;
  const db = await open();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const change = db.transaction(STORE, "readwrite");
      change.objectStore(STORE).clear();
      change.oncomplete = () => resolve();
      change.onerror = change.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteStored(url: string): Promise<void> {
  const db = await open();
  try {
    db?.transaction(STORE, "readwrite").objectStore(STORE).delete(`${BUILD}:${url}`);
  } catch {
    // Same as above.
  }
}
