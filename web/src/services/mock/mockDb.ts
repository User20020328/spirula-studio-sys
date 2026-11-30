import { buildAuthSeed } from '@/mocks/authSeed'
import { buildSeedData, SEED_VERSION, type SeedBundle } from '@/mocks/seedData'
import type { AuthSessionRow, StoredUserRow } from '@/services/types/auth'
import { migrateReportsV2 } from '@/services/mock/migrateV2'
import type {
  AlarmRecord,
  CaseSignatureRecord,
  DatasetImageRecord,
  DatasetJob,
  ProjectActivity,
  ReportDuplicateArchive,
  ReportJob,
  VehicleRecognitionBatch,
  VehicleRecord,
} from '@/services/types'
import type { ImageAsset } from '@/services/types'
import type { DrawingDocument } from '@/domain/drawing/types'
import type { SceneDrawingDocument } from '@/domain/sceneDrawing/types'

const STORAGE_KEY = 'spirula-mock-db-v2'

export interface MockDatabase extends SeedBundle {
  seedVersion: number
  users: StoredUserRow[]
  authSessions: AuthSessionRow[]
  datasetJobs: DatasetJob[]
  reportJobs: ReportJob[]
  imageAssets: ImageAsset[]
  activities: ProjectActivity[]
  reportDuplicates: ReportDuplicateArchive[]
  datasetImages: DatasetImageRecord[]
  vehicleBatches?: VehicleRecognitionBatch[]
  vehicleRecords?: VehicleRecord[]
  drawingDocuments?: DrawingDocument[]
  sceneDrawingDocuments?: SceneDrawingDocument[]
  alarms?: AlarmRecord[]
  signatures?: CaseSignatureRecord[]
}

let memoryDb: MockDatabase | null = null
let migrated = false

function loadFromStorage(): MockDatabase | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('spirula-mock-db-v1')
    if (!raw) return null
    const parsed = JSON.parse(raw) as MockDatabase
    return parsed
  } catch {
    return null
  }
}

function saveToStorage(db: MockDatabase) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

function bootstrapDb(raw: MockDatabase | null): MockDatabase {
  if (!raw || raw.seedVersion !== SEED_VERSION) {
    const seed = buildSeedData()
    const auth = buildAuthSeed()
    const db: MockDatabase = {
      ...seed,
      seedVersion: SEED_VERSION,
      users: auth.users,
      authSessions: auth.sessions,
      datasetJobs: seed.datasetJobs ?? [],
      reportJobs: seed.reportJobs ?? [],
      imageAssets: seed.imageAssets ?? [],
      activities: seed.activities ?? [],
      reportDuplicates: seed.reportDuplicates ?? [],
      datasetImages: seed.datasetImages ?? [],
      vehicleBatches: [],
      vehicleRecords: [],
      drawingDocuments: [],
      alarms: [],
      signatures: [],
    }
    migrateReportsV2(db)
    return db
  }
  migrateReportsV2(raw)
  raw.seedVersion = SEED_VERSION
  if (!raw.users || !raw.authSessions) {
    const auth = buildAuthSeed()
    raw.users = auth.users
    raw.authSessions = auth.sessions
  }
  if (!raw.imageAssets) raw.imageAssets = []
  if (!raw.activities) raw.activities = []
  if (!raw.reportDuplicates) raw.reportDuplicates = []
  if (!raw.datasetImages) raw.datasetImages = []
  if (!raw.drawingDocuments) raw.drawingDocuments = []
  if (!raw.alarms) raw.alarms = []
  if (!raw.signatures) raw.signatures = []
  return raw
}

export function getMockDb(): MockDatabase {
  if (memoryDb && migrated) return memoryDb
  memoryDb = bootstrapDb(loadFromStorage())
  migrated = true
  saveToStorage(memoryDb)
  return memoryDb
}

export function persistMockDb() {
  if (memoryDb) saveToStorage(memoryDb)
}

export function resetMockDb() {
  memoryDb = null
  migrated = false
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem('spirula-mock-db-v1')
  }
  getMockDb()
}

export function newId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}