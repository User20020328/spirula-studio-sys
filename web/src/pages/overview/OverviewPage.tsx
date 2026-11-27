import { Alert, Button, Progress, Spin, Typography } from 'antd'
import dayjs from 'dayjs'
import {
  Database,
  FileCheck2,
  FileWarning,
  FolderKanban,
  Loader,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MetricStat } from '@/components/overview/MetricStat'
import { PipelineSteps } from '@/components/overview/PipelineSteps'
import { ScenePreview } from '@/components/overview/ScenePreview'
import { StatusDonut } from '@/components/overview/StatusDonut'
import { TechPanel } from '@/components/overview/TechPanel'
import { StatusBadge } from '@/components/common/StatusBadge'
import { CASE_COPY, caseStatusLabel } from '@/domain/caseCopy'
import { buildCaseProgress } from '@/domain/caseProgress'
import { services } from '@/services'
import type {
  Dataset,
  ModelAsset,
  Project,
  Report,
  ResourceStatus,
  ScreenshotAsset,
  SourceAsset,
  TrainingTask,
} from '@/services/types'
import { useAppStore } from '@/store/useAppStore'
import './OverviewPage.css'

type LoadState = 'idle' | 'loading' | 'ready' | 'error'

function trainingProgress(task: TrainingTask) {
  if (!task.iterations) return 0
  return Math.min(100, Math.round((task.currentIteration / task.iterations) * 100))
}

export default function OverviewPage() {
  const navigate = useNavigate()
  const { currentProjectId } = useAppStore()

  const [loadState, setLoadState] = useState<LoadState>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [projects, setProjects] = useState<Project[]>([])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [training, setTraining] = useState<TrainingTask[]>([])
  const [, setModels] = useState<ModelAsset[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [resource, setResource] = useState<ResourceStatus | null>(null)
  const [resourceError, setResourceError] = useState(false)

  const [projectAssets, setProjectAssets] = useState<SourceAsset[]>([])
  const [projectDatasets, setProjectDatasets] = useState<Dataset[]>([])
  const [projectTraining, setProjectTraining] = useState<TrainingTask[]>([])
  const [projectModels, setProjectModels] = useState<ModelAsset[]>([])
  const [projectReports, setProjectReports] = useState<Report[]>([])
  const [screenshots, setScreenshots] = useState<ScreenshotAsset[]>([])

  useEffect(() => {
    let cancelled = false
    setLoadState('loading')
    setErrorMsg(null)
    setResourceError(false)

    void Promise.allSettled([
      services.projects.list(),
      services.datasets.list(),
      services.training.list(),
      services.models.list(),
      services.reports.list(),
      services.resources.getStatus(),
    ]).then((results) => {
      if (cancelled) return

      const [p, ds, tr, md, rp, res] = results
      const failedCore = [p, ds, tr, md, rp].some((r) => r.status === 'rejected')
      if (failedCore) {
        setLoadState('error')
        setErrorMsg('部分全局统计加载失败，请稍后重试。')
      }

      if (p.status === 'fulfilled') setProjects(p.value)
      if (ds.status === 'fulfilled') setDatasets(ds.value)
      if (tr.status === 'fulfilled') setTraining(tr.value)
      if (md.status === 'fulfilled') setModels(md.value)
      if (rp.status === 'fulfilled') setReports(rp.value)

      if (res.status === 'fulfilled') setResource(res.value)
      else {
        setResource(null)
        setResourceError(true)
      }

      if (!failedCore) setLoadState('ready')
      else if ([p, ds, tr, md, rp].some((r) => r.status === 'fulfilled')) setLoadState('ready')
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!currentProjectId) {
      setProjectAssets([])
      setProjectDatasets([])
      setProjectTraining([])
      setProjectModels([])
      setProjectReports([])
      setScreenshots([])
      return
    }

    void Promise.allSettled([
      services.uploads.listAssets(currentProjectId),
      services.datasets.list(currentProjectId),
      services.training.list(currentProjectId),
      services.models.list(currentProjectId),
      services.reports.list(currentProjectId),
      services.models.screenshots(currentProjectId),
    ]).then(([assets, ds, tr, md, rp, shots]) => {
      if (cancelled) return
      setProjectAssets(assets.status === 'fulfilled' ? assets.value : [])
      setProjectDatasets(ds.status === 'fulfilled' ? ds.value : [])
      setProjectTraining(tr.status === 'fulfilled' ? tr.value : [])
      setProjectModels(md.status === 'fulfilled' ? md.value : [])
      setProjectReports(rp.status === 'fulfilled' ? rp.value : [])
      setScreenshots(shots.status === 'fulfilled' ? shots.value : [])
    })

    return () => {
      cancelled = true
    }
  }, [currentProjectId])

  const metricsError = loadState === 'error'
  const metricsLoading = loadState === 'loading' || loadState === 'idle'

  const activeCases = projects.filter((p) => p.status === 'active').length
  const assetsNeedingWork = datasets.filter((d) => d.status === 'draft' || d.status === 'failed' || d.status === 'processing').length
  const rebuildTasks = training.filter((t) => t.status === 'running' || t.status === 'queued' || t.status === 'failed').length
  const pendingReports = reports.filter((r) => r.status === 'incomplete' || r.status === 'draft').length
  const completedReports = reports.filter((r) => r.status === 'generated').length

  const currentProject = projects.find((p) => p.id === currentProjectId) ?? null

  const projectStatusSlices = useMemo(() => {
    const active = projects.filter((p) => p.status === 'active').length
    const archived = projects.filter((p) => p.status === 'archived').length
    return [
      { name: CASE_COPY.statusActive, value: active, color: '#3185FF' },
      { name: CASE_COPY.statusArchived, value: archived, color: '#71839F' },
    ]
  }, [projects])

  const reportStatusSlices = useMemo(() => {
    const counts: Record<string, number> = {
      draft: 0,
      incomplete: 0,
      generating: 0,
      generated: 0,
      failed: 0,
    }
    const source = currentProjectId ? projectReports : reports
    for (const r of source) counts[r.status] = (counts[r.status] ?? 0) + 1
    return [
      { name: '草稿', value: counts.draft, color: '#71839F' },
      { name: '待完善', value: counts.incomplete, color: '#F2B84B' },
      { name: '生成中', value: counts.generating, color: '#36D6E7' },
      { name: '已完成', value: counts.generated, color: '#35C98D' },
      { name: '失败', value: counts.failed, color: '#F56C78' },
    ]
  }, [currentProjectId, projectReports, reports])

  const pipeline = useMemo(
    () =>
      buildCaseProgress({
        assets: projectAssets,
        datasets: projectDatasets,
        training: projectTraining,
        models: projectModels,
        reports: projectReports,
      }),
    [projectAssets, projectDatasets, projectTraining, projectModels, projectReports],
  )

  const caseTasks = useMemo(() => {
    const train = (currentProjectId ? projectTraining : training).filter(
      (t) => t.status === 'running' || t.status === 'queued',
    )
    const ds = (currentProjectId ? projectDatasets : datasets).filter((d) => d.status === 'processing')
    const rp = (currentProjectId ? projectReports : reports).filter((r) => r.status === 'generating')
    return [
      ...train.map((t) => ({
        id: t.id,
        kind: '现场重建',
        name: t.name,
        status: t.status,
        href: `/training/${t.id}`,
        progress: trainingProgress(t),
      })),
      ...ds.map((d) => ({
        id: d.id,
        kind: '资料处理',
        name: d.name,
        status: d.status,
        href: `/datasets/${d.id}`,
        progress: undefined as number | undefined,
      })),
      ...rp.map((r) => ({
        id: r.id,
        kind: '报告生成',
        name: r.name,
        status: r.status,
        href: `/reports/${r.id}/edit`,
        progress: undefined as number | undefined,
      })),
    ]
  }, [currentProjectId, projectTraining, training, projectDatasets, datasets, projectReports, reports])

  const todos = useMemo(() => {
    if (!currentProjectId) return [] as { text: string; href: string }[]
    const items: { text: string; href: string }[] = []
    if (!projectAssets.length && !projectDatasets.length) {
      items.push({ text: '本案尚未上传现场资料', href: `/datasets/new?projectId=${currentProjectId}` })
    }
    if (projectTraining.some((t) => t.status === 'failed')) {
      const failed = projectTraining.find((t) => t.status === 'failed')!
      items.push({ text: '现场重建失败，请查看详情', href: `/training/${failed.id}` })
    }
    if (projectModels.length && !projectReports.some((r) => r.drawingDocumentId || r.mainImageAssetId)) {
      items.push({ text: '测量绘图尚未完成', href: `/projects/${currentProjectId}?tab=drawing` })
    }
    if (projectReports.some((r) => r.status === 'draft' || r.status === 'incomplete')) {
      const r = projectReports.find((x) => x.status === 'draft' || x.status === 'incomplete')!
      items.push({ text: '报告字段待补充', href: `/reports/${r.id}/edit` })
    }
    return items
  }, [currentProjectId, projectAssets, projectDatasets, projectTraining, projectModels, projectReports])

  const sceneShot = screenshots[0] ?? null
  const sceneReport =
    projectReports.find((r) => r.mainImageAssetId || r.drawingDocumentId) ??
    projectReports.find((r) => r.status === 'generated' || r.status === 'incomplete' || r.status === 'draft') ??
    null
  const primaryModel =
    projectModels.find((m) => m.id === currentProject?.primaryModelId) ?? projectModels[0] ?? null

  // 有资源 ID 即尝试预览；示意仅表示预览层，不改变进度判断
  const imageAssetId = sceneShot?.imageAssetId || sceneShot?.blobKey || sceneReport?.mainImageAssetId || null
  const hasPreviewSource = Boolean(imageAssetId || sceneShot?.previewUrl)
  const showSchematic = !currentProjectId || !hasPreviewSource

  return (
    <div className="overview-page anim-fade-in">
      {errorMsg ? <Alert className="ov-alert" type="warning" showIcon message={errorMsg} banner /> : null}

      <div className="ov-metrics">
        <MetricStat
          label={CASE_COPY.caseCount}
          value={metricsError && !projects.length ? null : projects.length}
          hint="全局"
          icon={<FolderKanban size={13} />}
          loading={metricsLoading}
          error={metricsError && projects.length === 0}
          onClick={() => navigate('/projects')}
        />
        <MetricStat
          label={CASE_COPY.activeCases}
          value={metricsError && !projects.length ? null : activeCases}
          hint="全局 · 办理中"
          icon={<FolderKanban size={13} />}
          loading={metricsLoading}
          error={metricsError && projects.length === 0}
          onClick={() => navigate('/projects')}
        />
        <MetricStat
          label="待完善现场资料"
          value={metricsError && !datasets.length ? null : assetsNeedingWork}
          hint="全局 · 数据集"
          icon={<Database size={13} />}
          loading={metricsLoading}
          error={metricsError && datasets.length === 0}
          onClick={() => navigate('/datasets')}
        />
        <MetricStat
          label="现场重建任务"
          value={metricsError && !training.length ? null : rebuildTasks}
          hint="全局 · 运行/排队/失败"
          icon={<Loader size={13} />}
          loading={metricsLoading}
          error={metricsError && training.length === 0}
          onClick={() => navigate('/training')}
        />
        <MetricStat
          label="待编制报告"
          value={metricsError && !reports.length ? null : pendingReports}
          hint="全局"
          icon={<FileWarning size={13} />}
          loading={metricsLoading}
          error={metricsError && reports.length === 0}
          onClick={() => navigate('/reports?status=incomplete')}
        />
        <MetricStat
          label="已生成报告"
          value={metricsError && !reports.length ? null : completedReports}
          hint="全局"
          icon={<FileCheck2 size={13} />}
          loading={metricsLoading}
          error={metricsError && reports.length === 0}
          onClick={() => navigate('/reports?status=generated')}
        />
      </div>

      <div className="ov-main">
        <div className="ov-col">
          <TechPanel title={CASE_COPY.caseStatus} extra={CASE_COPY.allVisibleCases} className="ov-panel--chart">
            {metricsLoading ? <Spin size="small" /> : <StatusDonut data={projectStatusSlices} height={120} />}
          </TechPanel>

          <TechPanel
            title={CASE_COPY.caseProgress}
            extra={currentProject ? currentProject.name : CASE_COPY.selectCase}
            className="ov-panel--grow"
          >
            {currentProjectId ? (
              <PipelineSteps steps={pipeline} />
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                选择顶栏案件后展示本案现场处理进度。
              </Typography.Text>
            )}
          </TechPanel>

          {todos.length ? (
            <TechPanel title="本案待办" extra="有数据依据">
              <div className="ov-task-list">
                {todos.map((t) => (
                  <div key={t.text} className="ov-task-row">
                    <div className="ov-task-row__name">{t.text}</div>
                    <Button type="link" size="small" className="ov-task-row__link" onClick={() => navigate(t.href)}>
                      前往
                    </Button>
                  </div>
                ))}
              </div>
            </TechPanel>
          ) : null}
        </div>

        <div className="ov-col ov-col--center">
          <ScenePreview
            title={CASE_COPY.caseSceneView}
            projectName={
              currentProject
                ? `${currentProject.name}${currentProject.status === 'archived' ? ` · ${caseStatusLabel('archived')}` : ''}`
                : null
            }
            imageAssetId={imageAssetId}
            previewUrl={sceneShot?.previewUrl}
            schematic={showSchematic}
            caption={
              !currentProjectId
                ? '未选择案件 · 示意场景'
                : hasPreviewSource
                  ? sceneShot?.name || '案件成果预览（预览失败时仍可能有资源）'
                  : '暂无截图/主图 · 示意场景不代表已有成果'
            }
            actions={{
              placeHint: currentProject?.location || null,
              canViewProject: Boolean(currentProjectId),
              canOpenModel: Boolean(primaryModel),
              canEditReport: Boolean(sceneReport),
              canOpenDrawing: Boolean(sceneReport),
              canUploadAssets: Boolean(currentProjectId) && !projectAssets.length && !projectDatasets.length,
              canStartRebuild: Boolean(currentProjectId) && !primaryModel && (projectAssets.length > 0 || projectDatasets.length > 0),
              onViewProject: () => currentProjectId && navigate(`/projects/${currentProjectId}`),
              onOpenModel: () => primaryModel && navigate(`/models/${primaryModel.id}/workbench`),
              onEditReport: () => {
                if (sceneReport) navigate(`/reports/${sceneReport.id}/edit`)
                else if (currentProjectId) navigate(`/projects/${currentProjectId}?tab=reports`)
              },
              onOpenDrawing: () => {
                if (sceneReport) navigate(`/reports/${sceneReport.id}/drawing`)
                else if (currentProjectId) navigate(`/projects/${currentProjectId}?tab=drawing`)
              },
              onUploadAssets: () => currentProjectId && navigate(`/datasets/new?projectId=${currentProjectId}`),
              onStartRebuild: () => currentProjectId && navigate(`/training/new?projectId=${currentProjectId}`),
            }}
          />
        </div>

        <div className="ov-col">
          <TechPanel title={CASE_COPY.caseTasks} extra={currentProjectId ? '当前案件' : '全局'}>
            {caseTasks.length === 0 ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                暂无运行中的处理任务
              </Typography.Text>
            ) : (
              <div className="ov-task-list">
                {caseTasks.slice(0, 3).map((task) => (
                  <div key={`${task.kind}-${task.id}`} className="ov-task-row">
                    <div className="ov-task-row__name">
                      [{task.kind}] {task.name}
                    </div>
                    <StatusBadge
                      code={task.status}
                      tone={task.status === 'running' || task.status === 'processing' || task.status === 'generating' ? 'running' : 'queued'}
                    />
                    <div className="ov-task-row__meta">
                      {task.progress != null ? (
                        <Progress percent={task.progress} size="small" style={{ flex: 1, margin: 0 }} />
                      ) : (
                        <span style={{ flex: 1 }} />
                      )}
                      <Button className="ov-task-row__link" type="link" size="small" onClick={() => navigate(task.href)}>
                        查看
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TechPanel>

          <TechPanel title={CASE_COPY.caseReportStatus} extra={currentProjectId ? '当前案件' : '全局'} className="ov-panel--chart">
            <StatusDonut data={reportStatusSlices} height={120} emptyText="暂无报告" />
          </TechPanel>

          <TechPanel
            title={CASE_COPY.computeStatus}
            extra={resource?.source === 'demo' ? '演示' : resource ? '服务端' : undefined}
            className="ov-panel--grow"
          >
            {resourceError ? (
              <Typography.Text type="danger" style={{ fontSize: 12 }}>
                资源状态加载失败
              </Typography.Text>
            ) : !resource ? (
              <Spin size="small" />
            ) : (
              <div className="ov-resource">
                <div className="ov-resource__meta">
                  {dayjs(resource.updatedAt).format('HH:mm:ss')}
                  {resource.source === 'demo' ? ' · 演示' : ''}
                </div>
                <div>
                  <div className="ov-resource__label">GPU {resource.gpuUtilization}%</div>
                  <Progress percent={resource.gpuUtilization} size="small" showInfo={false} />
                </div>
                <div>
                  <div className="ov-resource__label">
                    显存 {resource.vramUsedGb}/{resource.vramTotalGb} GB
                  </div>
                  <Progress
                    size="small"
                    showInfo={false}
                    percent={resource.vramTotalGb ? Math.round((resource.vramUsedGb / resource.vramTotalGb) * 100) : 0}
                  />
                </div>
                <div>
                  <div className="ov-resource__label">
                    存储 {resource.storageUsedTb}/{resource.storageTotalTb} TB
                  </div>
                  <Progress
                    size="small"
                    showInfo={false}
                    percent={
                      resource.storageTotalTb ? Math.round((resource.storageUsedTb / resource.storageTotalTb) * 100) : 0
                    }
                  />
                </div>
              </div>
            )}
          </TechPanel>
        </div>
      </div>
    </div>
  )
}
