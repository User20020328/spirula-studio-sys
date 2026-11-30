import { can } from '@/domain/permissions'
import { ForbiddenError } from '@/services/errors'
import { getMockActor, requireActor } from '@/services/mock/mockAccess'
import { getMockDb, newId, persistMockDb } from '@/services/mock/mockDb'
import type { AlarmRecord, Project } from '@/services/types'

const confirmLocks = new Set<string>()

function touch() {
  persistMockDb()
}

function ensureAlarms() {
  const db = getMockDb()
  if (!db.alarms) db.alarms = []
  return db.alarms
}

function grantProjectToActor(projectId: string) {
  const actor = getMockActor()
  if (!actor || actor.role === 'admin') return
  const db = getMockDb()
  const row = db.users.find((u) => u.id === actor.id)
  if (!row) return
  if (!row.projectIds.includes(projectId)) {
    row.projectIds = [...row.projectIds, projectId]
    actor.projectIds = [...row.projectIds]
    touch()
  }
}

export const mockAlarmService = {
  async listPending(): Promise<AlarmRecord[]> {
    requireActor()
    return ensureAlarms()
      .filter((a) => a.receiveStatus === 'pending' && !a.linkedProjectId)
      .slice()
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  },

  async listAll(): Promise<AlarmRecord[]> {
    requireActor()
    return ensureAlarms().slice().sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  },

  async get(id: string): Promise<AlarmRecord | null> {
    requireActor()
    return ensureAlarms().find((a) => a.id === id) ?? null
  },

  async getByExternal(externalId: string, sourceSystem: string): Promise<AlarmRecord | null> {
    requireActor()
    return (
      ensureAlarms().find((a) => a.externalId === externalId && a.sourceSystem === sourceSystem) ?? null
    )
  },

  /**
   * 人工/演示登记。不宣称接入交警内部系统。
   * 同 externalId+sourceSystem 已存在则返回原记录。
   */
  async registerManual(input: {
    externalId?: string
    sourceSystem?: string
    accidentTime?: string
    place?: string
    description?: string
    isDemo?: boolean
  }): Promise<AlarmRecord> {
    const actor = requireActor()
    if (!can('projects', actor)) throw new ForbiddenError('无权登记警情')
    const alarms = ensureAlarms()
    const sourceSystem = input.sourceSystem?.trim() || 'manual'
    if (input.externalId?.trim()) {
      const existing = alarms.find(
        (a) => a.externalId === input.externalId!.trim() && a.sourceSystem === sourceSystem,
      )
      if (existing) return existing
    }
    const now = new Date().toISOString()
    const row: AlarmRecord = {
      id: newId('alarm'),
      externalId: input.externalId?.trim() || undefined,
      sourceSystem,
      receivedAt: now,
      accidentTime: input.accidentTime,
      place: input.place,
      description: input.description,
      receiveStatus: 'pending',
      isDemo: input.isDemo ?? (sourceSystem === 'manual' || sourceSystem === 'demo'),
      createdAt: now,
      updatedAt: now,
    }
    alarms.unshift(row)
    touch()
    return row
  },

  /**
   * 确认并创建案件。幂等：已关联则返回原案，不重复建案。
   * Mock 仅做可持久化的唯一关联检查，非真实交警对接。
   */
  async confirmAndCreateCase(
    alarmId: string,
    input?: { name?: string; code?: string; assigneeName?: string },
  ): Promise<{ project: Project; alarm: AlarmRecord; created: boolean }> {
    const actor = requireActor()
    if (!can('projects', actor)) throw new ForbiddenError('无权确认建案')

    if (confirmLocks.has(alarmId)) {
      throw new Error('正在确认建案，请勿重复提交')
    }
    confirmLocks.add(alarmId)
    try {
      const alarms = ensureAlarms()
      const alarm = alarms.find((a) => a.id === alarmId)
      if (!alarm) throw new Error('警情不存在')

      if (alarm.linkedProjectId) {
        const existing = getMockDb().projects.find((p) => p.id === alarm.linkedProjectId)
        if (existing) {
          grantProjectToActor(existing.id)
          return { project: existing, alarm, created: false }
        }
      }

      if (!alarm.place?.trim() && !input?.name?.trim()) {
        throw new Error('请先补充事故地点或案件名称后再确认')
      }

      const now = new Date().toISOString()
      const place = alarm.place?.trim() || '未填写地点'
      const name =
        input?.name?.trim() ||
        `交通事故 · ${place}`.slice(0, 40)
      const code =
        input?.code?.trim() ||
        `QS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`

      const project: Project = {
        id: newId('proj'),
        name,
        code,
        location: place,
        description: alarm.description?.trim() || '',
        status: 'active',
        accidentOccurredAt: alarm.accidentTime,
        assigneeName: input?.assigneeName?.trim() || actor.displayName,
        alarmRecordId: alarm.id,
        workflowPath: null,
        handlingStatus: 'in_progress',
        alarmRegisteredAt: alarm.receivedAt,
        accidentConfirmedAt: now,
        alarmPayload: {
          time: alarm.accidentTime,
          place: alarm.place,
          description: alarm.description,
        },
        handlingLog: [
          {
            at: now,
            by: actor.displayName || actor.username,
            action: 'confirm_create_case',
            detail: `由警情 ${alarm.id} 确认创建`,
          },
        ],
        createdAt: now,
        updatedAt: now,
      }

      getMockDb().projects.unshift(project)
      alarm.linkedProjectId = project.id
      alarm.receiveStatus = 'confirmed'
      alarm.updatedAt = now
      grantProjectToActor(project.id)
      touch()
      return { project, alarm, created: true }
    } finally {
      confirmLocks.delete(alarmId)
    }
  },
}
