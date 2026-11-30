import { App, Button, Checkbox, Progress, Tag } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'
import { suggestDatasetName } from '@/domain/defaultNames'
import { services } from '@/services'
import type { Dataset, DatasetJob, ModelAsset, SourceAsset, TrainingTask } from '@/services/types'
import { sameAssetIdSet, summarizeAssetSelection } from '@/utils/quickSurveyReturn'
import { CaseAssetUploadPanel } from '@/pages/overview/components/CaseAssetUploadPanel'

function findCompatibleDataset(datasets: Dataset[], selectedIds: string[]): Dataset | undefined {
  return datasets.find(
    (d) =>
      d.status === 'ready' &&
      sameAssetIdSet(d.userConfig?.sourceAssetIds, selectedIds) &&
      (d.userConfig?.processingPreset === 'quick' ||
        d.userConfig?.processingPreset === 'standard' ||
        !d.userConfig?.processingPreset),
  )
}

export function CaseRebuildPanel({
  projectId,
  projectName,
  assets,
  datasets,
  training,
  models,
  fromBack,
  onChanged,
}: {
  projectId: string
  projectName: string
  assets: SourceAsset[]
  datasets: Dataset[]
  training: TrainingTask[]
  models: ModelAsset[]
  fromBack: string
  onChanged: () => void
}) {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const usable = useMemo(() => assets.filter((a) => a.status === 'done'), [assets])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [showUpload, setShowUpload] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [prepJob, setPrepJob] = useState<DatasetJob | null>(null)
  const [prepError, setPrepError] = useState<string | null>(null)

  // Default: single usable video or single usable asset
  useEffect(() => {
    const videos = usable.filter((a) => a.type === 'video')
    if (usable.length === 1) {
      setSelectedIds([usable[0].id])
    } else if (videos.length === 1 && usable.length <= 2) {
      // one clear video source — default that video only (not auto-all)
      setSelectedIds([videos[0].id])
    } else if (selectedIds.length === 0 && usable.length === 0) {
      setSelectedIds([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to usable list identity
  }, [usable.map((a) => a.id).join(',')])

  const summary = summarizeAssetSelection(usable, selectedIds)
  const compatible = findCompatibleDataset(datasets, selectedIds)
  const latestTrain = training[0]
  const primaryModel = models[0]

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const startRebuild = async () => {
    if (!selectedIds.length) {
      message.warning('请先选择本次重建将使用的现场资料')
      return
    }
    setPrepError(null)
    setPreparing(true)
    try {
      let datasetId = compatible?.id
      if (!datasetId) {
        const name = suggestDatasetName(projectName || '本案')
        const draft = await services.datasets.createOrUpdateDraft(projectId, name, {
          projectId,
          name,
          sourceAssetIds: selectedIds,
          captureType: 'auto',
          processingPreset: 'quick',
          interference: 'none',
        })
        const job = await services.datasets.startJobWithConfig(draft.id, {
          projectId,
          name: draft.name,
          sourceAssetIds: selectedIds,
          captureType: 'auto',
          processingPreset: 'quick',
          interference: 'none',
        })
        setPrepJob(job)
        // Poll until ready or failed (mock jobs finish quickly)
        for (let i = 0; i < 40; i++) {
          await new Promise((r) => setTimeout(r, 400))
          const ds = await services.datasets.get(draft.id)
          const j = await services.datasets.getJobForDataset(draft.id)
          if (j) setPrepJob(j)
          if (ds?.status === 'ready') {
            datasetId = ds.id
            break
          }
          if (ds?.status === 'failed' || j?.status === 'failed') {
            throw new Error(j?.userMessage || '资料处理失败，请检查素材后重试')
          }
        }
        if (!datasetId) throw new Error('资料处理超时，请稍后在任务进度中查看')
      }

      onChanged()
      message.success(compatible ? '已复用兼容数据集，进入重建配置' : '资料已准备完成，进入重建配置')
      navigate(
        `/training/new?projectId=${projectId}&datasetId=${datasetId}&from=${encodeURIComponent(fromBack)}`,
      )
    } catch (e) {
      const msg = e instanceof Error ? e.message : '准备重建失败'
      setPrepError(msg)
      message.error(msg)
    } finally {
      setPreparing(false)
    }
  }

  return (
    <div>
      <div className="qs-actions-row">
        <Button type="primary" onClick={() => setShowUpload(false)}>
          使用已有现场资料
        </Button>
        <Button onClick={() => setShowUpload(true)}>上传新资料</Button>
        {primaryModel ? (
          <Button
            onClick={() =>
              navigate(`/models/${primaryModel.id}/workbench?from=${encodeURIComponent(fromBack)}`)
            }
          >
            查看三维成果
          </Button>
        ) : null}
        {latestTrain ? (
          <Button onClick={() => navigate(`/training/${latestTrain.id}?from=${encodeURIComponent(fromBack)}`)}>
            查看重建进度
          </Button>
        ) : null}
      </div>

      {showUpload ? (
        <div className="qs-panel" style={{ marginBottom: 12 }}>
          <h3 className="qs-panel-title">上传新资料（关联本案）</h3>
          <CaseAssetUploadPanel projectId={projectId} assets={assets} onChanged={onChanged} />
        </div>
      ) : null}

      {usable.length === 0 ? (
        <div className="qs-empty">
          本案没有可用的已上传现场资料。请先上传视频或图片，再启动三维重建。
          <div style={{ marginTop: 10 }}>
            <Button type="primary" onClick={() => setShowUpload(true)}>
              去上传现场资料
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p style={{ margin: '0 0 8px', fontSize: 13, color: '#c5d3e8' }}>
            请确认本次重建使用的<strong style={{ color: '#edf3ff' }}>原始现场资料</strong>
            （不会强制重新上传）。多资料时请勾选，不会默认全选。
          </p>
          <div className="qs-asset-grid">
            {usable.map((a) => {
              const checked = selectedIds.includes(a.id)
              return (
                <label
                  key={a.id}
                  className={['qs-asset-card', checked ? 'is-selected' : ''].filter(Boolean).join(' ')}
                  style={{ cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Checkbox checked={checked} onChange={() => toggle(a.id)} />
                    <Tag>{a.type === 'video' ? '视频' : '图片'}</Tag>
                  </div>
                  <div className="qs-asset-thumb">{a.type === 'video' ? 'VIDEO' : 'IMAGE'}</div>
                  <div className="qs-asset-name">{a.name}</div>
                  <div style={{ fontSize: 12, color: '#9aabc5' }}>
                    {dayjs(a.createdAt).format('YYYY-MM-DD HH:mm')}
                    {a.resolution ? ` · ${a.resolution}` : ''}
                  </div>
                </label>
              )
            })}
          </div>

          <div className="qs-panel" style={{ marginTop: 12 }}>
            <h3 className="qs-panel-title">本次选择摘要</h3>
            <p style={{ margin: 0, color: '#c5d3e8' }}>{summary.label}</p>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#9aabc5' }}>
              处理预设：快速预览 · 抽帧由系统按预设自动配置
            </p>
            {compatible ? (
              <Tag color="success" style={{ marginTop: 8 }}>
                将复用兼容数据集：{compatible.name}
              </Tag>
            ) : (
              <Tag style={{ marginTop: 8 }}>将根据所选资料创建/更新数据集后再进入重建</Tag>
            )}
            {prepJob ? (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 12, color: '#9aabc5', marginBottom: 4 }}>资料处理进度</div>
                <Progress
                  percent={jobProgress(prepJob)}
                  status={prepJob.status === 'failed' ? 'exception' : undefined}
                />
              </div>
            ) : null}
            {prepError ? (
              <p style={{ color: '#e74c3c', marginTop: 8 }}>
                {prepError}
                <Button type="link" onClick={() => void startRebuild()}>
                  重试
                </Button>
              </p>
            ) : null}
            <div className="qs-actions-row" style={{ marginTop: 12, marginBottom: 0 }}>
              <Button type="primary" loading={preparing} disabled={!selectedIds.length} onClick={() => void startRebuild()}>
                开始三维重建
              </Button>
              <span className="qs-hint">任务启动后可返回本页查看进度；启动≠节点已完成。</span>
            </div>
          </div>
        </>
      )}

      {datasets.length ? (
        <div className="qs-panel" style={{ marginTop: 12 }}>
          <h3 className="qs-panel-title">处理中间数据集</h3>
          <ul className="qs-list">
            {datasets.slice(0, 5).map((d) => (
              <li key={d.id}>
                <span>{d.name}</span>
                <Tag>{d.status}</Tag>
                <span className="qs-muted">{dayjs(d.updatedAt).format('MM-DD HH:mm')}</span>
                <Button
                  type="link"
                  size="small"
                  onClick={() => navigate(`/datasets/${d.id}?from=${encodeURIComponent(fromBack)}`)}
                >
                  查看
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function jobProgress(job: DatasetJob): number {
  if (!job.phases?.length) return job.status === 'success' ? 100 : job.status === 'failed' ? 100 : 0
  const sum = job.phases.reduce((acc, p) => acc + (p.progress || 0), 0)
  return Math.round(sum / job.phases.length)
}
