import { Button, Card, Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import type { ModelAsset, Project, Report, ScreenshotAsset } from '@/services/types'
import { REPORT_KIND_META } from '@/domain/reportTemplates'

interface Props {
  report: Report
  project?: Project | null
  model?: ModelAsset | null
  screenshot?: ScreenshotAsset | null
}

export function ReportSourcePanel({ report, project, model, screenshot }: Props) {
  const navigate = useNavigate()
  const hasModel = Boolean(report.sourceModelId && model)

  return (
    <Card className="panel-card no-print" title="来源资料" size="small">
      <p>
        项目：{project?.name ?? report.projectId}{' '}
        <Button type="link" size="small" onClick={() => navigate(`/projects/${report.projectId}?tab=reports`)}>
          返回项目报告
        </Button>
      </p>
      <p>报告类型：{REPORT_KIND_META[report.kind].title}</p>
      <p>主图：{report.mainImageAssetId ? screenshot?.name ?? report.mainImageAssetId : '未设置'}</p>
      {hasModel ? (
        <>
          <p>
            模型：{model!.name} · 版本 {report.sourceModelVersionId ?? '—'}
          </p>
          <p>截图时间：{screenshot?.createdAt ?? '—'}</p>
          <p>
            标定：
            <Tag>{screenshot?.calibrationState === 'calibrated' ? '已标定' : '未标定'}</Tag>
          </p>
          <Button
            type="primary"
            size="small"
            onClick={() =>
              navigate(
                `/models/${report.sourceModelId}/workbench?mode=view&reportId=${report.id}&modelVersionId=${report.sourceModelVersionId ?? ''}&returnTo=${encodeURIComponent(`/reports/${report.id}/edit`)}`,
              )
            }
          >
            查看来源模型
          </Button>
          <Button
            size="small"
            style={{ marginLeft: 8 }}
            onClick={() =>
              navigate(
                `/models/${report.sourceModelId}/workbench?mode=edit&reportId=${report.id}&returnTo=${encodeURIComponent(`/reports/${report.id}/edit`)}`,
              )
            }
          >
            修改测量
          </Button>
        </>
      ) : (
        <Tag>无模型来源 {report.sourceIncomplete ? '· 来源信息不完整' : ''}</Tag>
      )}
      {!screenshot?.cameraSnapshot ? (
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>未保存相机快照，打开模型时无法自动恢复视角。</p>
      ) : null}
    </Card>
  )
}