import { App, Button, Card, Form, Select, Space } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { REPORT_KIND_META, REPORT_KIND_ORDER } from '@/domain/reportTemplates'
import { services } from '@/services'
import type { Project, ReportKind } from '@/services/types'

export default function ReportNewPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [projects, setProjects] = useState<Project[]>([])
  const [form] = Form.useForm()

  useEffect(() => {
    void services.projects.list().then(setProjects)
    const projectId = params.get('projectId')
    const kind = params.get('kind') as ReportKind | null
    if (projectId) form.setFieldValue('projectId', projectId)
    if (kind) form.setFieldValue('kind', kind)
    if (projectId && kind) {
      void services.reports.getByProjectAndKind(projectId, kind).then((existing) => {
        if (existing) {
          navigate(`/reports/${existing.id}/edit`, { replace: true })
        }
      })
    }
  }, [params, form, navigate])

  const start = async () => {
    const { projectId, kind } = await form.validateFields()
    const report = await services.reports.getOrCreate(projectId, kind)
    message.success('已进入报告编辑')
    navigate(`/reports/${report.id}/edit`)
  }

  return (
    <div>
      <PageHeader
        title="编制现场报告"
        description="可选现场记录图或现场实景记录图；每个事故至少一种，同案件同类型仅一份。"
      />
      <Card className="panel-card" style={{ maxWidth: 520 }}>
        <Form form={form} layout="vertical">
          <Form.Item name="projectId" label="案件" rules={[{ required: true }]}>
            <Select options={projects.map((p) => ({ value: p.id, label: p.name }))} />
          </Form.Item>
          <Form.Item name="kind" label="报告类型" rules={[{ required: true, message: '请选择报告类型' }]}>
            <Select
              options={REPORT_KIND_ORDER.map((k) => ({
                value: k,
                label: `${REPORT_KIND_META[k].title} — ${REPORT_KIND_META[k].purpose}`,
              }))}
            />
          </Form.Item>
        </Form>
        <Space>
          <Button type="primary" onClick={() => void start()}>
            继续
          </Button>
          <Button onClick={() => navigate('/reports')}>取消</Button>
        </Space>
      </Card>
    </div>
  )
}