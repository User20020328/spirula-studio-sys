import { Button, Space, Tag } from 'antd'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { CASE_COPY } from '@/domain/caseCopy'
import { CaseAssetUploadPanel } from '@/pages/overview/components/CaseAssetUploadPanel'
import { CaseRebuildPanel } from '@/pages/overview/components/CaseRebuildPanel'
import type {
  AlarmRecord,
  CaseSignatureRecord,
  Dataset,
  ModelAsset,
  Project,
  Report,
  SourceAsset,
  TrainingTask,
  WorkflowStepKey,
} from '@/services/types'

export function QuickSurveyWorkbench({
  step,
  project,
  activeAlarm,
  assets,
  datasets,
  training,
  models,
  reports,
  signatures,
  fromBack,
  actor,
  stepActions,
  onReload,
  onConfirmCollection,
  onOpenDrawing,
  onOpenSign,
}: {
  step: WorkflowStepKey
  project: Project | null
  activeAlarm: AlarmRecord | null
  assets: SourceAsset[]
  datasets: Dataset[]
  training: TrainingTask[]
  models: ModelAsset[]
  reports: Report[]
  signatures: CaseSignatureRecord[]
  fromBack: string
  actor: string
  stepActions: React.ReactNode
  onReload: () => void
  onConfirmCollection: () => void
  onOpenDrawing: () => void
  onOpenSign: () => void
}) {
  const navigate = useNavigate()

  if (!project && !activeAlarm) {
    return (
      <div className="qs-panel">
        <h3 className="qs-panel-title">开始办理</h3>
        <div className="qs-empty">
          <p style={{ marginTop: 0 }}>{CASE_COPY.alarmNotConnected}</p>
          <p>{CASE_COPY.noPendingAlarm}。请登记演示警情、确认建案，或在上方选择已有案件继续办理。</p>
          <p style={{ marginBottom: 0 }}>打开本页不会自动创建案件，也不会产生虚假统计。</p>
        </div>
        <div style={{ marginTop: 12 }}>{stepActions}</div>
      </div>
    )
  }

  if (!project && activeAlarm) {
    return (
      <div className="qs-panel">
        <h3 className="qs-panel-title">待确认警情</h3>
        <ul className="qs-list">
          <li>
            <span>来源系统</span>
            <strong>{activeAlarm.sourceSystem}</strong>
            {activeAlarm.isDemo ? <Tag color="orange">演示</Tag> : null}
          </li>
          <li>
            <span>接收时间</span>
            <span>{dayjs(activeAlarm.receivedAt).format('YYYY-MM-DD HH:mm')}</span>
          </li>
          <li>
            <span>事故时间</span>
            <span>
              {activeAlarm.accidentTime
                ? dayjs(activeAlarm.accidentTime).format('YYYY-MM-DD HH:mm')
                : CASE_COPY.notFilled}
            </span>
          </li>
          <li>
            <span>地点</span>
            <span>{activeAlarm.place || CASE_COPY.notFilled}</span>
          </li>
          <li>
            <span>描述</span>
            <span>{activeAlarm.description || CASE_COPY.notFilled}</span>
          </li>
        </ul>
        <p className="qs-hint" style={{ marginTop: 10 }}>
          确认前不会创建正式案件。请核对信息后点击「确认并创建案件」。
        </p>
        <div style={{ marginTop: 12 }}>{stepActions}</div>
      </div>
    )
  }

  if (!project) return null

  const videos = assets.filter((a) => a.type === 'video').length
  const images = assets.filter((a) => a.type === 'image').length
  const uploading = assets.filter((a) => a.status === 'uploading' || a.status === 'pending').length
  const failed = assets.filter((a) => a.status === 'failed').length
  const latestAsset = [...assets].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const logs = (project.handlingLog ?? []).slice(0, 8)

  return (
    <>
      <div className="qs-panel">
        <h3 className="qs-panel-title">当前节点操作</h3>
        <div className="qs-actions-row">{stepActions}</div>
        {step === 'collect' ? (
          <CaseAssetUploadPanel
            projectId={project.id}
            assets={assets}
            onChanged={onReload}
            showConfirmCollection
            collectionConfirmed={Boolean(project.collectionConfirmedAt)}
            onConfirmCollection={onConfirmCollection}
          />
        ) : null}
        {step === 'rebuild' ? (
          <CaseRebuildPanel
            projectId={project.id}
            projectName={project.name}
            assets={assets}
            datasets={datasets}
            training={training}
            models={models}
            fromBack={fromBack}
            onChanged={onReload}
          />
        ) : null}
        {step === 'drawing' ? (
          <div>
            <Button type="primary" onClick={onOpenDrawing}>
              选择报告类型并进入编辑
            </Button>
            <Space wrap style={{ marginTop: 10 }}>
              {reports.map((r) => (
                <Button
                  key={r.id}
                  onClick={() =>
                    navigate(`/reports/${r.id}/edit?from=${encodeURIComponent(fromBack)}`)
                  }
                >
                  打开{r.kind === 'record' ? '现场记录图' : '现场实景记录图'}
                </Button>
              ))}
            </Space>
            {!reports.length ? (
              <div className="qs-empty" style={{ marginTop: 10 }}>
                本案尚无报告。请选择类型后创建并进入编辑（同类型不会重复创建）。
              </div>
            ) : null}
          </div>
        ) : null}
        {step === 'sign' ? (
          <div>
            <Button type="primary" disabled={!reports.length} onClick={onOpenSign}>
              进入签名
            </Button>
            <p className="qs-hint" style={{ marginTop: 8 }}>
              {CASE_COPY.signatureDisclaimer} 当前签名记录 {signatures.length} 条。
            </p>
          </div>
        ) : null}
      </div>

      {step !== 'collect' && step !== 'rebuild' ? (
        <div className="qs-panel">
          <h3 className="qs-panel-title">现场资料概览</h3>
          <div className="qs-panel-grid">
            <div className="qs-stat">
              <div className="qs-stat-label">视频</div>
              <div className="qs-stat-value">{videos}</div>
            </div>
            <div className="qs-stat">
              <div className="qs-stat-label">图片</div>
              <div className="qs-stat-value">{images}</div>
            </div>
            <div className="qs-stat">
              <div className="qs-stat-label">上传中 / 失败</div>
              <div className="qs-stat-value">
                {uploading} / {failed}
              </div>
            </div>
            <div className="qs-stat">
              <div className="qs-stat-label">最近上传</div>
              <div className="qs-stat-value" style={{ fontSize: 14 }}>
                {latestAsset ? dayjs(latestAsset.createdAt).format('MM-DD HH:mm') : '—'}
              </div>
              <div className="qs-stat-sub">可用资料 {assets.filter((a) => a.status === 'done').length}</div>
            </div>
          </div>
          {!assets.length ? (
            <div className="qs-empty" style={{ marginTop: 10 }}>
              尚无现场资料。可在「现场采集」节点上传。
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="qs-panel">
        <h3 className="qs-panel-title">任务进度</h3>
        {!datasets.length && !training.length ? (
          <div className="qs-empty">暂无资料处理或三维重建任务。</div>
        ) : (
          <ul className="qs-list">
            {datasets
              .filter((d) => d.status === 'processing' || d.status === 'failed' || d.status === 'ready')
              .slice(0, 4)
              .map((d) => (
                <li key={d.id}>
                  <span>数据集 · {d.name}</span>
                  <Tag
                    color={
                      d.status === 'ready' ? 'success' : d.status === 'failed' ? 'error' : 'processing'
                    }
                  >
                    {d.status === 'ready' ? '已就绪' : d.status === 'failed' ? '失败' : '处理中'}
                  </Tag>
                  <span className="qs-muted">{dayjs(d.updatedAt).format('MM-DD HH:mm')}</span>
                </li>
              ))}
            {training.slice(0, 4).map((t) => (
              <li key={t.id}>
                <span>三维重建 · {t.name}</span>
                <Tag
                  color={
                    t.status === 'completed'
                      ? 'success'
                      : t.status === 'failed'
                        ? 'error'
                        : 'processing'
                  }
                >
                  {t.status === 'completed'
                    ? '已完成'
                    : t.status === 'failed'
                      ? '失败'
                      : t.status === 'running'
                        ? '进行中'
                        : t.status}
                </Tag>
                <span className="qs-muted">
                  {t.currentIteration}/{t.iterations}
                </span>
                <Button
                  type="link"
                  size="small"
                  onClick={() => navigate(`/training/${t.id}?from=${encodeURIComponent(fromBack)}`)}
                >
                  查看
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="qs-panel">
        <h3 className="qs-panel-title">最近办理记录</h3>
        {!logs.length ? (
          <div className="qs-empty">暂无办理记录。</div>
        ) : (
          <ul className="qs-list">
            {logs.map((l, i) => (
              <li key={`${l.at}-${i}`}>
                <span>{dayjs(l.at).format('YYYY-MM-DD HH:mm')}</span>
                <span>{l.by || actor}</span>
                <span>{l.action}</span>
                {l.detail ? <span className="qs-muted">{l.detail}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="qs-panel">
        <h3 className="qs-panel-title">成果入口</h3>
        <Space wrap>
          {datasets.filter((d) => d.status === 'ready').map((d) => (
            <Button
              key={d.id}
              onClick={() => navigate(`/datasets/${d.id}?from=${encodeURIComponent(fromBack)}`)}
            >
              数据集 · {d.name}
            </Button>
          ))}
          {models.map((m) => (
            <Button
              key={m.id}
              type="primary"
              onClick={() =>
                navigate(`/models/${m.id}/workbench?from=${encodeURIComponent(fromBack)}`)
              }
            >
              三维模型 · {m.name}
            </Button>
          ))}
          {reports.map((r) => (
            <Button
              key={r.id}
              onClick={() => navigate(`/reports/${r.id}/edit?from=${encodeURIComponent(fromBack)}`)}
            >
              {r.kind === 'record' ? '现场记录图' : '实景记录图'}
            </Button>
          ))}
          {signatures.length ? <Tag>签名文件 {signatures.length}</Tag> : null}
          {!datasets.some((d) => d.status === 'ready') && !models.length && !reports.length ? (
            <span className="qs-hint">尚无成果。请按流程完成采集、重建或绘图。</span>
          ) : null}
        </Space>
      </div>
    </>
  )
}
