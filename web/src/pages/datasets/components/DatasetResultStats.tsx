import { Alert, Card, Tag } from 'antd'
import type { Dataset, DatasetGenerationResult } from '@/services/types'

const qualityMeta: Record<DatasetGenerationResult['quality'], { label: string; color: string }> = {
  trainable: { label: '可用于训练', color: 'success' },
  review: { label: '建议检查', color: 'warning' },
  failed: { label: '重建未完成', color: 'error' },
}

export function DatasetResultStats({ dataset }: { dataset: Dataset }) {
  const r = dataset.result
  if (!r) {
    return <Card size="small">处理结果尚未生成</Card>
  }
  const q = qualityMeta[r.quality]
  return (
    <Card className="panel-card" title="结果统计" size="small">
      <Tag color={q.color}>{q.label}</Tag>
      <dl style={{ marginTop: 12, fontSize: 13 }}>
        <dt>输入 / 保留</dt>
        <dd>
          {r.inputImages} → {r.keptImages}（排除 {r.excludedImages}）
        </dd>
        <dt>注册位姿 / 内参模型</dt>
        <dd>
          {r.registeredImages} 张已注册 · 内参模型 {r.intrinsicModelCount}
        </dd>
        <dt>稀疏点 / 连通区域</dt>
        <dd>
          {r.sparsePointCount.toLocaleString()} 点 · {r.connectedComponents} 组
        </dd>
        <dt>总耗时</dt>
        <dd>{Math.round(r.totalDurationSec / 60)} 分钟</dd>
        <dt>掩码</dt>
        <dd>{dataset.maskStatus === 'none' ? '未启用' : '已启用'}</dd>
      </dl>
      {r.warnings.map((w) => (
        <Alert key={w} type="warning" message={w} style={{ marginTop: 8 }} showIcon />
      ))}
      {r.excludeReasons ? (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
          排除原因：{Object.entries(r.excludeReasons)
            .map(([k, v]) => `${k} ${v}`)
            .join('、')}
        </p>
      ) : null}
    </Card>
  )
}