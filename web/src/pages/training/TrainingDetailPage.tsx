import { App, Button, Card, Col, Descriptions, Progress, Row, Space, Statistic, Tag } from 'antd'
import ReactECharts from 'echarts-for-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { LogViewer } from '@/components/common/LogViewer'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatTrainingConfigSummary, TRAINING_SPEED_PRESET_META } from '@/domain/trainingPresets'
import { services } from '@/services'
import type { TrainingCheckpoint, TrainingMetric, TrainingTask } from '@/services/types'

export default function TrainingDetailPage() {
  const { message } = App.useApp()
  const { taskId = '' } = useParams()
  const navigate = useNavigate()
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

  return (
    <div>
      <PageHeader
        title={task.name}
        breadcrumb={[{ title: '训练任务', href: '/training' }, { title: task.name }]}
        onBack={() => navigate('/training')}
        backTitle="返回训练任务"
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
          <Card className="panel-card" title="训练参数快照">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="方案">{TRAINING_SPEED_PRESET_META[task.speedPreset]?.title ?? task.speedPreset}</Descriptions.Item>
              <Descriptions.Item label="数据集">{task.datasetId}</Descriptions.Item>
              {task.datasetRevision != null ? (
                <Descriptions.Item label="数据集版本">rev {task.datasetRevision}</Descriptions.Item>
              ) : null}
              {summary.map((row) => (
                <Descriptions.Item key={row.label} label={row.label}>
                  {row.value}
                </Descriptions.Item>
              ))}
            </Descriptions>
            {task.configCustomized ? <Tag color="warning">创建时已自定义</Tag> : null}
            {task.status === 'failed' ? (
              <p style={{ fontSize: 12, marginTop: 8, color: 'var(--text-muted)' }}>失败任务保留配置与日志，可修改后重新提交。</p>
            ) : null}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="当前迭代预览">
            <div style={{ height: 220, background: 'linear-gradient(135deg,#0c172a,#3185ff33)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              迭代 {task.currentIteration} 渲染预览
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="指标">
            <Row gutter={8}>
              <Col span={12}><Statistic title="Loss" value={task.loss ?? '—'} /></Col>
              <Col span={12}><Statistic title="PSNR" value={task.psnr ?? '—'} /></Col>
              <Col span={12}><Statistic title="ETA(s)" value={task.etaSec ?? '—'} /></Col>
              <Col span={12}><Statistic title="耗时(s)" value={task.elapsedSec} /></Col>
            </Row>
          </Card>
        </Col>
      </Row>
      <Card className="panel-card" style={{ marginTop: 16 }} title="训练曲线">
        {chartOption ? (
          <ReactECharts ref={chartRef} option={chartOption} style={{ height: 280 }} opts={{ renderer: 'canvas' }} />
        ) : (
          <p>指标尚未生成，请等待训练迭代…</p>
        )}
      </Card>
      <Card className="panel-card" style={{ marginTop: 16 }} title="日志">
        <LogViewer lines={logs} />
      </Card>
      <Card className="panel-card" style={{ marginTop: 16 }} title="检查点">
        <ul>{checkpoints.map((c) => <li key={c.id}>{c.iteration} · {c.createdAt}</li>)}</ul>
      </Card>
      {task.status === 'completed' ? (
        <Space style={{ marginTop: 16 }}>
          <Button
            type="primary"
            onClick={() => {
              void services.models.getByTrainingTask(task.id).then((model) => {
                if (model) navigate(`/models/${model.id}/workbench`)
                else message.info('未找到关联模型')
              })
            }}
          >
            打开模型工作台
          </Button>
        </Space>
      ) : null}
    </div>
  )
}