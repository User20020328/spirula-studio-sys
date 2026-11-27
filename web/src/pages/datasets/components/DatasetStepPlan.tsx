import { Alert, Button, Card, Checkbox, Collapse, InputNumber, Radio, Space, Tag } from 'antd'
import { INTERFERENCE_TARGET_OPTIONS } from '@/domain/interferenceTargets'
import type { InterferenceExcludeTarget } from '@/services/types'
import {
  PROCESSING_PRESET_META,
  type DatasetAdvancedOverrides,
  type InterferenceMode,
  type ProcessingPreset,
  type SubmissionSummary,
} from '@/domain/datasetPresets'

interface Props {
  preset: ProcessingPreset
  setPreset: (p: ProcessingPreset) => void
  interference: InterferenceMode
  setInterference: (m: InterferenceMode) => void
  excludeTargets: InterferenceExcludeTarget[]
  setExcludeTargets: (t: InterferenceExcludeTarget[]) => void
  summary: SubmissionSummary | null
  advanced: DatasetAdvancedOverrides
  setAdvanced: (a: DatasetAdvancedOverrides) => void
  onBack: () => void
  onNext: () => void
}

export function DatasetStepPlan({
  preset,
  setPreset,
  interference,
  setInterference,
  excludeTargets,
  setExcludeTargets,
  summary,
  advanced,
  setAdvanced,
  onBack,
  onNext,
}: Props) {
  return (
    <Card className="panel-card" title="步骤二：确认处理方案">
      <p style={{ color: 'var(--text-secondary)' }}>模糊与重复图像将自动保守筛选，原素材保持不变。</p>
      <Space direction="vertical" style={{ width: '100%', marginTop: 16 }} size="middle">
        {(Object.keys(PROCESSING_PRESET_META) as ProcessingPreset[]).map((key) => {
          const meta = PROCESSING_PRESET_META[key]
          return (
            <Card
              key={key}
              size="small"
              hoverable
              onClick={() => setPreset(key)}
              style={{
                borderColor: preset === key ? 'var(--color-primary)' : undefined,
                cursor: 'pointer',
              }}
            >
              <Space>
                <Radio checked={preset === key} />
                <div>
                  <strong>{meta.title}</strong>
                  {meta.recommended ? <Tag color="blue">推荐</Tag> : null}
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>{meta.description}</p>
                </div>
              </Space>
            </Card>
          )
        })}
      </Space>
      <Card size="small" title="是否排除画面中的干扰区域？" style={{ marginTop: 16 }}>
        <Radio.Group
          value={interference}
          onChange={(e) => {
            const v = e.target.value as InterferenceMode
            setInterference(v)
            if (v === 'none') setExcludeTargets([])
          }}
        >
          <Space direction="vertical">
            <Radio value="none">不处理，保留原始场景（默认）</Radio>
            <Radio value="exclude_objects">排除指定对象（不默认移除车辆/痕迹）</Radio>
          </Space>
        </Radio.Group>
        {interference === 'exclude_objects' ? (
          <>
            <p style={{ marginTop: 12, marginBottom: 8, fontSize: 13 }}>选择要排除的对象（可多选）：</p>
            <Checkbox.Group
              options={INTERFERENCE_TARGET_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              value={excludeTargets}
              onChange={(vals) => setExcludeTargets(vals as InterferenceExcludeTarget[])}
            />
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
              所选对象将作为分割提示提交至服务端处理。
            </p>
          </>
        ) : null}
        {interference !== 'none' ? (
          <Alert
            style={{ marginTop: 12 }}
            type="info"
            showIcon
            message="现场车辆、事故痕迹可能是重要对象；排除前请确认业务需求。"
          />
        ) : null}
      </Card>
      {summary ? (
        <Card size="small" title="提交前摘要" style={{ marginTop: 16 }}>
          <p>预计保留图像：约 {summary.estimatedKeepImages} 张（预计）</p>
          <p>处理后最长边：{summary.maxEdgePx}px</p>
          <p>干扰处理：{summary.interferenceLabel}</p>
          <p>耗时：{summary.etaLabel}</p>
        </Card>
      ) : null}
      <Collapse
        style={{ marginTop: 16 }}
        items={[
          {
            key: 'more',
            label: '更多设置',
            children: (
              <Space direction="vertical">
                <Radio.Group
                  value={advanced.frameMode ?? 'auto'}
                  onChange={(e) => setAdvanced({ ...advanced, frameMode: e.target.value })}
                >
                  <Radio value="auto">自动抽帧</Radio>
                  <Radio value="custom">自定义抽帧</Radio>
                </Radio.Group>
                {advanced.frameMode === 'custom' ? (
                  <InputNumber
                    addonBefore="目标间隔 (秒/帧)"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={advanced.customFps ? 1 / advanced.customFps : 0.5}
                    onChange={(v) => setAdvanced({ ...advanced, customFps: v ? 1 / v : 2 })}
                  />
                ) : null}
                <InputNumber
                  addonBefore="图像数量上限"
                  min={40}
                  max={1200}
                  value={advanced.maxImages ?? 360}
                  onChange={(v) => setAdvanced({ ...advanced, maxImages: v ?? undefined })}
                />
                <InputNumber
                  addonBefore="最长边 (px)"
                  min={720}
                  max={4096}
                  step={160}
                  value={advanced.maxEdgePx ?? 1600}
                  onChange={(v) => setAdvanced({ ...advanced, maxEdgePx: v ?? undefined })}
                />
              </Space>
            ),
          },
        ]}
      />
      <Space style={{ marginTop: 16 }}>
        <Button onClick={onBack}>上一步</Button>
        <Button
          type="primary"
          disabled={interference === 'exclude_objects' && excludeTargets.length === 0}
          onClick={onNext}
        >
          下一步：生成与查看结果
        </Button>
      </Space>
    </Card>
  )
}