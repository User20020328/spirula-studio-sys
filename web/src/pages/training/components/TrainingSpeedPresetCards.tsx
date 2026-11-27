import { Card, Col, Row, Tag } from 'antd'
import { TRAINING_SPEED_PRESET_META, type TrainingSpeedPreset } from '@/domain/trainingPresets'

export function TrainingSpeedPresetCards({
  value,
  onChange,
}: {
  value: TrainingSpeedPreset
  onChange: (v: TrainingSpeedPreset) => void
}) {
  return (
    <Row gutter={[12, 12]}>
      {(Object.keys(TRAINING_SPEED_PRESET_META) as TrainingSpeedPreset[]).map((key) => {
        const meta = TRAINING_SPEED_PRESET_META[key]
        const selected = value === key
        return (
          <Col xs={24} md={8} key={key}>
            <Card
              size="small"
              hoverable
              onClick={() => onChange(key)}
              style={{
                borderColor: selected ? 'var(--color-primary)' : undefined,
                background: selected ? 'rgba(49,133,255,0.08)' : undefined,
                cursor: 'pointer',
              }}
            >
              <strong style={{ display: 'block', marginBottom: 6 }}>
                {meta.title}
                {meta.recommended ? <Tag color="blue" style={{ marginLeft: 8 }}>默认</Tag> : null}
              </strong>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 0 }}>{meta.description}</p>
            </Card>
          </Col>
        )
      })}
    </Row>
  )
}
