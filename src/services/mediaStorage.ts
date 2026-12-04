/**
 * IndexedDB Binary Media Vault (`qa-portfolio-media-db`)
 * Stores optimized WebP/JPEG Blobs natively (zero +33% base64 bloat, no 5MB localStorage limit),
 * and serves cached Object URLs for instant 60fps rendering across both Portfolio and Admin tabs.
 */

const DB_NAME = 'qa-portfolio-media-db'
const DB_VERSION = 1
const STORE_NAME = 'blobs'
export const IDB_PREFIX = 'idb://'

const objectUrlCache = new Map<string, string>()

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không khả dụng trên trình duyệt này.'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Không thể mở IndexedDB.'))
  })
}

export function isIdbUrl(url: string | undefined | null): boolean {
  return Boolean(url && url.startsWith(IDB_PREFIX))
}

export function extractMediaKey(url: string): string {
  return url.slice(IDB_PREFIX.length)
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<string> {
  const db = await openMediaDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(blob, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Lỗi ghi ảnh vào IndexedDB.'))
  })
  db.close()

  const idbUrl = `${IDB_PREFIX}${key}`
  // Refresh cached object URL
  const prev = objectUrlCache.get(key)
  if (prev) URL.revokeObjectURL(prev)
  objectUrlCache.set(key, URL.createObjectURL(blob))
  return idbUrl
}

export async function getMediaBlob(idbUrl: string): Promise<Blob | null> {
  if (!isIdbUrl(idbUrl)) return null
  const key = extractMediaKey(idbUrl)
  const db = await openMediaDb()
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const req = tx.objectStore(STORE_NAME).get(key)
    req.onsuccess = () => resolve((req.result as Blob) ?? null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return blob
}

export async function resolveMediaUrl(url: string): Promise<string> {
  if (!isIdbUrl(url)) return url
  const key = extractMediaKey(url)
  const cached = objectUrlCache.get(key)
  if (cached) return cached

  const blob = await getMediaBlob(url)
  if (!blob) return ''
  const objUrl = URL.createObjectURL(blob)
  objectUrlCache.set(key, objUrl)
  return objUrl
}

export async function deleteMediaUrl(url: string | undefined): Promise<void> {
  if (!isIdbUrl(url)) return
  const key = extractMediaKey(url!)
  const cached = objectUrlCache.get(key)
  if (cached) {
    URL.revokeObjectURL(cached)
    objectUrlCache.delete(key)
  }
  const db = await openMediaDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function clearAllMediaBlobs(): Promise<void> {
  for (const objUrl of objectUrlCache.values()) {
    URL.revokeObjectURL(objUrl)
  }
  objectUrlCache.clear()
  const db = await openMediaDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function getMediaVaultStats(): Promise<{
  count: number
  totalBytes: number
}> {
  try {
    const db = await openMediaDb()
    const stats = await new Promise<{ count: number; totalBytes: number }>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const store = tx.objectStore(STORE_NAME)
        const req = store.openCursor()
        let count = 0
        let totalBytes = 0
        req.onsuccess = () => {
          const cursor = req.result
          if (cursor) {
            count++
            const val = cursor.value as Blob
            totalBytes += val?.size ?? 0
            cursor.continue()
          } else {
            resolve({ count, totalBytes })
          }
        }
        req.onerror = () => reject(req.error)
      }
    )
    db.close()
    return stats
  } catch {
    return { count: 0, totalBytes: 0 }
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Không thể chuyển đổi dữ liệu ảnh.'))
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}
