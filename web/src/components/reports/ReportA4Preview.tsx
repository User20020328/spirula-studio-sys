import { useEffect, useState } from 'react'
import type { Report } from '@/services/types'
import { ReportDocumentRecord } from '@/components/reports/ReportDocumentRecord'
import { ReportDocumentScene } from '@/components/reports/ReportDocumentScene'
import { getBlob } from '@/services/persistence/blobStore'
import { normalizeReportKind } from '@/domain/reportTemplates'
import type { ReportSheetField, ReportSheetZone } from '@/components/reports/typeB/TypeBRecordSheet'

interface Props {
  report: Report
  screenshotDataUrl?: string
  interactive?: boolean
  onZoneClick?: (zone: ReportSheetZone, field?: ReportSheetField) => void
  highlightField?: string | null
  useScaleHost?: boolean
  scale?: number
}

export function ReportA4Preview({
  report,
  screenshotDataUrl,
  interactive,
  onZoneClick,
  highlightField,
  useScaleHost,
  scale,
}: Props) {
  const [imageUrl, setImageUrl] = useState(screenshotDataUrl)

  useEffect(() => {
    if (screenshotDataUrl) {
      setImageUrl(screenshotDataUrl)
      return
    }
    if (!report.mainImageAssetId) {
      setImageUrl(undefined)
      return
    }
    let revoked: string | undefined
    void getBlob(report.mainImageAssetId).then((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob)
        revoked = url
        setImageUrl(url)
      }
    })
    return () => {
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [report.mainImageAssetId, screenshotDataUrl])

  const kind = normalizeReportKind(report.kind)
  if (kind === 'record') {
    return (
      <ReportDocumentRecord
        report={report}
        imageUrl={imageUrl}
        interactive={interactive}
        onZoneClick={onZoneClick}
        highlightField={highlightField}
        useScaleHost={useScaleHost}
        scale={scale}
      />
    )
  }
  return (
    <div
      className={interactive ? 'report-scene-interactive' : undefined}
      onClick={() => onZoneClick?.('header')}
      role={interactive ? 'presentation' : undefined}
    >
      <ReportDocumentScene report={report} imageUrl={imageUrl} />
      {interactive ? (
        <div className="no-print report-scene-draw-link">
          <button type="button" className="ant-btn ant-btn-link" onClick={() => onZoneClick?.('surface', 'mainImage')}>
            编辑主图 / 进入现场绘图
          </button>
        </div>
      ) : null}
    </div>
  )
}
