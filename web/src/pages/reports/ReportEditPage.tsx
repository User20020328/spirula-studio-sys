import {
  App,
  Button,
  Drawer,
  Dropdown,
  Form,
  Modal,
  Segmented,
  Space,
  Tag,
  Tooltip,
} from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  Maximize2,
  Minus,
  Plus,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react'
import { ReportA4Preview } from '@/components/reports/ReportA4Preview'
import { mergeCaseFieldsIntoReport } from '@/domain/caseReportSync'
import { canExport } from '@/domain/projectReports'
import { REPORT_KIND_META } from '@/domain/reportTemplates'
import { EXPORT_DPI } from '@/domain/recordTypeBLayout'
import { TYPE_C_EXPORT_DPI, TYPE_C_PAGE } from '@/domain/sceneTypeCLayout'
import { services } from '@/services'
import { useReportDraftStore } from '@/store/useReportDraftStore'
import { useWorkbenchContextStore } from '@/store/useWorkbenchContextStore'
import { downloadBlob, exportTypeBNodeToPng } from '@/utils/exportTypeBPng'
import { buildExportFileName, exportReportSheetRaster } from '@/utils/exportReportSheetRaster'
import { runSceneExportChecks } from '@/utils/sceneExportChecks'
import { incompleteFieldKeys, REPORT_FIELD_LABELS } from '@/utils/reportFields'
import { putBlob, blobKeyForDrawingUpload, getBlob } from '@/services/persistence/blobStore'
import type { ModelAsset, Project, Report, ScreenshotAsset } from '@/services/types'
import {
  ReportEditPropertyPanel,
  type EditPanelTab,
} from '@/pages/reports/components/ReportEditPropertyPanel'
import type { ReportSheetField, ReportSheetZone } from '@/components/reports/typeB/TypeBRecordSheet'

const TAB_ITEMS: { value: EditPanelTab; label: string }[] = [
  { value: 'header', label: '页眉信息' },
  { value: 'surface', label: '图面与主图' },
  { value: 'footer', label: '页尾信息' },
  { value: 'source', label: '来源资料' },
]

export default function ReportEditPage() {
  const { reportId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { message } = App.useApp()
  const { dirty, setDirty, saving, setSaving, hydrate, setFieldsDraft, fieldsDraft } = useReportDraftStore()
  const ctx = useWorkbenchContextStore()
  const [report, setReport] = useState<Report | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [model, setModel] = useState<ModelAsset | null>(null)
  const [shots, setShots] = useState<ScreenshotAsset[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [panelCollapsed, setPanelCollapsed] = useState(false)
  const [mobilePanel, setMobilePanel] = useState(false)
  const [tab, setTab] = useState<EditPanelTab>('header')
  const [highlightField, setHighlightField] = useState<string | null>(null)
  const [scale, setScale] = useState(0.72)
  const [thumbUrl, setThumbUrl] = useState<string>()
  const previewHostRef = useRef<HTMLDivElement>(null)
  const [form] = Form.useForm()
  const watched = Form.useWatch([], form)

  useEffect(() => {
    void services.reports.get(reportId).then(async (r) => {
      if (!r) return
      setReport(r)
      hydrate(r.id, r.fields)
      const draft = useReportDraftStore.getState().fieldsDraft
      form.setFieldsValue(draft ?? r.fields)
      setProject(await services.projects.get(r.projectId))
      if (r.sourceModelId) setModel(await services.models.get(r.sourceModelId))
      void services.models.screenshots(r.projectId).then(setShots)
    })
  }, [reportId, form, hydrate])

  useEffect(() => {
    if (!report?.mainImageAssetId) {
      setThumbUrl(undefined)
      return
    }
    let url: string | undefined
    void getBlob(report.mainImageAssetId).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob)
        setThumbUrl(url)
      }
    })
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [report?.mainImageAssetId, report?.drawingRevision])

  useEffect(() => {
    const pendingShot = ctx.pendingScreenshotId || searchParams.get('applyScreenshot')
    if (!pendingShot || !report) return
    Modal.confirm({
      title: '替换报告主图？',
      content: '将使用新截图作为唯一主图。若已有绘图文档，对象仍保留，底图需在绘图中手动调整。',
      onOk: async () => {
        const updated = await services.reports.setMainImage(report.id, { screenshotId: pendingShot })
        setReport(updated)
        ctx.setContext({ pendingScreenshotId: undefined })
        setDirty(true)
        message.success('主图已更新')
      },
      onCancel: () => ctx.setContext({ pendingScreenshotId: undefined }),
    })
  }, [ctx.pendingScreenshotId, report, searchParams, ctx, message, setDirty])

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirty) return
      e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const liveFields = useMemo(() => {
    const fromWatch = (watched as Record<string, string> | undefined) ?? {}
    return { ...(fieldsDraft ?? {}), ...fromWatch }
  }, [watched, fieldsDraft])

  const liveReport = useMemo(() => {
    if (!report) return null
    return { ...report, fields: liveFields }
  }, [report, liveFields])

  const missing = report ? incompleteFieldKeys(liveFields, report.kind) : []

  const save = async () => {
    if (!report) return
    setSaving('saving')
    try {
      const fields = form.getFieldsValue(true)
      const updated = await services.reports.update(report.id, { fields })
      setReport(updated)
      hydrate(updated.id, updated.fields)
      setDirty(false)
      setSaving('success')
      message.success('已保存')
    } catch {
      setSaving('error')
      message.error('保存失败，草稿已保留')
    }
  }

  const replaceShot = (shotId: string) => {
    Modal.confirm({
      title: '替换主图？',
      content: '原截图上的标注不会自动迁移。已有绘图文档仍可继续编辑。',
      onOk: async () => {
        if (!report) return
        const updated = await services.reports.setMainImage(report.id, { screenshotId: shotId })
        setReport(updated)
        setDirty(true)
      },
    })
  }

  const importLocal = async (file: File) => {
    if (!report) return
    const key = blobKeyForDrawingUpload(report.id, `${Date.now()}-${file.name}`)
    await putBlob(key, file, file.type || 'image/png')
    const updated = await services.reports.setMainImage(report.id, { imageAssetId: key })
    setReport(updated)
    setDirty(true)
    message.success('已导入本地图片作为主图')
  }

  const generate = async () => {
    if (!report) return
    // 生成前先落盘当前字段，避免纸面与接口数据不一致
    await save()
    const latest = await services.reports.get(report.id)
    if (!latest?.mainImageAssetId) {
      message.warning('正式生成前须设置唯一主图')
      return
    }
    await services.reports.startGenerate(latest.id)
    message.success('已开始生成')
  }

  const openDrawing = () => {
    if (!report) return
    setFieldsDraft(form.getFieldsValue(true))
    const from = searchParams.get('from')
    const q = from ? `?from=${encodeURIComponent(from)}` : ''
    navigate(`/reports/${report.id}/drawing${q}`)
  }

  const onZoneClick = (zone: ReportSheetZone, field?: ReportSheetField) => {
    const map: Record<ReportSheetZone, EditPanelTab> = {
      header: 'header',
      surface: 'surface',
      footer: 'footer',
    }
    setTab(map[zone])
    setPanelCollapsed(false)
    if (window.innerWidth < 960) setMobilePanel(true)
    if (field && field !== 'mainImage') {
      setHighlightField(field)
      window.setTimeout(() => setHighlightField(null), 1600)
    }
    if (field === 'mainImage') {
      setTab('surface')
    }
  }

  const fitWidth = () => setScale(0.85)
  const fitPage = () => setScale(0.62)

  if (!report || !liveReport) return null

  const statusLabel =
    saving === 'saving' ? '保存中' : saving === 'error' ? '保存失败' : dirty ? '未保存' : '已同步'

  const panel = (
    <ReportEditPropertyPanel
      tab={tab}
      form={form}
      report={report}
      projectName={project?.name}
      shots={shots}
      highlightField={highlightField}
      thumbUrl={thumbUrl}
      onReplaceShot={replaceShot}
      onImportLocal={(f) => void importLocal(f)}
      onOpenDrawing={openDrawing}
      onValuesChange={() => {
        setDirty(true)
        setFieldsDraft(form.getFieldsValue(true))
      }}
    />
  )

  return (
    <div className="report-edit-workspace no-print-parent" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <header
        className="no-print"
        style={{
          flex: '0 0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-nav)',
          flexWrap: 'wrap',
        }}
      >
        <Space wrap size={8}>
          <Button
            type="text"
            icon={<ChevronLeft size={16} />}
            onClick={() => {
              const from = searchParams.get('from')
              if (from && from.startsWith('/') && !from.startsWith('//')) navigate(from)
              else if (report.projectId) navigate(`/projects/${report.projectId}?tab=reports`)
              else navigate('/reports')
            }}
          >
            {searchParams.get('from')?.includes('/quick-survey') ? '返回事故快勘' : '返回'}
          </Button>
          <strong style={{ color: 'var(--text-primary)' }}>{report.name}</strong>
          <Tag>{REPORT_KIND_META[report.kind]?.title ?? report.kind}</Tag>
          <Tag color={dirty || saving === 'error' ? 'warning' : 'success'}>{statusLabel}</Tag>
        </Space>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <Segmented
            value="edit"
            options={[
              { label: '报告编辑', value: 'edit' },
              { label: report.kind === 'scene' ? '实景绘图' : '现场绘图', value: 'drawing' },
            ]}
            onChange={(v) => {
              if (v === 'drawing') openDrawing()
            }}
          />
        </div>
        <Space wrap>
          <Tooltip title="仅填充空的事故地点等可映射字段；不覆盖已填写内容，不写入勘查员/到达时间">
            <Button
              disabled={!project}
              onClick={() => {
                if (!project) return
                const current = (form.getFieldsValue(true) ?? {}) as Record<string, string>
                const next = mergeCaseFieldsIntoReport(current, project)
                form.setFieldsValue(next)
                setFieldsDraft(next)
                setDirty(true)
                message.success('已按案件信息更新可映射空字段')
              }}
            >
              从案件信息更新
            </Button>
          </Tooltip>
          <Button onClick={() => setDrawerOpen(true)}>待完善 {missing.length ? `(${missing.length})` : ''}</Button>
          <Button onClick={() => void save()} loading={saving === 'saving'}>
            保存
          </Button>
          <Button onClick={() => navigate(`/reports/${report.id}`)}>预览</Button>
          <Button type="primary" onClick={() => void generate()} disabled={report.status === 'generating'}>
            {report.status === 'generated' ? '重新生成' : '生成报告'}
          </Button>
          <Dropdown
            menu={{
              items: [
                {
                  key: 'print',
                  label: '打印 / 保存为 PDF',
                  disabled: report.kind !== 'record' && !canExport(liveReport),
                  onClick: () => window.print(),
                },
                report.kind === 'record'
                  ? {
                      key: 'png',
                      label: `导出 PNG（${EXPORT_DPI} DPI）`,
                      onClick: () => {
                        const node = previewHostRef.current?.querySelector('.report-type-b-page') as HTMLElement | null
                        if (!node) {
                          message.error('未找到纸面节点')
                          return
                        }
                        void exportTypeBNodeToPng(node, { dpi: EXPORT_DPI })
                          .then((blob) => downloadBlob(blob, `${report.code || report.id}-type-b-${EXPORT_DPI}dpi.png`))
                          .then(() => message.success('已导出 PNG'))
                          .catch((err) => message.error(String(err)))
                      },
                    }
                  : null,
                report.kind === 'scene'
                  ? {
                      key: 'scene-png',
                      label: `导出 PNG（${TYPE_C_EXPORT_DPI} DPI）`,
                      disabled: !canExport(liveReport),
                      onClick: () => {
                        const checks = runSceneExportChecks(liveReport)
                        if (checks.errors.length) {
                          message.error(checks.errors.map((e) => e.message).join('；'))
                          return
                        }
                        if (checks.warnings.length) {
                          message.warning(checks.warnings.map((w) => w.message).join('；'))
                        }
                        const node = previewHostRef.current?.querySelector('.report-type-c-page') as HTMLElement | null
                        if (!node) {
                          message.error('未找到 C/D 型纸面节点')
                          return
                        }
                        void exportReportSheetRaster(node, {
                          format: 'png',
                          dpi: TYPE_C_EXPORT_DPI,
                          page: TYPE_C_PAGE,
                        })
                          .then((blob) =>
                            downloadBlob(
                              blob,
                              buildExportFileName({
                                projectCode: project?.code || report.code,
                                reportKind: 'scene',
                                sceneDiagramKind: liveReport.fields.sceneDiagramKind || 'real_scene',
                                format: 'png',
                                draft: report.status !== 'generated',
                              }),
                            ),
                          )
                          .then(() => message.success('已导出 PNG'))
                          .catch((err) => message.error(String(err)))
                      },
                    }
                  : null,
                report.kind === 'scene'
                  ? {
                      key: 'scene-jpeg',
                      label: `导出 JPEG（${TYPE_C_EXPORT_DPI} DPI）`,
                      disabled: !canExport(liveReport),
                      onClick: () => {
                        const checks = runSceneExportChecks(liveReport)
                        if (checks.errors.length) {
                          message.error(checks.errors.map((e) => e.message).join('；'))
                          return
                        }
                        if (checks.warnings.length) {
                          message.warning(checks.warnings.map((w) => w.message).join('；'))
                        }
                        const node = previewHostRef.current?.querySelector('.report-type-c-page') as HTMLElement | null
                        if (!node) {
                          message.error('未找到 C/D 型纸面节点')
                          return
                        }
                        void exportReportSheetRaster(node, {
                          format: 'jpeg',
                          dpi: TYPE_C_EXPORT_DPI,
                          page: TYPE_C_PAGE,
                        })
                          .then((blob) =>
                            downloadBlob(
                              blob,
                              buildExportFileName({
                                projectCode: project?.code || report.code,
                                reportKind: 'scene',
                                sceneDiagramKind: liveReport.fields.sceneDiagramKind || 'real_scene',
                                format: 'jpeg',
                                draft: report.status !== 'generated',
                              }),
                            ),
                          )
                          .then(() => message.success('已导出 JPEG'))
                          .catch((err) => message.error(String(err)))
                      },
                    }
                  : null,
              ].filter(Boolean) as { key: string; label: string; onClick?: () => void; disabled?: boolean }[],
            }}
          >
            <Button>导出</Button>
          </Dropdown>
        </Space>
      </header>

      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <aside
          className="report-edit-aside no-print"
          style={{
            width: panelCollapsed ? 0 : 320,
            flex: '0 0 auto',
            borderRight: panelCollapsed ? 'none' : '1px solid var(--border-subtle)',
            background: 'var(--bg-panel)',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
            transition: 'width 160ms ease',
          }}
        >
          {!panelCollapsed ? (
            <>
              <div style={{ padding: 8, borderBottom: '1px solid var(--border-subtle)' }}>
                <Segmented
                  block
                  size="small"
                  value={tab}
                  options={TAB_ITEMS}
                  onChange={(v) => setTab(v as EditPanelTab)}
                />
              </div>
              <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: 12 }}>{panel}</div>
            </>
          ) : null}
        </aside>

        <main style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div
            className="no-print"
            style={{
              flex: '0 0 auto',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--bg-elevated)',
            }}
          >
            <Tooltip title={panelCollapsed ? '展开属性' : '折叠属性'}>
              <Button
                size="small"
                className="report-edit-desktop-only"
                icon={panelCollapsed ? <PanelLeft size={14} /> : <PanelLeftClose size={14} />}
                onClick={() => setPanelCollapsed((v) => !v)}
              />
            </Tooltip>
            <Button size="small" className="report-edit-mobile-only" onClick={() => setMobilePanel(true)}>
              属性
            </Button>
            <Button size="small" onClick={fitPage}>
              适应页面
            </Button>
            <Button size="small" onClick={fitWidth}>
              适应宽度
            </Button>
            <Button size="small" icon={<Minus size={14} />} onClick={() => setScale((s) => Math.max(0.35, s - 0.08))} />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 48 }}>{Math.round(scale * 100)}%</span>
            <Button size="small" icon={<Plus size={14} />} onClick={() => setScale((s) => Math.min(1.4, s + 0.08))} />
            <Button size="small" icon={<Maximize2 size={14} />} onClick={() => setScale(1)} />
            {model ? (
              <Button
                size="small"
                type="link"
                onClick={() =>
                  navigate(
                    `/models/${model.id}/workbench?mode=view&reportId=${report.id}&returnTo=${encodeURIComponent(`/reports/${report.id}/edit`)}`,
                  )
                }
              >
                查看三维现场
              </Button>
            ) : null}
          </div>
          <div
            ref={previewHostRef}
            style={{
              flex: 1,
              minHeight: 0,
              overflow: 'auto',
              padding: 16,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
            }}
          >
            <ReportA4Preview
              report={liveReport}
              interactive
              onZoneClick={onZoneClick}
              highlightField={highlightField}
              useScaleHost={false}
              scale={scale}
            />
          </div>
        </main>
      </div>

      <Drawer title="报告属性" open={mobilePanel} onClose={() => setMobilePanel(false)} width={340}>
        <Segmented block size="small" value={tab} options={TAB_ITEMS} onChange={(v) => setTab(v as EditPanelTab)} style={{ marginBottom: 12 }} />
        {panel}
      </Drawer>

      <Drawer title="待完善字段" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        {missing.length ? (
          missing.map((k) => (
            <Tag
              key={k}
              style={{ marginBottom: 8, cursor: 'pointer' }}
              onClick={() => {
                if (['place', 'arrive', 'weather', 'road', 'north'].includes(k)) setTab('header')
                else if (['plan_unit', 'scale', 'baseline', 'scaleVerified'].includes(k)) setTab('surface')
                else setTab('footer')
                setHighlightField(k)
                setDrawerOpen(false)
              }}
            >
              {REPORT_FIELD_LABELS[k] ?? k}
            </Tag>
          ))
        ) : (
          <Tag color="success">字段完整</Tag>
        )}
      </Drawer>

      <style>{`
        .report-edit-aside { display: flex; }
        @media (max-width: 959px) {
          .report-edit-desktop-only { display: none !important; }
          .report-edit-aside { display: none !important; }
        }
        @media (min-width: 960px) {
          .report-edit-mobile-only { display: none !important; }
        }
        .report-scene-draw-link { margin-top: 8px; text-align: center; }
        @media print {
          .report-edit-workspace > header,
          .report-edit-workspace > div > aside,
          .report-edit-workspace .no-print { display: none !important; }
          .report-edit-workspace { height: auto !important; }
          .report-edit-workspace main { overflow: visible !important; }
        }
      `}</style>
    </div>
  )
}
