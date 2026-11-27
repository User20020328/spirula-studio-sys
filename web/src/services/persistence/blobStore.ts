import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

interface SpirulaBlobDB extends DBSchema {
  blobs: {
    key: string
    value: {
      key: string
      blob: Blob
      mimeType: string
      createdAt: string
    }
  }
}

let dbPromise: Promise<IDBPDatabase<SpirulaBlobDB>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<SpirulaBlobDB>('spirula-studio-web', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs', { keyPath: 'key' })
        }
      },
    })
  }
  return dbPromise
}

export async function putBlob(key: string, blob: Blob, mimeType: string) {
  const db = await getDb()
  await db.put('blobs', { key, blob, mimeType, createdAt: new Date().toISOString() })
}

export async function getBlob(key: string) {
  const db = await getDb()
  const row = await db.get('blobs', key)
  return row?.blob ?? null
}

export async function deleteBlob(key: string) {
  const db = await getDb()
  await db.delete('blobs', key)
}

export async function clearAllBlobs() {
  const db = await getDb()
  await db.clear('blobs')
}

export function blobKeyForScreenshot(id: string) {
  return `screenshot:${id}`
}

export function blobKeyForDrawingRaster(drawingId: string, revision: number) {
  return `drawing-raster:${drawingId}:r${revision}`
}

export function blobKeyForDrawingUpload(drawingId: string, name: string) {
  return `drawing-upload:${drawingId}:${name}`
}