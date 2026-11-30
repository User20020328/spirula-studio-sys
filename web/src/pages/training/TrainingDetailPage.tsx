import { App, Button, Card, Col, Descriptions, Progress, Row, Space, Statistic, Tag } from 'antd'
import ReactECharts from 'echarts-for-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { LogViewer } from '@/components/common/LogViewer'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatTrainingConfigSummary, TRAINING_SPEED_PRESET_META } from '@/domain/trainingPresets'
import { services } from '@/services'
import type { TrainingCheckpoint, TrainingMetric, TrainingTask } from '@/services/types'
import { resolveQuickSurveyReturn } from '@/utils/quickSurveyReturn'

export default function TrainingDetailPage() {
  const { message } = App.useApp()
  const { taskId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [task, setTask] = useState<TrainingTask | null>(null)
  const [metrics, setMetrics] = useState<TrainingMetric[]>([])
  const [checkpoints, setCheckpoints] = useState<TrainingCheckpoint[]>([])
  const chartRef = useRef<ReactECharts>(null)

  useEffect(() => {
    if (!taskId) return
    void services.training.get(taskId).then(setTask)
    void services.training.metrics(taskId).then(setMetrics)
    void services.training.checkpoints(taskId).then(setCheckpoints)
    return services.training.subscribe(taskId, (t) => {
      setTask(t)
      void services.training.metrics(taskId).then(setMetrics)
    })
  }, [taskId])

  useEffect(() => {
    const onResize = () => chartRef.current?.getEchartsInstance().resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chartRef.current?.getEchartsInstance().dispose()
    }
  }, [])

  const chartOption = useMemo(() => {
    if (!metrics.length) return null
    return {
      backgroundColor: 'transparent',
      textStyle: { color: '#9AABC5' },
      legend: { data: ['Loss', 'PSNR', 'SSIM'], textStyle: { color: '#9AABC5' } },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: metrics.map((m) => m.iteration) },
      yAxis: { type: 'value' },
      series: [
        { name: 'Loss', type: 'line', data: metrics.map((m) => m.loss), smooth: true },
        { name: 'PSNR', type: 'line', data: metrics.map((m) => m.psnr), smooth: true },
        { name: 'SSIM', type: 'line', data: metrics.map((m) => m.ssim), smooth: true },
      ],
    }
  }, [metrics])

  const logs = useMemo(() => {
    if (!task) return []
    return [
      `[INFO] 任务 ${task.name} 状态 ${task.status}`,
      `[INFO] 当前迭代 ${task.currentIteration}/${task.iterations}`,
      task.loss != null ? `[INFO] loss=${task.loss.toFixed(4)}` : '[INFO] 等待指标…',
      `[INFO] 指标曲线随训练迭代更新`,
    ]
  }, [task])

  if (!task) return null

  const progress = Math.round((task.currentIteration / task.iterations) * 100)
  const snap = task.configSnapshot
  const summary = snap ? formatTrainingConfigSummary(snap) : []

  const fromParam = searchParams.get('from')
  const returnHref = resolveQuickSurveyReturn({
    from: fromParam,
    projectId: task.projectId,
    step: 'rebuild',
  })
  const backToQuickSurvey = Boolean(fromParam?.includes('/quick-survey'))

  return (
    <div>
      <PageHeader
        title={task.name}
        breadcrumb={
          backToQuickSurvey
            ? [
                { title: '事故快勘', href: returnHref },
                { title: '三维重建' },
                { title: task.name },
              ]
            : [{ title: '三维重建', href: '/training' }, { title: task.name }]
        }
        onBack={() => navigate(backToQuickSurvey ? returnHref : '/training')}
        backTitle={backToQuickSurvey ? '返回事故快勘' : '返回重建列表'}
        extra={
          <Space>
            <StatusBadge
              code={task.status}
              tone={
                task.status === 'running'
                  ? 'running'
                  : task.status === 'completed'
                    ? 'success'
                    : task.status === 'failed'
                      ? 'failed'
                      : task.status === 'paused'
                        ? 'paused'
                        : 'queued'
              }
            />
            {task.status === 'running' ? <Button danger onClick={() => void services.training.stop(task.id)}>停止</Button> : null}
            {task.status === 'failed' ? (
              <Button onClick={() => navigate(`/training/new?copyFrom=${task.id}`)}>复制配置新建</Button>
            ) : null}
          </Space>
        }
      />
      <Progress percent={progress} status={task.status === 'failed' ? 'exception' : 'active'} />
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="重建概况">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="重建方案">{TRAINING_SPEED_PRESET_META[task.speedPreset]?.title ?? task.speedPreset}</Descriptions.Item>
              <Descriptions.Item label="现场资料">{task.datasetId}</Descriptions.Item>
              <Descriptions.Item label="当前阶段">
                {task.status === 'completed' ? '已完成' : task.status === 'failed' ? '失败' : `处理中 ${task.currentIteration}/${task.iterations}`}
              </Descriptions.Item>
              <Descriptions.Item label="预计剩余">{task.etaSec != null ? `${task.etaSec}s` : '—'}</Descriptions.Item>
            </Descriptions>
            {task.status === 'failed' ? (
              <p style={{ fontSize: 12, marginTop: 8, color: 'var(--text-muted)' }}>失败任务保留配置与日志，可修改后重新提交。</p>
            ) : null}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="处理预览">
            <div style={{ height: 220, background: 'linear-gradient(135deg,#0c172a,#3185ff33)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              进度预览（迭代 {task.currentIteration}）
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="成果入口">
            {task.status === 'completed' ? (
              <Button
                type="primary"
                block
                onClick={() => {
                  void services.models.getByTrainingTask(task.id).then((model) => {
                    if (model) navigate(`/models/${model.id}/workbench`)
                    else message.info('未找到关联三维成果')
                  })
                }}
              >
                查看三维现场
              </Button>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>完成后可在此打开三维现场。本进度来自服务端重建任务，不代表事故鉴定结论。</p>
            )}
            <Row gutter={8} style={{ marginTop: 12 }}>
              <Col span={12}><Statistic title="耗时(s)" value={task.elapsedSec} /></Col>
              <Col span={12}><Statistic title="进度%" value={progress} /></Col>
            </Row>
          </Card>
        </Col>
      </Row>
      <Card className="panel-card" style={{ marginTop: 16 }} title="处理详情（技术）">
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>以下为重建任务技术细节：训练迭代、算法指标、检查点等。</p>
        <Descriptions column={2} size="small" style={{ marginBottom: 12 }}>
          {task.datasetRevision != null ? (
            <Descriptions.Item label="数据集版本">rev {task.datasetRevision}</Descriptions.Item>
          ) : null}
          {summary.map((row) => (
            <Descriptions.Item key={row.label} label={row.label}>
              {row.value}
            </Descriptions.Item>
          ))}
          <Descriptions.Item label="Loss">{task.loss ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="PSNR">{task.psnr ?? '—'}</Descriptions.Item>
        </Descriptions>
        {task.configCustomized ? <Tag color="warning">创建时已自定义</Tag> : null}
        {chartOption ? (
          <ReactECharts ref={chartRef} option={chartOption} style={{ height: 240 }} opts={{ renderer: 'canvas' }} />
        ) : (
          <p>指标曲线尚未生成…</p>
        )}
        <div style={{ marginTop: 12 }}>
          <strong>日志</strong>
          <LogViewer lines={logs} />
        </div>
        <div style={{ marginTop: 12 }}>
          <strong>检查点</strong>
          <ul>{checkpoints.map((c) => <li key={c.id}>{c.iteration} · {c.createdAt}</li>)}</ul>
        </div>
      </Card>
    </div>
  )
}