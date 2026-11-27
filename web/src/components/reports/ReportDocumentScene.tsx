import '@/styles/report-type-c.css'
import type { Report } from '@/services/types'
import { TypeCSceneSheet } from '@/components/reports/typeC/TypeCSceneSheet'
import { TypeCScaleHost } from '@/components/reports/typeC/TypeCScaleHost'
import type { ReportSheetField, ReportSheetZone } from '@/components/reports/typeB/TypeBRecordSheet'

/**
 * scene 报告唯一版式入口：C/D 型横向 A4 实景记录图。
 * 不再使用纵向通用表格。
 */
export function ReportDocumentScene({
  report,
  imageUrl,
  interactive,
  onZoneClick,
  highlightField,
  useScaleHost = true,
  scale,
}: {
  report: Report
  imageUrl?: string
  interactive?: boolean
  onZoneClick?: (zone: ReportSheetZone, field?: ReportSheetField) => void
  highlightField?: string | null
  useScaleHost?: boolean
  scale?: number
}) {
  const sheet = (
    <TypeCSceneSheet
      report={report}
      imageUrl={imageUrl}
      interactive={interactive}
      onZoneClick={onZoneClick}
      highlightField={highlightField}
    />
  )

  if (useScaleHost && scale == null) {
    return <TypeCScaleHost>{sheet}</TypeCScaleHost>
  }

  if (scale != null) {
    return (
      <div className="report-type-c-scale-host">
        <div
          className="report-type-c-scale-inner"
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
          }}
        >
          {sheet}
        </div>
      </div>
    )
  }

  return sheet
}
