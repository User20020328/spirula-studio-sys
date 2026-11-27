import { Button, Card, Col, Progress, Row, Table, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { services } from '@/services'
import { useAppStore } from '@/store/useAppStore'
import type { ModelAsset, Project, Report, ResourceStatus, TrainingTask } from '@/services/types'

export default function OverviewPage() {
  const navigate = useNavigate()
  const { currentProjectId } = useAppStore()
  const [projects, setProjects] = useState<Project[]>([])
  const [training, setTraining] = useState<TrainingTask[]>([])
  const [, setModels] = useState<ModelAsset[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [resource, setResource] = useState<ResourceStatus | null>(null)

  useEffect(() => {
    void Promise.all([
      services.projects.list(),
      services.training.list(),
      services.models.list(),
      services.reports.list(),
      services.resources.getStatus(),
    ]).then(([p, t, m, r, res]) => {
      setProjects(p)
      setTraining(t)
      setModels(m)
      setReports(r)
      setResource(res)
    })
  }, [])

  const running = training.filter((t) => t.status === 'running' || t.status === 'queued')
  const readyDatasets = projects.length

  return (
    <div>
      <PageHeader
        title="工作概览"
        description="汇总当前项目进度、运行中的任务与服务端资源。"
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="panel-card" title="项目数量">
            <Typography.Title level={2} style={{ margin: 0 }}>
              {projects.length}
            </Typography.Title>
            <Typography.Text type="secondary">与项目列表同步</Typography.Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="panel-card" title="运行中训练">
            <Typography.Title level={2} style={{ margin: 0 }}>
              {running.length}
            </Typography.Title>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="panel-card" title="可用数据集">
            <Typography.Title level={2} style={{ margin: 0 }}>
              {readyDatasets}
            </Typography.Title>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="panel-card" title="待完善报告">
            <Typography.Title level={2} style={{ margin: 0 }}>
              {reports.filter((r) => r.status === 'incomplete' || r.status === 'draft').length}
            </Typography.Title>
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={24} lg={16}>
          <Card className="panel-card" title="正在运行的任务">
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={running}
              columns={[
                { title: '任务', dataIndex: 'name' },
                {
                  title: '状态',
                  render: (_, r) => (
                    <StatusBadge code={r.status} tone={r.status === 'running' ? 'running' : 'queued'} />
                  ),
                },
                {
                  title: '进度',
                  render: (_, r) => `${Math.round((r.currentIteration / r.iterations) * 100)}%`,
                },
                {
                  title: '操作',
                  render: (_, r) => (
                    <Button type="link" onClick={() => navigate(`/training/${r.id}`)}>
                      查看
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
        <Col span={24} lg={8}>
          <Card className="panel-card" title="服务端资源">
            <Typography.Text type="secondary">最近一次采样</Typography.Text>
            {resource ? (
              <div style={{ marginTop: 12 }}>
                <div>GPU 利用率</div>
                <Progress percent={resource.gpuUtilization} status="active" />
                <div>
                  显存 {resource.vramUsedGb}/{resource.vramTotalGb} GB
                </div>
                <Progress percent={Math.round((resource.vramUsedGb / resource.vramTotalGb) * 100)} />
                <div>
                  存储 {resource.storageUsedTb}/{resource.storageTotalTb} TB
                </div>
                <Progress percent={Math.round((resource.storageUsedTb / resource.storageTotalTb) * 100)} />
              </div>
            ) : null}
          </Card>
        </Col>
      </Row>

      <Card className="panel-card" style={{ marginTop: 16 }} title="快捷入口">
        <Button type="primary" onClick={() => navigate('/projects')} style={{ marginRight: 8 }}>
          新建项目
        </Button>
        <Button onClick={() => navigate(`/datasets/new?projectId=${currentProjectId ?? ''}`)} style={{ marginRight: 8 }}>
          生成数据集
        </Button>
        <Button onClick={() => navigate('/training/new')} style={{ marginRight: 8 }}>
          创建训练
        </Button>
        <Button onClick={() => navigate('/models')} style={{ marginRight: 8 }}>
          打开模型
        </Button>
        <Button onClick={() => navigate('/reports/new')}>生成报告</Button>
      </Card>
    </div>
  )
}