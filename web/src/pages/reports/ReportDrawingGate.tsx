import { Spin } from 'antd'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { normalizeReportKind } from '@/domain/reportTemplates'
import DrawingPage from '@/pages/reports/drawing/DrawingPage'
import SceneDrawingPage from '@/pages/reports/sceneDrawing/SceneDrawingPage'
import { services } from '@/services'

/**
 * /reports/:reportId/drawing 网关：
 * record → 符号现场记录图；scene → 实景 C/D 型标注（禁止进入 GBT 符号面板）。
 */
export default function ReportDrawingGate() {
  const { reportId = '' } = useParams()
  const [kind, setKind] = useState<'record' | 'scene' | null>(null)

  useEffect(() => {
    void services.reports.get(reportId).then((r) => {
      if (!r) {
        setKind('record')
        return
      }
      setKind(normalizeReportKind(r.kind))
    })
  }, [reportId])

  if (!kind) {
    return <Spin style={{ display: 'block', margin: '80px auto' }} />
  }
  return kind === 'scene' ? <SceneDrawingPage /> : <DrawingPage />
}
