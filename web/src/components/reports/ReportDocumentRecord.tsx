import type { Report } from '@/services/types'
import {
  TypeBRecordSheet,
  type ReportSheetField,
  type ReportSheetZone,
} from '@/components/reports/typeB/TypeBRecordSheet'
import { TypeBScaleHost } from '@/components/reports/typeB/TypeBScaleHost'
import '@/styles/report-type-b.css'

interface Props {
  report: Report
  imageUrl?: string
  interactive?: boolean
  onZoneClick?: (zone: ReportSheetZone, field?: ReportSheetField) => void
  highlightField?: string | null
  /** 为 false 时不做屏幕缩放宿主（由外层控制缩放） */
  useScaleHost?: boolean
  scale?: number
}

export function ReportDocumentRecord({
  report,
  imageUrl,
  interactive,
  onZoneClick,
  highlightField,
  useScaleHost = true,
  scale = 1,
}: Props) {
  const sheet = (
    <TypeBRecordSheet
      report={report}
      imageUrl={imageUrl}
      interactive={interactive}
      onZoneClick={onZoneClick}
      highlightField={highlightField}
    />
  )

  if (!useScaleHost) {
    return (
      <div
        style={{
          width: `calc(297mm * ${scale})`,
          height: `calc(210mm * ${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>{sheet}</div>
      </div>
    )
  }

  return <TypeBScaleHost>{sheet}</TypeBScaleHost>
}
