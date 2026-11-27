import { incompleteFieldKeys } from '@/utils/reportFields'
import type { Report } from '@/services/types'
import type { SceneDrawingDocument } from '@/domain/sceneDrawing/types'

export type ExportIssueLevel = 'error' | 'warning' | 'info'

export interface ExportIssue {
  level: ExportIssueLevel
  code: string
  message: string
}

/** 导出前检查：错误阻止；警告需确认；信息不拦截 */
export function runSceneExportChecks(
  report: Report,
  sceneDoc?: SceneDrawingDocument | null,
): { errors: ExportIssue[]; warnings: ExportIssue[]; infos: ExportIssue[] } {
  const errors: ExportIssue[] = []
  const warnings: ExportIssue[] = []
  const infos: ExportIssue[] = []

  if (!report.mainImageAssetId) {
    errors.push({ level: 'error', code: 'no_main_image', message: '缺少主图，无法导出纸面' })
  }

  const missing = incompleteFieldKeys(report.fields, 'scene')
  for (const key of missing) {
    warnings.push({
      level: 'warning',
      code: `missing_${key}`,
      message: `字段未填写：${key}`,
    })
  }

  if (!report.fields.sceneDiagramKind?.trim()) {
    warnings.push({
      level: 'warning',
      code: 'no_scene_kind',
      message: '未显式选择实景图类别（C/D），将按普通实景记录图输出',
    })
  }

  if (report.fields.sceneDiagramKind === 'overhead' && !report.fields.captureHeight?.trim()) {
    warnings.push({
      level: 'warning',
      code: 'no_capture_height',
      message: '俯瞰图拍摄高度未填写（不会自动推断）',
    })
  }

  if (sceneDoc) {
    const hasPhysicalDim = sceneDoc.objects.some(
      (o) =>
        (o.type === 'dimension' || o.type === 'continuousDimension') &&
        o.valueSource === 'calibrated',
    )
    if (hasPhysicalDim && sceneDoc.calibration.status !== 'calibrated') {
      warnings.push({
        level: 'warning',
        code: 'stale_calibration',
        message: '存在标为已校准的尺寸，但文档校准状态无效，请复核',
      })
    }
    if (sceneDoc.calibration.status === 'needs_recalibration') {
      warnings.push({
        level: 'warning',
        code: 'needs_recalibration',
        message: '底图已变换，需重新校准后再采信物理尺寸',
      })
    }
    const schematic = sceneDoc.objects.some(
      (o) =>
        (o.type === 'dimension' || o.type === 'continuousDimension') &&
        o.valueSource === 'schematic',
    )
    if (schematic) {
      infos.push({
        level: 'info',
        code: 'schematic_dims',
        message: '含示意（未校准）尺寸标注，不会伪称为实地测量值',
      })
    }
  }

  infos.push({
    level: 'info',
    code: 'no_stitch',
    message: '图像拼接/自动车道识别未启用，不影响普通标注导出',
  })

  return { errors, warnings, infos }
}
