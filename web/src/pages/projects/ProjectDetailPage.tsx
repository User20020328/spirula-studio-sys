import { Alert, App, Button, Card, Col, Drawer, Row, Space, Statistic, Table, Tabs, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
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
  SourceAsset,
  ScreenshotAsset,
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
    ])
      .then(([p, d, t, m, sh, a, sl, act]) => {
        if (!p) {
          message.error('项目不存在或无权访问')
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

  const runningTasks = useMemo(
    () =>
      [
        ...training.filter((t) => t.status === 'running' || t.status === 'queued').map((t) => ({ kind: '训练', name: t.name, id: t.id, status: t.status })),
        ...datasets.filter((d) => d.status === 'processing').map((d) => ({ kind: '数据集', name: d.name, id: d.id, status: d.status })),
      ],
    [training, datasets],
  )

  const generatedCount = countGeneratedReports(slots.map((s) => s.report).filter(Boolean) as Report[])
  const hasMinReport = meetsMinimumReportRequirement(slots)

  const nextHint = useMemo(() => {
    if (!assets.length) return { label: '上传素材', href: `/datasets/new?projectId=${projectId}` }
    if (!models.length) return { label: '导入或训练产出模型', href: `/training/new?projectId=${projectId}` }
    if (!hasMinReport) return { label: '制作项目报告（至少一种）', action: () => setReportPickerOpen(true) }
    return { label: '查看报告中心', href: `/reports?projectId=${projectId}` }
  }, [assets.length, models.length, hasMinReport, projectId])

  if (!project) return null

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description}
        breadcrumb={[{ title: '项目管理', href: '/projects' }, { title: project.name }]}
        onBack={() => navigate('/projects')}
        backTitle="返回项目管理"
        extra={
          <Space wrap>
            <Tag>{project.status}</Tag>
            <Button onClick={() => message.info('上传入口：请前往数据集向导')}>上传素材</Button>
            <Button onClick={() => navigate(`/datasets/new?projectId=${projectId}`)}>生成数据集</Button>
            <Button onClick={() => navigate(`/training/new?projectId=${projectId}`)}>创建训练</Button>
            <Button onClick={() => message.info('模型导入待服务端接入')}>导入模型</Button>
            <Button type="primary" onClick={() => setReportPickerOpen(true)}>
              制作报告
            </Button>
          </Space>
        }
      />

      <Card className="panel-card" style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={16}>
            <p>编号 {project.code} · 地点 {project.location}</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              创建于 {dayjs(project.createdAt).format('YYYY-MM-DD HH:mm')} · 更新 {dayjs(project.updatedAt).format('YYYY-MM-DD HH:mm')}
            </p>
          </Col>
          <Col span={8}>
            <Statistic title="已生成报告" value={`${generatedCount} / ${REPORT_KIND_ORDER.length}`} />
          </Col>
        </Row>
        {!hasMinReport ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 12 }}
            message="每个事故至少需要一种报告（现场记录图或现场实景记录图）"
            action={
              <Button size="small" type="primary" onClick={() => setReportPickerOpen(true)}>
                去制作
              </Button>
            }
          />
        ) : null}
      </Card>

      <Row gutter={12} style={{ marginBottom: 16 }}>
        <Col span={4}><Card size="small">素材 {assets.length}</Card></Col>
        <Col span={4}><Card size="small">数据集 {datasets.length}</Card></Col>
        <Col span={4}><Card size="small">运行任务 {runningTasks.length}</Card></Col>
        <Col span={4}><Card size="small">模型 {models.length}</Card></Col>
        <Col span={4}><Card size="small">报告 {generatedCount}/{REPORT_KIND_ORDER.length}</Card></Col>
      </Row>

      <Tabs
        activeKey={tab}
        onChange={(k) => setSearch({ tab: k })}
        items={[
          {
            key: 'overview',
            label: '概览',
            children: (
              <>
                <Card className="panel-card" title="主要模型" style={{ marginBottom: 16 }}>
                  {primaryModel ? (
                    <Row gutter={16}>
                      <Col span={8}>
                        <div style={{ height: 160, background: 'linear-gradient(135deg,#111e35,#3185ff55)', borderRadius: 8 }} />
                      </Col>
                      <Col span={16}>
                        <h3>{primaryModel.name}</h3>
                        <p>版本 {primaryModel.currentVersionId ?? '—'} · 来源 {primaryModel.source === 'import' ? '直接导入' : '训练输出'}</p>
                        <Space>
                          <Button onClick={() => navigate(`/models/${primaryModel.id}/workbench?mode=view`)}>查看模型</Button>
                          <Button type="primary" onClick={() => navigate(`/models/${primaryModel.id}/workbench?mode=edit`)}>编辑模型</Button>
                        </Space>
                      </Col>
                    </Row>
                  ) : (
                    <p>暂无模型，可导入或等待训练完成。</p>
                  )}
                </Card>
                <Card className="panel-card" title="两类报告摘要（至少一种）" style={{ marginBottom: 16 }}>
                  <Row gutter={16}>
                    {slots.map((slot) => (
                      <Col key={slot.kind} span={12}>
                        <ProjectReportSlotCard slot={slot} projectId={projectId} />
                      </Col>
                    ))}
                  </Row>
                </Card>
                <Card className="panel-card" title="运行中任务" style={{ marginBottom: 16 }}>
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="id"
                    dataSource={runningTasks}
                    columns={[
                      { title: '类型', dataIndex: 'kind' },
                      { title: '名称', dataIndex: 'name' },
                      {
                        title: '状态',
                        render: (_, r) => (
                          <StatusBadge
                            code={String(r.status)}
                            tone={r.status === 'failed' ? 'failed' : r.status === 'running' || r.status === 'processing' ? 'running' : 'queued'}
                          />
                        ),
                      },
                      {
                        title: '操作',
                        render: (_, r) => (
                          <Button type="link" onClick={() => navigate(r.kind === '训练' ? `/training/${r.id}` : `/datasets/${r.id}`)}>
                            详情
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Card>
                <Card className="panel-card" title="建议下一步">
                  {'action' in nextHint && nextHint.action ? (
                    <Button type="primary" onClick={nextHint.action}>{nextHint.label}</Button>
                  ) : (
                    <Button type="primary" onClick={() => navigate(nextHint.href!)}>{nextHint.label}</Button>
                  )}
                </Card>
                <Card className="panel-card" title="最近动态" style={{ marginTop: 16 }}>
                  <ul>{activities.map((a) => <li key={a.id}>{dayjs(a.createdAt).format('MM-DD HH:mm')} {a.message}</li>)}</ul>
                </Card>
              </>
            ),
          },
          {
            key: 'assets',
            label: '素材与数据集',
            children: (
              <>
                <Table rowKey="id" dataSource={assets} pagination={false} columns={[
                  { title: '素材', dataIndex: 'name' },
                  { title: '类型', dataIndex: 'type' },
                  { title: '状态', dataIndex: 'status' },
                ]} />
                <Table style={{ marginTop: 16 }} rowKey="id" dataSource={datasets} columns={[
                  { title: '数据集', dataIndex: 'name' },
                  { title: '状态', dataIndex: 'status' },
                  { title: '操作', render: (_, r) => <Button type="link" onClick={() => navigate(`/datasets/${r.id}?tab=result`)}>查看结果</Button> },
                ]} />
              </>
            ),
          },
          {
            key: 'training',
            label: '训练任务',
            children: (
              <Table rowKey="id" dataSource={training} columns={[
                { title: '名称', dataIndex: 'name' },
                { title: '状态', dataIndex: 'status' },
                { title: '操作', render: (_, r) => <Button type="link" onClick={() => navigate(`/training/${r.id}`)}>查看</Button> },
              ]} />
            ),
          },
          {
            key: 'models',
            label: '模型成果',
            children: (
              <Row gutter={[16, 16]}>
                {models.map((m) => (
                  <Col key={m.id} xs={24} md={12} xl={8}>
                    <Card className="panel-card" title={m.name} extra={m.isPrimary ? <Tag color="blue">主模型</Tag> : null}>
                      <div style={{ height: 100, background: 'linear-gradient(135deg,#0c172a,#36d6e733)', marginBottom: 8, borderRadius: 8 }} />
                      <p>格式 {m.format} · {m.gaussianCount?.toLocaleString() ?? '—'} 高斯</p>
                      <p>来源 {m.trainingTaskId ? '训练' : '直接导入'}</p>
                      <Space wrap>
                        <Button size="small" onClick={() => navigate(`/models/${m.id}/workbench?mode=view`)}>查看</Button>
                        <Button size="small" type="primary" onClick={() => navigate(`/models/${m.id}/workbench?mode=edit`)}>编辑</Button>
                        {!m.isPrimary ? (
                          <Button size="small" onClick={() => void services.projects.setPrimaryModel(projectId, m.id).then(load)}>设为主模型</Button>
                        ) : null}
                      </Space>
                    </Card>
                  </Col>
                ))}
              </Row>
            ),
          },
          {
            key: 'screenshots',
            label: '截图与标注',
            children: (
              <Row gutter={[12, 12]}>
                {screenshots.map((s) => (
                  <Col key={s.id} span={6}>
                    <Card size="small">{s.name ?? s.id}<br /><Tag>{s.calibrationState}</Tag></Card>
                  </Col>
                ))}
              </Row>
            ),
          },
          {
            key: 'reports',
            label: '项目报告',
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

      <Drawer title="制作报告" open={reportPickerOpen} onClose={() => setReportPickerOpen(false)} width={480}>
        <Space direction="vertical" style={{ width: '100%' }}>
          {REPORT_KIND_ORDER.map((kind) => {
            const slot = slots.find((s) => s.kind === kind)!
            const exists = slot.report && slot.displayStatus !== 'not_created'
            return (
              <Card key={kind} size="small">
                <strong>{REPORT_KIND_META[kind].title}</strong>
                <div style={{ marginTop: 8 }}>
                  {exists ? (
                    <Button type="primary" onClick={() => navigate(`/reports/${slot.report!.id}/edit`)}>继续编辑</Button>
                  ) : (
                    <Button
                      type="primary"
                      onClick={async () => {
                        const r = await services.reports.getOrCreate(projectId, kind)
                        navigate(`/reports/${r.id}/edit`)
                      }}
                    >
                      生成报告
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
