import type { Project, ReportFieldsMap } from '@/services/types'

/**
 * 从案件信息生成可安全写入报告的字段补丁。
 * - location → place
 * - 不映射到达时间 / 勘查员 / 绘图员 / 当事人
 * - 不把事故发生时间写入绘图日期
 */
export function fieldsFromCase(project: Project): Partial<ReportFieldsMap> {
  const patch: Partial<ReportFieldsMap> = {}
  if (project.location?.trim()) patch.place = project.location.trim()
  return patch
}

/**
 * 显式「从案件信息更新」：仅填充空字段，或覆盖指定键（由调用方列出）。
 * 默认只填充当前为空的映射字段，避免静默覆盖人工修改。
 */
export function mergeCaseFieldsIntoReport(
  current: ReportFieldsMap,
  project: Project,
  opts?: { overwriteKeys?: (keyof ReportFieldsMap)[] },
): ReportFieldsMap {
  const fromCase = fieldsFromCase(project)
  const next = { ...current }
  const overwrite = new Set(opts?.overwriteKeys ?? [])
  for (const [key, value] of Object.entries(fromCase)) {
    if (!value) continue
    const k = key as keyof ReportFieldsMap
    const cur = current[k]
    if (overwrite.has(k) || !cur?.trim()) {
      next[k] = value
    }
  }
  return next
}
