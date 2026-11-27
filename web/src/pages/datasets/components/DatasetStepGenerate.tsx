import { App, Button, Card, Collapse, Progress, Result, Space, Tag } from 'antd'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SubmissionSummary } from '@/domain/datasetPresets'
import { channels, jobHub } from '@/services/subscriptions/JobSubscriptionHub'
import { services } from '@/services'
import type { DatasetJob, JobPhaseStatus } from '@/services/types'

const phaseStatusLabel: Record<JobPhaseStatus, string> = {
  pending: '等待中',
  queued: '排队中',
  running: '进行中',
  success: '已完成',
  failed: '失败',
  cancelled: '已取消',
}

interface Props {
  projectId: string
  datasetId: string | null
  job: DatasetJob | null
  setJob: (j: DatasetJob | null) => void
  summary: SubmissionSummary | null
  datasetName: string
  onStart: () => Promise<void>
  onBack: () => void
  starting: boolean
}

export function DatasetStepGenerate({
  projectId,
  datasetId,
  job,
  setJob,
  summary,
  datasetName,
  onStart,
  onBack,
  starting,
}: Props) {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [cancelledLocally, setCancelledLocally] = useState(false)

  const showCancelled = cancelledLocally || job?.status === 'cancelled'

  const applyJobUpdate = useCallback(
    (j: DatasetJob) => {
      setJob(j)
      if (j.status === 'cancelled') setCancelledLocally(true)
      if (j.status === 'running') setCancelledLocally(false)
    },
    [setJob],
  )

  const hydratedFromServerRef = useRef(false)

  useEffect(() => {
    hydratedFromServerRef.current = false
  }, [datasetId])

  useEffect(() => {
    if (!job?.id) return
    return jobHub.subscribe(channels.datasetJob(job.id), (j) => applyJobUpdate(j as DatasetJob))
  }, [job?.id, applyJobUpdate])

  useEffect(() => {
    if (!datasetId || hydratedFromServerRef.current || job) return
    hydratedFromServerRef.current = true
    void services.datasets.getJobForDataset(datasetId).then((j) => {
      if (j && ['running', 'success', 'cancelled', 'failed'].includes(j.status)) applyJobUpdate(j)
    })
  }, [datasetId, job, applyJobUpdate])

  useEffect(() => {
    if (job?.status !== 'running') return
    setCancelledLocally(false)
  }, [job?.id, job?.status])

  const progressStatus = (phaseStatus: JobPhaseStatus) => {
    if (showCancelled || phaseStatus === 'cancelled') return 'normal' as const
    if (phaseStatus === 'failed') return 'exception' as const
    if (phaseStatus === 'success') return 'success' as const
    return 'active' as const
  }

  const handleCancel = () => {
    if (!job) return
    setCancelledLocally(true)
    void services.datasets
      .cancelJob(job.id)
      .then((j) => {
        applyJobUpdate(j)
        message.success('任务已取消')
      })
      .catch((e) => {
        setCancelledLocally(false)
        message.error(e instanceof Error ? e.message : '取消失败')
      })
  }

  const cardTitle = showCancelled ? '步骤三：生成与查看结果（任务已取消）' : '步骤三：生成与查看结果'

  return (
    <Card
      className="panel-card"
      title={cardTitle}
      style={
        showCancelled
          ? { borderColor: 'rgba(245, 108, 120, 0.55)', boxShadow: '0 0 0 1px rgba(245, 108, 120, 0.2) inset' }
          : undefined
      }
    >
      {!job ? (
        <>
          <Card size="small" title="生成摘要">
            <p>数据集：{datasetName}</p>
            <p>案件：{projectId}</p>
            {summary ? (
              <>
                <p>预计图像：约 {summary.estimatedKeepImages} 张</p>
                <p>{summary.etaLabel}</p>
              </>
            ) : null}
          </Card>
          <Space style={{ marginTop: 16 }}>
            <Button onClick={onBack}>上一步</Button>
            <Button type="primary" loading={starting} onClick={() => void onStart()}>
              开始生成
            </Button>
          </Space>
        </>
      ) : (
        <>
          {showCancelled ? (
            <Result
              status="warning"
              title="任务已取消"
              subTitle="进度已冻结，不再推进。可返回修改方案，或重新开始生成。"
              style={{ padding: '12px 0 8px' }}
            />
          ) : (
            <p style={{ color: 'var(--text-secondary)' }}>
              处理过程中不展示三维重建，完成后可在数据集详情查看稀疏预览。
            </p>
          )}
          <p
            style={{
              marginBottom: 12,
              fontSize: 13,
              color: showCancelled ? 'var(--color-warning)' : 'var(--text-muted)',
            }}
          >
            任务状态：
            <Tag color={showCancelled ? 'default' : job.status === 'running' ? 'processing' : 'blue'}>
              {showCancelled ? '已取消' : phaseStatusLabel[job.status] ?? job.status}
            </Tag>
          </p>
          <div
            style={
              showCancelled
                ? { opacity: 0.5, pointerEvents: 'none', filter: 'grayscale(0.85)' }
                : undefined
            }
          >
            {job.phases.map((ph) => (
              <div key={ph.id} style={{ marginBottom: 12 }}>
                <Space>
                  <strong>{ph.label}</strong>
                  <Tag color={showCancelled || ph.status === 'cancelled' ? 'default' : undefined}>
                    {showCancelled && ph.status !== 'success' ? '已取消' : phaseStatusLabel[ph.status]}
                  </Tag>
                </Space>
                <Progress
                  percent={Math.round(ph.progress)}
                  status={progressStatus(ph.status)}
                  strokeColor={showCancelled ? '#71839f' : undefined}
                  trailColor={showCancelled ? 'rgba(113,131,159,0.35)' : undefined}
                  showInfo
                />
              </div>
            ))}
          </div>
          <Collapse
            items={[
              {
                key: 'log',
                label: '技术日志',
                children: (
                  <pre style={{ fontSize: 11, maxHeight: 160, overflow: 'auto' }}>
                    {showCancelled ? '任务已取消\n' : ''}
                    {job.userMessage ? `${job.userMessage}\n` : ''}
                    {job.phases.map((p) => `${p.label}: ${phaseStatusLabel[p.status]} ${p.progress}%`).join('\n')}
                  </pre>
                ),
              },
            ]}
          />
          <Space wrap style={{ marginTop: 16 }}>
            <Button onClick={onBack}>上一步</Button>
            {job.status === 'success' && !showCancelled && datasetId ? (
              <>
                <Button type="primary" onClick={() => navigate(`/datasets/${datasetId}?tab=result`)}>
                  查看三维结果
                </Button>
                <Button onClick={() => navigate(`/training/new?projectId=${projectId}&datasetId=${datasetId}`)}>
                  开始现场重建
                </Button>
              </>
            ) : null}
            {showCancelled ? (
              <Button
                type="primary"
                loading={starting}
                onClick={() => {
                  setCancelledLocally(false)
                  void onStart().catch((e) => {
                    message.error(e instanceof Error ? e.message : '重新生成失败')
                  })
                }}
              >
                重新开始生成
              </Button>
            ) : null}
            {job.status === 'failed' && !showCancelled ? (
              <Button
                onClick={() =>
                  void services.datasets.retryPhase(job.id, job.phases.find((p) => p.status === 'failed')?.id ?? 'ph-0')
                }
              >
                重试失败阶段
              </Button>
            ) : null}
            {job.status === 'running' && !showCancelled ? (
              <Button danger onClick={handleCancel}>
                取消任务
              </Button>
            ) : null}
          </Space>
        </>
      )}
    </Card>
  )
}