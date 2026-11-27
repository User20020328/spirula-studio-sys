import { App, Button, Card, Col, Form, Input, Modal, Radio, Row, Select, Space, Table, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PermissionGate } from '@/components/auth/PermissionGate'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { services } from '@/services'
import { REPORT_KIND_META, REPORT_KIND_ORDER } from '@/domain/reportTemplates'
import type { Project, ReportKind } from '@/services/types'

type SummaryRow = Awaited<ReturnType<typeof services.projects.listWithSummary>>[number]

export default function ProjectsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [list, setList] = useState<Project[]>([])
  const [summaries, setSummaries] = useState<SummaryRow[]>([])
  const [view, setView] = useState<'card' | 'table'>('card')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'archived'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [form] = Form.useForm()

  const load = () => {
    void services.projects.list().then((rows) => setList([...rows]))
    void services.projects.listWithSummary().then((rows) => setSummaries([...rows]))
  }
  useEffect(() => { load() }, [])

  const summaryOf = (id: string) => summaries.find((s) => s.project.id === id)

  const filtered = useMemo(() => {
    return list.filter((p) => {
      if (status !== 'all' && p.status !== status) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      )
    })
  }, [list, search, status])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const save = async () => {
    const values = await form.validateFields()
    if (editing) {
      await services.projects.update(editing.id, values)
      message.success('项目已更新')
    } else {
      await services.projects.create(values)
      message.success('项目已创建')
    }
    setModalOpen(false)
    load()
  }

  const remove = async (p: Project) => {
    const impact = await services.projects.impact(p.id)
    Modal.confirm({
      title: '确认删除项目？',
      content: `将同时影响数据集 ${impact.datasets} 个、训练 ${impact.training} 个、模型 ${impact.models} 个、报告 ${impact.reports} 个。`,
      okType: 'danger',
      onOk: async () => {
        await services.projects.remove(p.id)
        message.success('已删除')
        load()
      },
    })
  }

  return (
    <div>
      <PageHeader
        title="项目管理"
        description="项目是业务归属单位，关联素材、数据集、训练、模型与报告。"
        extra={
          <PermissionGate permission="admin.settings">
            <Button type="primary" onClick={openCreate}>
              创建项目
            </Button>
          </PermissionGate>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search placeholder="搜索名称、编号、地点" onSearch={setSearch} allowClear style={{ width: 280 }} />
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 140 }}
          options={[
            { value: 'all', label: '全部状态' },
            { value: 'active', label: '进行中' },
            { value: 'archived', label: '已归档' },
          ]}
        />
        <Radio.Group value={view} onChange={(e) => setView(e.target.value)}>
          <Radio.Button value="card">卡片</Radio.Button>
          <Radio.Button value="table">表格</Radio.Button>
        </Radio.Group>
      </Space>

      {!filtered.length ? (
        <EmptyState description="没有匹配的项目" />
      ) : view === 'card' ? (
        <Row gutter={[16, 16]}>
          {filtered.map((p) => (
            <Col key={p.id} xs={24} md={12} xl={8}>
              <Card
                className="panel-card"
                hoverable
                title={p.name}
                extra={<Tag>{p.code}</Tag>}
                actions={[
                  <Button key="d" type="link" onClick={() => navigate(`/projects/${p.id}`)}>查看详情</Button>,
                  <Button key="e" type="link" onClick={() => { setEditing(p); form.setFieldsValue(p); setModalOpen(true) }}>编辑</Button>,
                  <Button key="a" type="link" onClick={() => void services.projects.archive(p.id).then(load)}>归档</Button>,
                ]}
              >
                <div>{p.location}</div>
                <div>模型 {summaryOf(p.id)?.modelCount ?? 0} · 报告 {summaryOf(p.id)?.reportsGeneratedCount ?? 0}/{REPORT_KIND_ORDER.length}</div>
                <Space size={4} wrap style={{ marginTop: 8 }}>
                  {REPORT_KIND_ORDER.map((k: ReportKind) => (
                    <Tag key={k} style={{ fontSize: 11 }}>
                      {REPORT_KIND_META[k].title}: {summaryOf(p.id)?.kindStatus[k] ?? 'not_created'}
                    </Tag>
                  ))}
                </Space>
                <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 8 }}>
                  更新 {dayjs(summaryOf(p.id)?.updatedAt ?? p.updatedAt).format('YYYY-MM-DD')}
                </div>
                <Button danger type="link" size="small" onClick={() => void remove(p)}>
                  删除
                </Button>
              </Card>
            </Col>
          ))}
        </Row>
      ) : (
        <Table
          rowKey="id"
          dataSource={filtered}
          columns={[
            { title: '名称', dataIndex: 'name' },
            { title: '编号', dataIndex: 'code' },
            { title: '地点', dataIndex: 'location' },
            { title: '状态', dataIndex: 'status' },
            { title: '模型', render: (_, r) => summaryOf(r.id)?.modelCount ?? 0 },
            { title: '报告', render: (_, r) => `${summaryOf(r.id)?.reportsGeneratedCount ?? 0}/${REPORT_KIND_ORDER.length}` },
            { title: '更新时间', render: (_, r) => dayjs(r.updatedAt).format('YYYY-MM-DD HH:mm') },
            {
              title: '操作',
              render: (_, r) => (
                <Space>
                  <Button type="link" onClick={() => navigate(`/projects/${r.id}`)}>详情</Button>
                  <Button type="link" onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true) }}>编辑</Button>
                </Space>
              ),
            },
          ]}
        />
      )}

      <Modal
        title={editing ? '编辑项目' : '新建项目'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={save}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="项目名称" rules={[{ required: true, message: '请输入项目名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="code" label="项目编号">
            <Input />
          </Form.Item>
          <Form.Item name="location" label="地点">
            <Input />
          </Form.Item>
          <Form.Item name="description" label="项目描述">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}