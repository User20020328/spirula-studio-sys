import { Button, Card, Progress, Space, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { REPORT_KIND_META } from '@/domain/reportTemplates'
import type { ProjectReportSlot } from '@/domain/projectReports'
import { canExport } from '@/domain/projectReports'
import { services } from '@/services'

interface Props {
  slot: ProjectReportSlot
  projectId: string
}

const statusLabel: Record<string, string> = {
  not_created: '未生成',
  draft: '草稿',
  incomplete: '待完善',
  generating: '生成中',
  generated: '已生成',
  failed: '生成失败',
}

export function ProjectReportSlotCard({ slot, projectId }: Props) {
  const navigate = useNavigate()
  const { kind, report, displayStatus } = slot
  const meta = REPORT_KIND_META[kind]

  const openGenerate = async () => {
    const r = await services.reports.getOrCreate(projectId, kind)
    navigate(`/reports/${r.id}/edit`)
  }

  const primaryAction = () => {
    if (!report || displayStatus === 'not_created') return openGenerate()
    if (displayStatus === 'draft' || displayStatus === 'incomplete' || displayStatus === 'failed') {
      navigate(`/reports/${report.id}/edit`)
      return
    }
    if (displayStatus === 'generated') navigate(`/reports/${report.id}`)
    else navigate(`/reports/${report.id}/edit`)
  }

  const actionLabel =
    !report || displayStatus === 'not_created'
      ? '生成报告'
      : displayStatus === 'generated'
        ? '预览报告'
        : displayStatus === 'generating'
          ? '查看进度'
          : '继续编辑'

  return (
    <Card className="panel-card" style={{ height: '100%' }}>
      <Typography.Text strong>{meta.title}</Typography.Text>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>{meta.purpose}</div>
      <div
        style={{
          height: 120,
          background: '#fff',
          borderRadius: 6,
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#333',
          marginBottom: 12,
        }}
      >
        {report?.mainImageAssetId ? '主图已设置' : '模板示意 / 未设置主图'}
      </div>
      <Space wrap style={{ marginBottom: 8 }}>
        <Tag>{statusLabel[displayStatus] ?? displayStatus}</Tag>
        {report?.code ? <Tag>{report.code}</Tag> : null}
      </Space>
      {report ? (
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          更新 {dayjs(report.updatedAt).format('YYYY-MM-DD HH:mm')}
        </div>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>尚未创建此类型报告</div>
      )}
      {displayStatus === 'generating' ? <Progress percent={60} size="small" status="active" /> : null}
      {report?.generateError ? <Typography.Text type="danger">{report.generateError}</Typography.Text> : null}
      <Space style={{ marginTop: 12 }} wrap>
        <Button type="primary" onClick={() => void primaryAction()} disabled={displayStatus === 'generating'}>
          {actionLabel}
        </Button>
        {report && displayStatus !== 'not_created' ? (
          <Button onClick={() => navigate(`/reports/${report.id}/edit`)}>编辑</Button>
        ) : null}
        {report && displayStatus === 'generated' ? (
          <Button onClick={() => window.print()} disabled={!canExport(report)}>
            打印 / PDF
          </Button>
        ) : null}
        {report && displayStatus === 'generated' ? (
          <Button onClick={() => void services.reports.regenerate(report.id)}>重新生成</Button>
        ) : null}
        {report && displayStatus === 'failed' ? (
          <Button onClick={() => void services.reports.regenerate(report.id)}>重试</Button>
        ) : null}
      </Space>
    </Card>
  )
}