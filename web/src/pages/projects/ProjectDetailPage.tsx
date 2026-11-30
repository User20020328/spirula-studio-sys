import { Alert, App, Button, Card, Col, Drawer, Row, Space, Table, Tabs, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { CASE_COPY, caseStatusLabel, displayOrUnfilled } from '@/domain/caseCopy'
import { buildCaseProgress, CASE_STEP_STATE_LABEL } from '@/domain/caseProgress'
import { countGeneratedReports, meetsMinimumReportRequirement, mergeSlots } from '@/domain/projectReports'
import { REPORT_KIND_META, REPORT_KIND_ORDER } from '@/domain/reportTemplates'
import { ProjectReportSlotCard } from '@/pages/projects/components/ProjectReportSlotCard'
import { services } from '@/services'
import { isForbiddenError } from '@/services/errors'
import { useAppStore } from '@/store/useAppStore'
import type {
  Dataset,
  ModelAsset,
  Project,
  ProjectActivity,
  Report,
  ScreenshotAsset,
  SourceAsset,
  TrainingTask,
} from '@/services/types'

export default function ProjectDetailPage() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const tab = search.get('tab') ?? 'overview'
  const { message } = App.useApp()
  const setCurrentProjectId = useAppStore((s) => s.setCurrentProjectId)

  const [project, setProject] = useState<Project | null>(null)
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [training, setTraining] = useState<TrainingTask[]>([])
  const [models, setModels] = useState<ModelAsset[]>([])
  const [screenshots, setScreenshots] = useState<ScreenshotAsset[]>([])
  const [assets, setAssets] = useState<SourceAsset[]>([])
  const [activities, setActivities] = useState<ProjectActivity[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [slots, setSlots] = useState(mergeSlots(projectId, []))
  const [reportPickerOpen, setReportPickerOpen] = useState(false)

  const load = () => {
    if (!projectId) return
    void Promise.all([
      services.projects.get(projectId),
      services.datasets.list(projectId),
      services.training.list(projectId),
      services.models.list(projectId),
      services.models.screenshots(projectId),
      services.uploads.listAssets(projectId),
      services.reports.getProjectSlots(projectId),
      services.projects.getActivities(projectId),
      services.reports.list(projectId),
    ])
      .then(([p, d, t, m, sh, a, sl, act, reps]) => {
        if (!p) {
          message.error('案件不存在或无权访问')
          navigate('/projects')
          return
        }
        setProject(p)
        setDatasets(d)
        setTraining(t)
        setModels(m)
        setScreenshots(sh)
        setAssets(a)
        setSlots(sl)
        setActivities(act)
        setReports(reps)
      })
      .catch((err) => {
        if (isForbiddenError(err)) navigate('/403')
      })
  }

  useEffect(() => {
    setCurrentProjectId(projectId)
    load()
  }, [projectId, setCurrentProjectId])

  const primaryModel = useMemo(() => {
    if (!models.length) return null
    const pinned = project?.primaryModelId ? models.find((m) => m.id === project.primaryModelId) : null
    return pinned ?? models[0]
  }, [models, project?.primaryModelId])

  const progress = useMemo(
    () => buildCaseProgress({ assets, datasets, training, models, reports }),
    [assets, datasets, training, models, reports],
  )

  const runningTasks = useMemo(
    () => [
      ...training
        .filter((t) => t.status === 'running' || t.status === 'queued')
        .map((t) => ({ kind: '现场重建', name: t.name, id: t.id, href: `/training/${t.id}`, status: t.status })),
      ...datasets
        .filter((d) => d.status === 'processing')
        .map((d) => ({ kind: '资料处理', name: d.name, id: d.id, href: `/datasets/${d.id}`, status: d.status })),
      ...reports
        .filter((r) => r.status === 'generating')
        .map((r) => ({ kind: '报告生成', name: r.name, id: r.id, href: `/reports/${r.id}/edit`, status: r.status })),
    ],
    [training, datasets, reports],
  )

  const generatedCount = countGeneratedReports(slots.map((s) => s.report).filter(Boolean) as Report[])
  const hasMinReport = meetsMinimumReportRequirement(slots)

  const nextHint = useMemo(() => {
    if (!assets.length && !datasets.length) {
      return { label: CASE_COPY.uploadAssets, href: `/datasets/new?projectId=${projectId}` }
    }
    if (!models.length) {
      return { label: CASE_COPY.startRebuild, href: `/training/new?projectId=${projectId}` }
    }
    if (!hasMinReport) {
      return { label: CASE_COPY.editReport, action: () => setReportPickerOpen(true) }
    }
    const withDrawing = reports.find((r) => r.drawingDocumentId || r.mainImageAssetId)
    if (withDrawing) {
      return { label: CASE_COPY.drawScene, href: `/reports/${withDrawing.id}/drawing` }
    }
    return {
      label: CASE_COPY.viewScene3d,
      href: primaryModel ? `/models/${primaryModel.id}/workbench` : `/training/new?projectId=${projectId}`,
    }
  }, [assets.length, datasets.length, models.length, hasMinReport, projectId, reports, primaryModel])

  if (!project) return null

  const reportForDrawing =
    reports.find((r) => r.drawingDocumentId || r.mainImageAssetId) ??
    reports.find((r) => r.status !== 'failed') ??
    null

  return (
    <div>
      <PageHeader
        title={project.name}
        description={displayOrUnfilled(project.description)}
        breadcrumb={[{ title: CASE_COPY.navCases, href: '/projects' }, { title: project.name }]}
        onBack={() => navigate('/projects')}
        backTitle={CASE_COPY.backToCase}
        extra={
          <Space wrap>
            <Tag color={project.status === 'archived' ? 'default' : 'processing'}>{caseStatusLabel(project.status)}</Tag>
            <Button onClick={() => navigate(`/quick-survey?projectId=${projectId}`)}>
              {CASE_COPY.continueQuickSurvey}
            </Button>
            {'action' in nextHint && nextHint.action ? (
              <Button type="primary" onClick={nextHint.action}>
                {nextHint.label}
              </Button>
            ) : (
              <Button type="primary" onClick={() => navigate(nextHint.href!)}>
                {nextHint.label}
              </Button>
            )}
          </Space>
        }
      />

      <Card className="panel-card" style={{ marginBottom: 12 }}>
        <Row gutter={[16, 8]}>
          <Col xs={24} md={16}>
            <Typography.Paragraph style={{ marginBottom: 4 }}>
              {CASE_COPY.caseCode} {project.code}
              <Typography.Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                （{CASE_COPY.caseCodeHint}）
              </Typography.Text>
            </Typography.Paragraph>
            <div>
              {CASE_COPY.accidentTime}：
              {project.accidentOccurredAt
                ? dayjs(project.accidentOccurredAt).format('YYYY-MM-DD HH:mm')
                : CASE_COPY.notFilled}
            </div>
            <div>
              {CASE_COPY.accidentPlace}：{displayOrUnfilled(project.location)}
            </div>
            <div>
              {CASE_COPY.assignee}：{displayOrUnfilled(project.assigneeName)} · {CASE_COPY.handlingUnit}：
              {displayOrUnfilled(project.handlingUnit)}
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 6 }}>
              最近更新 {dayjs(project.updatedAt).format('YYYY-MM-DD HH:mm')}
            </div>
          </Col>
          <Col xs={24} md={8}>
            <div style={{ marginBottom: 8 }}>现场图与报告 {generatedCount}/{REPORT_KIND_ORDER.length}</div>
            <Space wrap>
              <Button size="small" onClick={() => navigate(`/datasets/new?projectId=${projectId}`)}>
                {CASE_COPY.uploadAssets}
              </Button>
              <Button size="small" onClick={() => navigate(`/training/new?projectId=${projectId}`)}>
                {CASE_COPY.startRebuild}
              </Button>
              {primaryModel ? (
                <Button size="small" onClick={() => navigate(`/models/${primaryModel.id}/workbench`)}>
                  {CASE_COPY.viewScene3d}
                </Button>
              ) : null}
              <Button size="small" type="primary" onClick={() => setReportPickerOpen(true)}>
                {CASE_COPY.editReport}
              </Button>
            </Space>
          </Col>
        </Row>
        {!hasMinReport ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 12 }}
            message="每个事故至少需要一种现场图报告（现场记录图或现场实景记录图）"
            action={
              <Button size="small" type="primary" onClick={() => setReportPickerOpen(true)}>
                去编制
              </Button>
            }
          />
        ) : null}
      </Card>

      <Tabs
        activeKey={tab}
        onChange={(k) => setSearch({ tab: k })}
        items={[
          {
            key: 'overview',
            label: '案件概况',
            children: (
              <>
                <Card className="panel-card" title="现场处理进度" style={{ marginBottom: 12 }}>
                  <Space direction="vertical" style={{ width: '100%' }}>
                    {progress.map((s) => (
                      <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                        <span>{s.label}</span>
                        <Typography.Text type="secondary">
                          {CASE_STEP_STATE_LABEL[s.state]}
                          {s.detail ? ` · ${s.detail}` : ''}
                        </Typography.Text>
                      </div>
                    ))}
                  </Space>
                </Card>
                <Card className="panel-card" title="已有成果" style={{ marginBottom: 12 }}>
                  <Row gutter={12}>
                    <Col span={6}>原始资料 {assets.length}</Col>
                    <Col span={6}>重建数据集 {datasets.length}</Col>
                    <Col span={6}>三维现场 {models.length}</Col>
                    <Col span={6}>截图 {screenshots.length}</Col>
                  </Row>
                </Card>
                <Card className="panel-card" title="本案处理任务" style={{ marginBottom: 12 }}>
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="id"
                    dataSource={runningTasks}
                    locale={{ emptyText: '当前没有运行中的处理任务' }}
                    columns={[
                      { title: '类型', dataIndex: 'kind' },
                      { title: '名称', dataIndex: 'name' },
                      {
                        title: '状态',
                        render: (_, r) => (
                          <StatusBadge
                            code={String(r.status)}
                            tone={
                              r.status === 'failed'
                                ? 'failed'
                                : r.status === 'running' || r.status === 'processing' || r.status === 'generating'
                                  ? 'running'
                                  : 'queued'
                            }
                          />
                        ),
                      },
                      {
                        title: '操作',
                        render: (_, r) => (
                          <Button type="link" onClick={() => navigate(r.href)}>
                            查看
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
                <Card className="panel-card" title="建议下一步" style={{ marginBottom: 12 }}>
                  {'action' in nextHint && nextHint.action ? (
                    <Button type="primary" onClick={nextHint.action}>
                      {nextHint.label}
                    </Button>
                  ) : (
                    <Button type="primary" onClick={() => navigate(nextHint.href!)}>
                      {nextHint.label}
                    </Button>
                  )}
                </Card>
                <Card className="panel-card" title="最近动态">
                  {activities.length ? (
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {activities.map((a) => (
                        <li key={a.id}>
                          {dayjs(a.createdAt).format('MM-DD HH:mm')} {a.message}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Typography.Text type="secondary">暂无动态</Typography.Text>
                  )}
                </Card>
              </>
            ),
          },
          {
            key: 'assets',
            label: '现场资料',
            children: (
              <>
                <Space style={{ marginBottom: 12 }}>
                  <Button type="primary" onClick={() => navigate(`/datasets/new?projectId=${projectId}`)}>
                    {CASE_COPY.uploadAssets}
                  </Button>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    原始资料与重建数据集分开管理；上传不等于证据固化或法律效力认证。
                  </Typography.Text>
                </Space>
                <Card className="panel-card" title="原始采集资料" size="small" style={{ marginBottom: 12 }}>
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={assets}
                    locale={{ emptyText: '本案尚未上传现场照片或视频' }}
                    columns={[
                      { title: '名称', dataIndex: 'name' },
                      { title: '类型', dataIndex: 'type' },
                      { title: '状态', dataIndex: 'status' },
                    ]}
                  />
                </Card>
                <Card className="panel-card" title="重建数据集" size="small">
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={datasets}
                    locale={{ emptyText: '尚无重建数据集' }}
                    columns={[
                      { title: '名称', dataIndex: 'name' },
                      { title: '状态', dataIndex: 'status' },
                      {
                        title: '操作',
                        render: (_, r) => (
                          <Button type="link" onClick={() => navigate(`/datasets/${r.id}?tab=result`)}>
                            查看
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
              </>
            ),
          },
          {
            key: 'scene3d',
            label: '三维现场',
            children: (
              <>
                <Space style={{ marginBottom: 12 }} wrap>
                  <Button type="primary" onClick={() => navigate(`/training/new?projectId=${projectId}`)}>
                    {CASE_COPY.startRebuild}
                  </Button>
                  <Button onClick={() => setSearch({ tab: 'scene3d' })}>刷新</Button>
                </Space>
                <Card className="panel-card" title="重建任务" size="small" style={{ marginBottom: 12 }}>
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={training}
                    locale={{ emptyText: '尚无现场重建任务' }}
                    columns={[
                      { title: '名称', dataIndex: 'name' },
                      { title: '状态', dataIndex: 'status' },
                      {
                        title: '操作',
                        render: (_, r) => (
                          <Button type="link" onClick={() => navigate(`/training/${r.id}`)}>
                            {CASE_COPY.rebuildDetail}
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
                <Row gutter={[16, 16]}>
                  {models.map((m) => (
                    <Col key={m.id} xs={24} md={12} xl={8}>
                      <Card
                        className="panel-card"
                        title={m.name}
                        extra={m.isPrimary ? <Tag color="blue">主场景</Tag> : null}
                      >
                        <div
                          style={{
                            height: 100,
                            background: 'linear-gradient(135deg,#0c172a,#36d6e733)',
                            marginBottom: 8,
                            borderRadius: 8,
                          }}
                        />
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          格式 {m.format} · 来源 {m.trainingTaskId ? '现场重建' : '导入'}
                        </p>
                        <Space wrap>
                          <Button size="small" type="primary" onClick={() => navigate(`/models/${m.id}/workbench`)}>
                            {CASE_COPY.viewScene3d}
                          </Button>
                          {!m.isPrimary ? (
                            <Button size="small" onClick={() => void services.projects.setPrimaryModel(projectId, m.id).then(load)}>
                              设为主场景
                            </Button>
                          ) : null}
                        </Space>
                      </Card>
                    </Col>
                  ))}
                  {!models.length ? (
                    <Col span={24}>
                      <Typography.Text type="secondary">本案尚无三维现场成果，可先整理资料后开始现场重建。</Typography.Text>
                    </Col>
                  ) : null}
                </Row>
              </>
            ),
          },
          {
            key: 'drawing',
            label: '现场绘图',
            children: (
              <>
                <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
                  绘图绑定报告成果。无报告时请先创建现场图与报告，再进入绘图。
                </Typography.Paragraph>
                {reportForDrawing ? (
                  <Space>
                    <Button type="primary" onClick={() => navigate(`/reports/${reportForDrawing.id}/drawing`)}>
                      {CASE_COPY.drawScene}
                    </Button>
                    <Button onClick={() => navigate(`/reports/${reportForDrawing.id}/edit`)}>
                      {CASE_COPY.editReport}
                    </Button>
                  </Space>
                ) : (
                  <Space>
                    <Button type="primary" onClick={() => setReportPickerOpen(true)}>
                      先创建现场图报告
                    </Button>
                  </Space>
                )}
                <Card className="panel-card" title="截图资源" size="small" style={{ marginTop: 12 }}>
                  <Row gutter={[12, 12]}>
                    {screenshots.map((s) => (
                      <Col key={s.id} span={6}>
                        <Card size="small">
                          {s.name ?? s.id}
                          <br />
                          <Tag>{s.calibrationState}</Tag>
                        </Card>
                      </Col>
                    ))}
                    {!screenshots.length ? (
                      <Col span={24}>
                        <Typography.Text type="secondary">暂无截图；可在三维现场工作台截取。</Typography.Text>
                      </Col>
                    ) : null}
                  </Row>
                </Card>
              </>
            ),
          },
          {
            key: 'reports',
            label: '现场图与报告',
            children: (
              <Row gutter={16}>
                {slots.map((slot) => (
                  <Col key={slot.kind} span={12}>
                    <ProjectReportSlotCard slot={slot} projectId={projectId} />
                  </Col>
                ))}
              </Row>
            ),
          },
        ]}
      />

      <Drawer title="编制现场报告" open={reportPickerOpen} onClose={() => setReportPickerOpen(false)} width={480}>
        <Space direction="vertical" style={{ width: '100%' }}>
          {REPORT_KIND_ORDER.map((kind) => {
            const slot = slots.find((s) => s.kind === kind)!
            const exists = slot.report && slot.displayStatus !== 'not_created'
            return (
              <Card key={kind} size="small">
                <strong>{REPORT_KIND_META[kind].title}</strong>
                <div style={{ marginTop: 8 }}>
                  {exists ? (
                    <Space>
                      <Button type="primary" onClick={() => navigate(`/reports/${slot.report!.id}/edit`)}>
                        继续编制
                      </Button>
                      <Button onClick={() => navigate(`/reports/${slot.report!.id}/drawing`)}>
                        {CASE_COPY.drawScene}
                      </Button>
                    </Space>
                  ) : (
                    <Button
                      type="primary"
                      onClick={async () => {
                        const r = await services.reports.getOrCreate(projectId, kind)
                        navigate(`/reports/${r.id}/edit`)
                      }}
                    >
                      创建并编制
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </Space>
      </Drawer>
    </div>
  )
}
