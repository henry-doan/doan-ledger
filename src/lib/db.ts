/**
 * A small wrapper around IndexedDB, the browser's built-in database. All
 * data stays on this computer, in this browser; use Settings → Backup to
 * move it or keep a copy.
 */

const NAME = 'doan-ledger'
const VERSION = 1
/** The database's name before the app was renamed Doan Ledger; its data is moved over once. */
const OLD_NAME = 'invoice-maker'
export const STORES = ['profile', 'customers', 'items', 'invoices'] as const
export type StoreName = (typeof STORES)[number]

let opening: Promise<IDBDatabase> | null = null

const open = () => {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const store of STORES) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Couldn’t open the database'))
  })
  return opening
}

const run = async <T>(store: StoreName, mode: IDBTransactionMode, work: (objectStore: IDBObjectStore) => IDBRequest<T> | void) => {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, mode)
    const request = work(transaction.objectStore(store))
    transaction.oncomplete = () => resolve(request ? request.result : (undefined as T))
    transaction.onerror = () => reject(transaction.error ?? new Error('Couldn’t save'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Save was interrupted'))
  })
}

export const getAll = <T>(store: StoreName) => run<T[]>(store, 'readonly', (objectStore) => objectStore.getAll() as IDBRequest<T[]>)

export const put = <T extends { id: string }>(store: StoreName, value: T) => run<IDBValidKey>(store, 'readwrite', (objectStore) => objectStore.put(value))

export const remove = (store: StoreName, id: string) => run<undefined>(store, 'readwrite', (objectStore) => objectStore.delete(id))

/**
 * If this browser has data saved under the app's old name, copy it into
 * Doan Ledger's database and remove the old one. Returns true if anything
 * was moved. Only runs when Doan Ledger's own database is still empty.
 */
export const moveDataFromOldName = async () => {
  const known = (await indexedDB.databases?.().catch(() => [])) ?? []
  if (!known.some((database) => database.name === OLD_NAME)) return false
  const old = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(OLD_NAME)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Couldn’t open the old data'))
  })
  let moved = false
  for (const store of STORES) {
    if (!old.objectStoreNames.contains(store)) continue
    const values = await new Promise<{ id: string }[]>((resolve, reject) => {
      const request = old.transaction(store, 'readonly').objectStore(store).getAll()
      request.onsuccess = () => resolve(request.result as { id: string }[])
      request.onerror = () => reject(request.error ?? new Error('Couldn’t read the old data'))
    })
    if (values.length) {
      await replaceAll(store, values)
      moved = true
    }
  }
  old.close()
  indexedDB.deleteDatabase(OLD_NAME)
  return moved
}

/** Replace everything in one store (used when restoring a backup). */
export const replaceAll = <T extends { id: string }>(store: StoreName, values: T[]) =>
  run<undefined>(store, 'readwrite', (objectStore) => {
    objectStore.clear()
    values.forEach((value) => objectStore.put(value))
  })
