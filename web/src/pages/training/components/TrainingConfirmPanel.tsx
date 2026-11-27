import { Descriptions, Tag } from 'antd'
import type { Dataset } from '@/services/types'
import {
  formatTrainingConfigSummary,
  TRAINING_SPEED_PRESET_META,
  type TrainingConfigSnapshot,
  type TrainingSpeedPreset,
  trainResolutionLabel,
} from '@/domain/trainingPresets'

export function TrainingConfirmPanel({
  projectName,
  dataset,
  speedPreset,
  snapshot,
  gpuFreePct,
  vramFreeGb,
  configCustomized,
}: {
  projectName?: string
  dataset?: Dataset | null
  speedPreset: TrainingSpeedPreset
  snapshot: TrainingConfigSnapshot
  gpuFreePct?: number
  vramFreeGb?: number
  configCustomized?: boolean
}) {
  const summary = formatTrainingConfigSummary(snapshot)
  return (
    <div>
      <Descriptions column={1} size="small" bordered>
        <Descriptions.Item label="项目">{projectName ?? '—'}</Descriptions.Item>
        <Descriptions.Item label="数据集">
          {dataset?.name ?? '—'}
          {dataset?.imageCount != null ? ` · ${dataset.imageCount} 张` : ''}
        </Descriptions.Item>
        <Descriptions.Item label="方案">{TRAINING_SPEED_PRESET_META[speedPreset].title}</Descriptions.Item>
        {summary.map((row) => (
          <Descriptions.Item key={row.label} label={row.label}>
            {row.value}
          </Descriptions.Item>
        ))}
        <Descriptions.Item label="训练分辨率">{trainResolutionLabel(snapshot.train_resolution_divisor)}</Descriptions.Item>
      </Descriptions>
      {configCustomized ? <Tag color="warning" style={{ marginTop: 8 }}>已自定义参数</Tag> : null}
      <p style={{ fontSize: 12, marginTop: 12, color: 'var(--text-muted)' }}>
        GPU 空闲约 {gpuFreePct != null ? `${gpuFreePct}%` : '—'} · 可用显存约 {vramFreeGb != null ? `${vramFreeGb.toFixed(1)} GB` : '—'}{' '}
        <Tag>预计</Tag>
      </p>
      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        耗时与显存：任务开始后将由服务端更新实际估算。
      </p>
    </div>
  )
}