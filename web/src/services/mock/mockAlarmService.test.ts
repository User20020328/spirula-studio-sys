import { beforeEach, describe, expect, it } from 'vitest'
import { resetMockDb } from '@/services/mock/mockDb'
import { mockAlarmService } from '@/services/mock/mockAlarmService'
import { attachTestAdminActor } from '@/services/mock/testActor'

describe('mockAlarmService', () => {
  beforeEach(() => {
    resetMockDb()
    attachTestAdminActor()
  })

  it('dedupes manual register by externalId+sourceSystem', async () => {
    const a = await mockAlarmService.registerManual({
      externalId: 'EXT-1',
      sourceSystem: 'demo',
      place: 'A路',
      isDemo: true,
    })
    const b = await mockAlarmService.registerManual({
      externalId: 'EXT-1',
      sourceSystem: 'demo',
      place: 'B路',
      isDemo: true,
    })
    expect(a.id).toBe(b.id)
    expect(b.place).toBe('A路')
  })

  it('confirmAndCreateCase is idempotent', async () => {
    const alarm = await mockAlarmService.registerManual({
      externalId: 'EXT-2',
      sourceSystem: 'demo',
      place: '演示路口',
      isDemo: true,
    })
    const first = await mockAlarmService.confirmAndCreateCase(alarm.id)
    expect(first.created).toBe(true)
    expect(first.project.accidentConfirmedAt).toBeTruthy()
    expect(first.alarm.linkedProjectId).toBe(first.project.id)

    const second = await mockAlarmService.confirmAndCreateCase(alarm.id)
    expect(second.created).toBe(false)
    expect(second.project.id).toBe(first.project.id)
  })

  it('does not create case on listPending alone', async () => {
    await mockAlarmService.registerManual({
      place: '只登记',
      sourceSystem: 'manual',
      isDemo: true,
    })
    const pending = await mockAlarmService.listPending()
    expect(pending.length).toBeGreaterThan(0)
    expect(pending.every((a) => !a.linkedProjectId)).toBe(true)
  })
})
