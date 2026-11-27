import { Alert, Radio, Space, Tag } from 'antd'
import { TRAINING_ALGORITHM_OPTIONS, type TrainingAlgorithm } from '@/domain/trainingPresets'

export function TrainingAlgorithmPicker({
  value,
  onChange,
  recommended,
  recommendReason,
}: {
  value?: TrainingAlgorithm
  onChange?: (v: TrainingAlgorithm) => void
  recommended?: TrainingAlgorithm
  recommendReason?: string
}) {
  return (
    <div>
      <Radio.Group value={value} onChange={(e) => onChange?.(e.target.value)}>
        <Space direction="vertical">
          {TRAINING_ALGORITHM_OPTIONS.map((opt) => (
            <Radio key={opt.value} value={opt.value}>
              <Space>
                {opt.label}
                {recommended === opt.value ? <Tag color="cyan">推荐</Tag> : null}
              </Space>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginLeft: 24 }}>{opt.hint}</span>
            </Radio>
          ))}
        </Space>
      </Radio.Group>
      {recommendReason ? (
        <Alert type="info" showIcon message={recommendReason} style={{ marginTop: 12 }} />
      ) : null}
    </div>
  )
}
