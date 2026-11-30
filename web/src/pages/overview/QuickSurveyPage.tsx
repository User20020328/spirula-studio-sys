import { App, Button, Form, Input, Modal, Select, Space, Tag, Upload } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CaseWorkflowBoard } from '@/components/case/CaseWorkflowBoard'
import {
  buildCaseWorkflow,
  closeCaseChecklist,
  WORKFLOW_PATH_LABEL,
} from '@/domain/caseWorkflow'
import {
  CASE_COPY,
  displayOrUnfilled,
  handlingStatusLabel,
  workflowPathLabel,
} from '@/domain/caseCopy'
import { QuickSurveyWorkbench } from '@/pages/overview/components/QuickSurveyWorkbench'
import { services } from '@/services'
import { blobKeyForDrawingUpload, putBlob } from '@/services/persistence/blobStore'
import type {
  AlarmRecord,
  CaseSignatureRecord,
  Dataset,
  ModelAsset,
  Project,
  Report,
  ReportKind,
  SourceAsset,
  TrainingTask,
  WorkflowPath,
  WorkflowStepKey,
} from '@/services/types'
import { useAppStore } from '@/store/useAppStore'
import { useAuthStore } from '@/store/useAuthStore'
import { buildQuickSurveyHref, isWorkflowStepKey } from '@/utils/quickSurveyReturn'
import './QuickSurveyPage.css'

function formatLocalTime(iso?: string | null) {
  if (!iso?.trim()) return CASE_COPY.notFilled
  const d = dayjs(iso)
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm') : CASE_COPY.notFilled
}

export default function QuickSurveyPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const setCurrentProjectId = useAppStore((s) => s.setCurrentProjectId)

  const [projects, setProjects] = useState<Project[]>([])
  const [project, setProject] = useState<Project | null>(null)
  const [pendingAlarms, setPendingAlarms] = useState<AlarmRecord[]>([])
  const [activeAlarm, setActiveAlarm] = useState<AlarmRecord | null>(null)
  const [assets, setAssets] = useState<SourceAsset[]>([])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [training, setTraining] = useState<TrainingTask[]>([])
  const [models, setModels] = useState<ModelAsset[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [signatures, setSignatures] = useState<CaseSignatureRecord[]>([])
  const urlStep = searchParams.get('step')
  const [step, setStep] = useState<WorkflowStepKey>(
    isWorkflowStepKey(urlStep) ? urlStep : 'alarm',
  )
  const [alarmOpen, setAlarmOpen] = useState(false)
  const [signOpen, setSignOpen] = useState(false)
  const [drawKindOpen, setDrawKindOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const reqSeq = useRef(0)

  const projectId = searchParams.get('projectId')
  const alarmId = searchParams.get('alarmId')

  useEffect(() => {
    if (isWorkflowStepKey(urlStep) && urlStep !== step) setStep(urlStep)
  }, [urlStep, step])

  const syncUrl = useCallback(
    (patch: { projectId?: string | null; alarmId?: string | null; step?: WorkflowStepKey }) => {
      const next = new URLSearchParams(searchParams)
      if (patch.projectId !== undefined) {
        if (patch.projectId) next.set('projectId', patch.projectId)
        else next.delete('projectId')
      }
      if (patch.alarmId !== undefined) {
        if (patch.alarmId) next.set('alarmId', patch.alarmId)
        else next.delete('alarmId')
      }
      if (patch.step) next.set('step', patch.step)
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  const fromBack = useMemo(
    () => buildQuickSurveyHref({ projectId, alarmId, step }),
    [projectId, alarmId, step],
  )

  useEffect(() => {
    void services.projects.list().then(setProjects)
    void services.alarms.listPending().then(setPendingAlarms)
  }, [])

  useEffect(() => {
    if (!alarmId) {
      setActiveAlarm(null)
      return
    }
    void services.alarms.get(alarmId).then((a) => setActiveAlarm(a))
  }, [alarmId])

  useEffect(() => {
    if (!projectId) {
      setProject(null)
      setAssets([])
      setDatasets([])
      setTraining([])
      setModels([])
      setReports([])
      setSignatures([])
      return
    }
    const seq = ++reqSeq.current
    void (async () => {
      const p = await services.projects.get(projectId)
      if (seq !== reqSeq.current) return
      if (!p) {
        setProject(null)
        return
      }
      setProject(p)
      setCurrentProjectId(p.id)
      const [a, d, t, m, r, s] = await Promise.all([
        services.uploads.listAssets(p.id),
        services.datasets.list(p.id),
        services.training.list(p.id),
        services.models.list(p.id),
        services.reports.list(p.id),
        services.signatures.listByProject(p.id),
      ])
      if (seq !== reqSeq.current) return
      setAssets(a)
      setDatasets(d)
      setTraining(t)
      setModels(m)
      setReports(r)
      setSignatures(s)
    })()
  }, [projectId, setCurrentProjectId])

  const progress = useMemo(() => {
    if (!project) return []
    return buildCaseWorkflow({ project, assets, datasets, training, models, reports, signatures })
  }, [project, assets, datasets, training, models, reports, signatures])

  const actor = user?.displayName || user?.username || '用户'

  const reloadProject = async (id = projectId) => {
    if (!id) return
    const p = await services.projects.get(id)
    if (p) setProject(p)
    setSignatures(await services.signatures.listByProject(id))
    setReports(await services.reports.list(id))
    setAssets(await services.uploads.listAssets(id))
    setDatasets(await services.datasets.list(id))
    setTraining(await services.training.list(id))
    setModels(await services.models.list(id))
    setPendingAlarms(await services.alarms.listPending())
  }

  const selectCase = (id: string) => {
    setCurrentProjectId(id)
    syncUrl({ projectId: id, alarmId: null, step: 'alarm' })
    setStep('alarm')
  }

  const onSelectPath = (path: WorkflowPath) => {
    if (!project) {
      message.warning('请先确认建案或选择已有案件')
      return
    }
    if (project.workflowPath && project.workflowPath !== path) {
      modal.confirm({
        title: '切换办理路径',
        content: '切换路径不会删除已有资料、模型、现场图与报告，仅改变后续必做步骤。是否继续？',
        onOk: async () => {
          await services.projects.setWorkflowPath(project.id, path, actor)
          message.success(`已选择：${WORKFLOW_PATH_LABEL[path]}`)
          await reloadProject(project.id)
        },
      })
      return
    }
    void (async () => {
      await services.projects.setWorkflowPath(project.id, path, actor)
      message.success(`已选择：${WORKFLOW_PATH_LABEL[path]}`)
      await reloadProject(project.id)
    })()
  }

  const onSelectStep = (key: WorkflowStepKey) => {
    setStep(key)
    syncUrl({ step: key })
  }

  const openDrawing = async (kind: ReportKind) => {
    if (!project) return
    const r = await services.reports.getOrCreate(project.id, kind)
    setDrawKindOpen(false)
    navigate(`/reports/${r.id}/edit?from=${encodeURIComponent(fromBack)}`)
  }

  const draftProgress = useMemo(
    () =>
      buildCaseWorkflow({
        project: {
          id: '_draft',
          name: '',
          code: '',
          location: activeAlarm?.place || '',
          description: activeAlarm?.description || '',
          status: 'active',
          createdAt: '',
          updatedAt: '',
          alarmRegisteredAt: activeAlarm ? activeAlarm.receivedAt : undefined,
        },
        assets: [],
        datasets: [],
        training: [],
        models: [],
        reports: [],
        signatures: [],
      }),
    [activeAlarm],
  )

  return (
    <div className="quick-survey">
      <header className="qs-case-bar">
        <Space wrap size={8}>
          <span className="qs-label">{CASE_COPY.currentCase}</span>
          <Select
            style={{ minWidth: 200 }}
            size="small"
            placeholder={CASE_COPY.selectCase}
            value={project?.id}
            options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
            onChange={selectCase}
            allowClear
            onClear={() => {
              setCurrentProjectId(null)
              syncUrl({ projectId: null })
            }}
          />
          <Button type="primary" size="small" onClick={() => navigate('/projects?new=1')}>
            {CASE_COPY.newCase}
          </Button>
          {project ? (
            <Button size="small" onClick={() => navigate(`/projects/${project.id}`)}>
              {CASE_COPY.viewCase}
            </Button>
          ) : null}
        </Space>
        {project ? (
          <div className="qs-case-meta">
            <strong>
              {project.code} · {project.name}
            </strong>
            <span>
              {CASE_COPY.accidentTime}：{formatLocalTime(project.accidentOccurredAt)}
            </span>
            <span>
              {CASE_COPY.accidentPlace}：{displayOrUnfilled(project.location)}
            </span>
            <span>
              {CASE_COPY.assignee}：{displayOrUnfilled(project.assigneeName)}
            </span>
            <Tag>{handlingStatusLabel(project.handlingStatus)}</Tag>
            <Tag>{workflowPathLabel(project.workflowPath)}</Tag>
          </div>
        ) : activeAlarm ? (
          <div className="qs-case-meta">
            <Tag color="orange">待确认警情{activeAlarm.isDemo ? CASE_COPY.demoSuffix : ''}</Tag>
            <span>来源：{activeAlarm.sourceSystem}</span>
            <span>地点：{displayOrUnfilled(activeAlarm.place)}</span>
            <span>时间：{formatLocalTime(activeAlarm.accidentTime)}</span>
          </div>
        ) : (
          <div className="qs-hint">
            {CASE_COPY.alarmNotConnected}。可选择已有案件继续办理，或登记演示警情后确认建案。
          </div>
        )}
      </header>

      <section className="qs-section-workflow">
        <CaseWorkflowBoard
          steps={project ? progress : draftProgress}
          activePath={project?.workflowPath}
          activeStep={step}
          onSelectPath={onSelectPath}
          onSelectStep={onSelectStep}
        />
      </section>

      <div className="qs-workbench">
        <QuickSurveyWorkbench
          step={step}
          project={project}
          activeAlarm={activeAlarm}
          assets={assets}
          datasets={datasets}
          training={training}
          models={models}
          reports={reports}
          signatures={signatures}
          fromBack={fromBack}
          actor={actor}
          onReload={() => void reloadProject()}
          onConfirmCollection={() => {
            if (!project) return
            modal.confirm({
              title: '确认采集完成',
              content: '有资料不等于采集已确认完成。确认后将记录采集完成时间。',
              onOk: async () => {
                await services.projects.confirmCollection(project.id, actor)
                message.success('已确认采集完成')
                await reloadProject(project.id)
              },
            })
          }}
          onOpenDrawing={() => setDrawKindOpen(true)}
          onOpenSign={() => setSignOpen(true)}
          stepActions={
            <StepActions
              step={step}
              project={project}
              activeAlarm={activeAlarm}
              pendingAlarms={pendingAlarms}
              reports={reports}
              models={models}
              datasets={datasets}
              training={training}
              actor={actor}
              confirming={confirming}
              fromBack={fromBack}
              onAlarm={() => setAlarmOpen(true)}
              onSign={() => setSignOpen(true)}
              onDraw={() => setDrawKindOpen(true)}
              onReload={() => void reloadProject()}
              onFocusCollect={() => {
                setStep('collect')
                syncUrl({ step: 'collect' })
              }}
              onFocusRebuild={() => {
                setStep('rebuild')
                syncUrl({ step: 'rebuild' })
              }}
              onSelectAlarm={(id) => {
                syncUrl({ alarmId: id, projectId: null, step: 'confirm' })
                setStep('confirm')
              }}
              onRegisterDemo={async () => {
                const a = await services.alarms.registerManual({
                  sourceSystem: 'demo',
                  isDemo: true,
                  place: '演示地点（未接入真实警情）',
                  accidentTime: new Date().toISOString(),
                  description: '演示警情，仅用于流程验证',
                  externalId: `demo-${Date.now()}`,
                })
                message.success('已登记演示警情')
                setPendingAlarms(await services.alarms.listPending())
                syncUrl({ alarmId: a.id, projectId: null, step: 'confirm' })
                setStep('confirm')
              }}
              onConfirmAlarm={async () => {
                if (!activeAlarm || confirming) return
                setConfirming(true)
                try {
                  const { project: p, created } = await services.alarms.confirmAndCreateCase(
                    activeAlarm.id,
                  )
                  message.success(created ? '已确认并创建案件' : '该警情已关联案件，进入原案')
                  setCurrentProjectId(p.id)
                  syncUrl({ projectId: p.id, alarmId: null, step: 'collect' })
                  setStep('collect')
                  await reloadProject(p.id)
                  setProjects(await services.projects.list())
                } catch (e) {
                  message.error(e instanceof Error ? e.message : '确认建案失败')
                } finally {
                  setConfirming(false)
                }
              }}
            />
          }
        />
      </div>

      <AlarmModal
        open={alarmOpen}
        project={project}
        onCancel={() => setAlarmOpen(false)}
        onOk={async (values) => {
          if (!project) return
          await services.projects.registerAlarm(project.id, values, actor)
          message.success('已登记报警（本系统记录）')
          setAlarmOpen(false)
          await reloadProject(project.id)
        }}
      />

      <SignatureModal
        open={signOpen}
        project={project}
        reports={reports}
        actor={actor}
        onCancel={() => setSignOpen(false)}
        onSaved={async () => {
          setSignOpen(false)
          message.success('签名已保存')
          if (project) await reloadProject(project.id)
        }}
      />

      <Modal title="选择报告类型" open={drawKindOpen} onCancel={() => setDrawKindOpen(false)} footer={null} destroyOnClose>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Button block type="primary" onClick={() => void openDrawing('record')}>
            现场记录图
          </Button>
          <Button block onClick={() => void openDrawing('scene')}>
            现场实景记录图
          </Button>
        </Space>
      </Modal>
    </div>
  )
}

function StepActions(props: {
  step: WorkflowStepKey
  project: Project | null
  activeAlarm: AlarmRecord | null
  pendingAlarms: AlarmRecord[]
  reports: Report[]
  models: ModelAsset[]
  datasets: Dataset[]
  training: TrainingTask[]
  actor: string
  confirming: boolean
  fromBack: string
  onAlarm: () => void
  onSign: () => void
  onDraw: () => void
  onReload: () => void
  onFocusCollect: () => void
  onFocusRebuild: () => void
  onSelectAlarm: (id: string) => void
  onRegisterDemo: () => void
  onConfirmAlarm: () => void
}) {
  const {
    step,
    project,
    activeAlarm,
    pendingAlarms,
    reports,
    models,
    datasets,
    training,
    actor,
    confirming,
    fromBack,
    onAlarm,
    onSign,
    onDraw,
    onReload,
    onFocusCollect,
    onFocusRebuild,
    onSelectAlarm,
    onRegisterDemo,
    onConfirmAlarm,
  } = props
  const { message, modal } = App.useApp()
  const navigate = useNavigate()

  if (step === 'alarm') {
    if (!project) {
      return (
        <Space wrap>
          <Button type="primary" onClick={() => void onRegisterDemo()}>
            登记演示警情
          </Button>
          <Tag>{CASE_COPY.alarmNotConnected}</Tag>
          {pendingAlarms[0] ? (
            <Button onClick={() => onSelectAlarm(pendingAlarms[0].id)}>查看待确认警情</Button>
          ) : null}
        </Space>
      )
    }
    return (
      <Space wrap>
        <Button type="primary" onClick={onAlarm}>
          {project.alarmRegisteredAt ? '修改登记' : '登记报警'}
        </Button>
        {project.alarmRegisteredAt ? <Tag color="success">已登记</Tag> : <Tag>未登记</Tag>}
        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>不宣称已接入 110 或其他外部报警平台</span>
      </Space>
    )
  }

  if (step === 'confirm') {
    if (!project && activeAlarm) {
      return (
        <Space wrap>
          <Button type="primary" loading={confirming} onClick={() => void onConfirmAlarm()}>
            确认并创建案件
          </Button>
          <Tag color="orange">确认前不建案</Tag>
        </Space>
      )
    }
    if (!project) {
      return (
        <Space wrap>
          <Button onClick={() => void onRegisterDemo()}>先登记演示警情</Button>
          <span className="qs-hint">确认成功后才会创建新案件</span>
        </Space>
      )
    }
    return (
      <Space wrap>
        <Button
          type="primary"
          disabled={Boolean(project.accidentConfirmedAt)}
          onClick={() => {
            modal.confirm({
              title: '确认事故信息',
              content: '确认表示已人工核对案件基础信息。',
              onOk: async () => {
                await services.projects.confirmAccident(project.id, actor)
                message.success('已确认')
                onReload()
              },
            })
          }}
        >
          {project.accidentConfirmedAt ? '已确认' : '确认事故'}
        </Button>
        <Button onClick={() => navigate(`/projects/${project.id}`)}>查看确认/详情</Button>
      </Space>
    )
  }

  if (step === 'collect') {
    if (!project) return <Tag>请先确认建案</Tag>
    return (
      <Space wrap>
        <Button type="primary" onClick={() => onFocusCollect?.()}>
          上传现场资料
        </Button>
        <Button
          onClick={() =>
            navigate(`/datasets/new?projectId=${project.id}&from=${encodeURIComponent(fromBack)}`)
          }
        >
          高级整理（数据集向导）
        </Button>
        <Button onClick={() => navigate(`/projects/${project.id}?tab=assets`)}>查看案件资料</Button>
      </Space>
    )
  }

  if (step === 'rebuild') {
    if (!project) return <Tag>请先确认建案</Tag>
    const latest = training[0]
    const model = models[0]
    return (
      <Space wrap>
        <Button type="primary" onClick={() => onFocusRebuild?.()}>
          选择资料并开始三维重建
        </Button>
        {latest && (latest.status === 'running' || latest.status === 'queued' || latest.status === 'failed') ? (
          <Button onClick={() => navigate(`/training/${latest.id}?from=${encodeURIComponent(fromBack)}`)}>
            {latest.status === 'failed' ? '查看失败原因' : '查看重建进度'}
          </Button>
        ) : null}
        {model ? (
          <Button
            onClick={() =>
              navigate(`/models/${model.id}/workbench?from=${encodeURIComponent(fromBack)}`)
            }
          >
            查看三维成果
          </Button>
        ) : null}
        {datasets.length ? (
          <Button
            onClick={() =>
              navigate(`/datasets/new?projectId=${project.id}&from=${encodeURIComponent(fromBack)}`)
            }
          >
            高级数据集向导
          </Button>
        ) : null}
      </Space>
    )
  }

  if (step === 'drawing') {
    if (!project) return <Tag>请先确认建案</Tag>
    return (
      <Space wrap>
        <Button type="primary" onClick={onDraw}>
          选择报告类型并绘图
        </Button>
        {reports.map((r) => (
          <Button key={r.id} onClick={() => navigate(`/reports/${r.id}/edit?from=${encodeURIComponent(fromBack)}`)}>
            打开{r.kind === 'record' ? '记录图' : '实景图'}
          </Button>
        ))}
      </Space>
    )
  }

  if (step === 'sign') {
    if (!project) return <Tag>请先确认建案</Tag>
    return (
      <Space wrap>
        <Button type="primary" onClick={onSign} disabled={!reports.length}>
          进入签名
        </Button>
        <Button onClick={onReload}>查看签名</Button>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{CASE_COPY.signatureDisclaimer}</span>
      </Space>
    )
  }

  if (step === 'close') {
    if (!project) return <Tag>请先确认建案</Tag>
    return (
      <Space wrap>
        <Button
          type="primary"
          disabled={project.handlingStatus === 'closed'}
          onClick={async () => {
            const [a, d, t, m, r, s] = await Promise.all([
              services.uploads.listAssets(project.id),
              services.datasets.list(project.id),
              services.training.list(project.id),
              services.models.list(project.id),
              services.reports.list(project.id),
              services.signatures.listByProject(project.id),
            ])
            const check = closeCaseChecklist({
              project,
              assets: a,
              datasets: d,
              training: t,
              models: m,
              reports: r,
              signatures: s,
            })
            modal.confirm({
              title: '检查并办结',
              content: (
                <div>
                  <p>{CASE_COPY.closeDisclaimer}</p>
                  {check.blockers.length ? (
                    <ul>
                      {check.blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>路径检查通过，确认后保存办结状态。</p>
                  )}
                  {check.warnings.map((w) => (
                    <p key={w} style={{ color: '#faad14' }}>
                      {w}
                    </p>
                  ))}
                </div>
              ),
              okButtonProps: { disabled: !check.ok },
              onOk: async () => {
                await services.projects.closeCase(project.id, actor)
                message.success('已办结（本系统）')
                onReload()
              },
            })
          }}
        >
          检查并办结
        </Button>
        <Button onClick={onReload}>查看办结信息</Button>
      </Space>
    )
  }
  return null
}

function AlarmModal({
  open,
  project,
  onCancel,
  onOk,
}: {
  open: boolean
  project: Project | null
  onCancel: () => void
  onOk: (v: { time?: string; place?: string; description?: string }) => void
}) {
  const [form] = Form.useForm()
  useEffect(() => {
    if (open && project) {
      form.setFieldsValue({
        time: project.alarmPayload?.time || project.accidentOccurredAt || '',
        place: project.alarmPayload?.place || project.location || '',
        description: project.alarmPayload?.description || project.description || '',
      })
    }
  }, [open, project, form])
  return (
    <Modal
      title="登记报警（本系统）"
      open={open}
      onCancel={onCancel}
      onOk={() => void form.validateFields().then(onOk)}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item name="time" label="报警/事故时间">
          <Input />
        </Form.Item>
        <Form.Item name="place" label="事故地点">
          <Input />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  )
}

function SignatureModal({
  open,
  project,
  reports,
  actor,
  onCancel,
  onSaved,
}: {
  open: boolean
  project: Project | null
  reports: Report[]
  actor: string
  onCancel: () => void
  onSaved: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [reportId, setReportId] = useState<string>()
  const [signerRole, setSignerRole] = useState('当事人')
  const [signerName, setSignerName] = useState('')
  const drawing = useRef(false)

  useEffect(() => {
    if (open) setReportId(reports[0]?.id)
  }, [open, reports])

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !open) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.strokeStyle = '#111'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
  }, [open])

  const pointer = (e: React.PointerEvent<HTMLCanvasElement>, type: 'down' | 'move' | 'up') => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const rect = c.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * c.width
    const y = ((e.clientY - rect.top) / rect.height) * c.height
    if (type === 'down') {
      drawing.current = true
      ctx.beginPath()
      ctx.moveTo(x, y)
    } else if (type === 'move' && drawing.current) {
      ctx.lineTo(x, y)
      ctx.stroke()
    } else {
      drawing.current = false
    }
  }

  const saveCanvas = async () => {
    if (!project || !reportId) return
    const report = reports.find((r) => r.id === reportId)
    if (!report) return
    const c = canvasRef.current
    if (!c) return
    const blob = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('签名导出失败'))), 'image/png'),
    )
    const key = blobKeyForDrawingUpload(report.id, `sig-${Date.now()}.png`)
    await putBlob(key, blob, 'image/png')
    await services.signatures.create({
      projectId: project.id,
      reportId: report.id,
      reportRevision: report.revision ?? report.drawingRevision ?? 0,
      signerRole,
      signerName: signerName.trim() || actor,
      method: 'canvas',
      imageAssetId: key,
      createdBy: actor,
    })
    await services.projects.appendHandlingLog(project.id, {
      by: actor,
      action: 'add_signature',
      detail: `绑定报告 ${report.code || report.id} r${report.revision ?? 0}`,
    })
    onSaved()
  }

  const importImage = async (file: File) => {
    if (!project || !reportId) return
    const report = reports.find((r) => r.id === reportId)
    if (!report) return
    const key = blobKeyForDrawingUpload(report.id, `sig-${Date.now()}-${file.name}`)
    await putBlob(key, file, file.type || 'image/png')
    await services.signatures.create({
      projectId: project.id,
      reportId: report.id,
      reportRevision: report.revision ?? report.drawingRevision ?? 0,
      signerRole,
      signerName: signerName.trim() || actor,
      method: 'image_import',
      imageAssetId: key,
      createdBy: actor,
    })
    await services.projects.appendHandlingLog(project.id, {
      by: actor,
      action: 'add_signature',
      detail: `导入签名 · 报告 ${report.id}`,
    })
    onSaved()
  }

  return (
    <Modal title="签名" open={open} onCancel={onCancel} onOk={() => void saveCanvas()} okText="保存手写签名" width={560}>
      <Space direction="vertical" style={{ width: '100%' }} size={8}>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{CASE_COPY.signatureDisclaimer}</div>
        <Select
          style={{ width: '100%' }}
          placeholder="关联报告版本"
          value={reportId}
          options={reports.map((r) => ({
            value: r.id,
            label: `${r.kind === 'record' ? '记录图' : '实景图'} · ${r.name} · r${r.revision ?? 0}`,
          }))}
          onChange={setReportId}
        />
        <Input placeholder="签名人姓名（展示用，不冒充手写）" value={signerName} onChange={(e) => setSignerName(e.target.value)} />
        <Select
          style={{ width: '100%' }}
          value={signerRole}
          options={['勘查员', '绘图员', '当事人', '见证人'].map((v) => ({ value: v, label: v }))}
          onChange={setSignerRole}
        />
        <canvas
          ref={canvasRef}
          width={500}
          height={160}
          style={{ width: '100%', border: '1px solid #ccc', touchAction: 'none', background: '#fff' }}
          onPointerDown={(e) => pointer(e, 'down')}
          onPointerMove={(e) => pointer(e, 'move')}
          onPointerUp={(e) => pointer(e, 'up')}
          onPointerLeave={(e) => pointer(e, 'up')}
        />
        <Upload
          accept="image/*"
          showUploadList={false}
          beforeUpload={(f) => {
            void importImage(f)
            return false
          }}
        >
          <Button>导入签名图片</Button>
        </Upload>
      </Space>
    </Modal>
  )
}
