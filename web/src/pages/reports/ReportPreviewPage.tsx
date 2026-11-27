import { App, Button, Space } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ReportA4Preview } from '@/components/reports/ReportA4Preview'
import { ReportSourcePanel } from '@/components/reports/ReportSourcePanel'
import { canExport } from '@/domain/projectReports'
import { EXPORT_DPI } from '@/domain/recordTypeBLayout'
import { TYPE_C_EXPORT_DPI, TYPE_C_PAGE } from '@/domain/sceneTypeCLayout'
import { services } from '@/services'
import { downloadBlob, exportTypeBNodeToPng } from '@/utils/exportTypeBPng'
import { buildExportFileName, exportReportSheetRaster } from '@/utils/exportReportSheetRaster'
import type { ModelAsset, Project, Report, ScreenshotAsset } from '@/services/types'

export default function ReportPreviewPage() {
  const { reportId = '' } = useParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const previewHostRef = useRef<HTMLDivElement>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [model, setModel] = useState<ModelAsset | null>(null)
  const [screenshot, setScreenshot] = useState<ScreenshotAsset | null>(null)

  useEffect(() => {
    void services.reports.get(reportId).then(async (r) => {
      if (!r) return
      setReport(r)
      setProject(await services.projects.get(r.projectId))
      if (r.sourceModelId) setModel(await services.models.get(r.sourceModelId))
      if (r.sourceScreenshotId) setScreenshot(await services.models.getScreenshot(r.sourceScreenshotId))
    })
  }, [reportId])

  if (!report) return null

  return (
    <div>
      <Space className="no-print" style={{ marginBottom: 16 }}>
        <Button onClick={() => navigate('/reports')}>返回列表</Button>
        <Button onClick={() => navigate(`/projects/${report.projectId}?tab=reports`)}>返回案件</Button>
        <Button type="primary" onClick={() => navigate(`/reports/${report.id}/edit`)}>编辑</Button>
        <Button onClick={() => window.print()} disabled={report.kind !== 'record' && !canExport(report)}>
          打印 / 保存为 PDF
        </Button>
        {report.kind === 'record' ? (
          <Button
            onClick={() => {
              const node = previewHostRef.current?.querySelector('.report-type-b-page') as HTMLElement | null
              if (!node) {
                message.error('未找到 B 型纸面节点')
                return
              }
              void exportTypeBNodeToPng(node, { dpi: EXPORT_DPI })
                .then((blob) => downloadBlob(blob, `${report.code || report.id}-type-b-${EXPORT_DPI}dpi.png`))
                .then(() => message.success(`已导出 PNG（${EXPORT_DPI} DPI）`))
                .catch((err) => message.error(String(err)))
            }}
          >
            导出 PNG
          </Button>
        ) : null}
        {report.kind === 'scene' ? (
          <>
            <Button
              disabled={!canExport(report)}
              onClick={() => {
                const node = previewHostRef.current?.querySelector('.report-type-c-page') as HTMLElement | null
                if (!node) {
                  message.error('未找到 C/D 型纸面节点')
                  return
                }
                void exportReportSheetRaster(node, { format: 'png', dpi: TYPE_C_EXPORT_DPI, page: TYPE_C_PAGE })
                  .then((blob) =>
                    downloadBlob(
                      blob,
                      buildExportFileName({
                        projectCode: project?.code || report.code,
                        reportKind: 'scene',
                        sceneDiagramKind: report.fields.sceneDiagramKind,
                        format: 'png',
                        draft: report.status !== 'generated',
                      }),
                    ),
                  )
                  .then(() => message.success('已导出 PNG'))
                  .catch((err) => message.error(String(err)))
              }}
            >
              导出 PNG
            </Button>
            <Button
              disabled={!canExport(report)}
              onClick={() => {
                const node = previewHostRef.current?.querySelector('.report-type-c-page') as HTMLElement | null
                if (!node) {
                  message.error('未找到 C/D 型纸面节点')
                  return
                }
                void exportReportSheetRaster(node, { format: 'jpeg', dpi: TYPE_C_EXPORT_DPI, page: TYPE_C_PAGE })
                  .then((blob) =>
                    downloadBlob(
                      blob,
                      buildExportFileName({
                        projectCode: project?.code || report.code,
                        reportKind: 'scene',
                        sceneDiagramKind: report.fields.sceneDiagramKind,
                        format: 'jpeg',
                        draft: report.status !== 'generated',
                      }),
                    ),
                  )
                  .then(() => message.success('已导出 JPEG'))
                  .catch((err) => message.error(String(err)))
              }}
            >
              导出 JPEG
            </Button>
          </>
        ) : null}
      </Space>
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 16 }}>
        <ReportSourcePanel report={report} project={project} model={model} screenshot={screenshot} />
        <div ref={previewHostRef}>
          <ReportA4Preview report={report} />
        </div>
      </div>
    </div>
  )
}