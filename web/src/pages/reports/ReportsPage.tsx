import { Button, Modal, Select, Space, Table, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { REPORT_KIND_META } from '@/domain/reportTemplates'
import { mergeSlots } from '@/domain/projectReports'
import { services } from '@/services'
import type { Project, Report, ReportKind } from '@/services/types'

export default function ReportsPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [reports, setReports] = useState<Report[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string | undefined>(params.get('status') ?? undefined)
  const [kind, setKind] = useState<ReportKind | undefined>()
  const [projectFilter, setProjectFilter] = useState<string | undefined>(params.get('projectId') ?? undefined)

  const load = () => void services.reports.list().then(setReports)
  useEffect(() => {
    load()
    void services.projects.list().then(setProjects)
  }, [])

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (projectFilter && r.projectId !== projectFilter) return false
      if (kind && r.kind !== kind) return false
      if (status && r.status !== status) return false
      const q = search.trim()
      if (!q) return true
      return r.name.includes(q) || r.code.includes(q) || (r.fields.place ?? '').includes(q)
    })
  }, [reports, search, status, kind, projectFilter])

  return (
    <div>
      <PageHeader
        title="现场图与报告"
        extra={<Button type="primary" onClick={() => navigate('/reports/new')}>编制现场报告</Button>}
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder="案件"
          style={{ width: 200 }}
          value={projectFilter}
          onChange={setProjectFilter}
          options={projects.map((p) => ({ value: p.id, label: p.name }))}
        />
        <Select
          allowClear
          placeholder="报告类型"
          style={{ width: 180 }}
          value={kind}
          onChange={setKind}
          options={Object.entries(REPORT_KIND_META).map(([k, m]) => ({ value: k, label: m.title }))}
        />
        <Select
          allowClear
          placeholder="状态"
          style={{ width: 140 }}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'draft', label: '草稿' },
            { value: 'incomplete', label: '待完善' },
            { value: 'generating', label: '生成中' },
            { value: 'generated', label: '已生成' },
            { value: 'failed', label: '失败' },
          ]}
        />
        <Button
          onClick={() => {
            setSearch('')
            setStatus(undefined)
            setKind(undefined)
            setProjectFilter(undefined)
          }}
        >
          重置筛选
        </Button>
      </Space>
      <Table
        rowKey="id"
        dataSource={filtered}
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '编号', dataIndex: 'code' },
          { title: '类型', render: (_, r) => REPORT_KIND_META[r.kind].title },
          { title: '案件', render: (_, r) => projects.find((p) => p.id === r.projectId)?.name ?? r.projectId },
          { title: '主图', render: (_, r) => (r.mainImageAssetId ? <Tag>已设置</Tag> : <Tag>缺主图</Tag>) },
          {
            title: '状态',
            render: (_, r) => (
              <StatusBadge
                code={r.status}
                tone={
                  r.status === 'generated'
                    ? 'success'
                    : r.status === 'failed'
                      ? 'failed'
                      : r.status === 'generating'
                        ? 'running'
                        : 'draft'
                }
              />
            ),
          },
          { title: '更新', render: (_, r) => dayjs(r.updatedAt).format('YYYY-MM-DD HH:mm') },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <Button type="link" onClick={() => navigate(`/reports/${r.id}`)}>预览</Button>
                <Button type="link" onClick={() => navigate(`/reports/${r.id}/edit`)}>编辑</Button>
                <Button type="link" danger onClick={() => Modal.confirm({ title: '删除？', onOk: async () => { await services.reports.remove(r.id); load() } })}>删除</Button>
              </Space>
            ),
          },
        ]}
        onRow={(r) => ({
          onDoubleClick: () => {
            const slots = mergeSlots(r.projectId, reports)
            const slot = slots.find((s) => s.kind === r.kind)
            if (slot?.report) navigate(`/reports/${slot.report.id}/edit`)
          },
        })}
      />
    </div>
  )
}