import { App, Button, Card, Col, DatePicker, Form, Input, Modal, Radio, Row, Select, Space, Table, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PermissionGate } from '@/components/auth/PermissionGate'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { CASE_COPY, caseStatusLabel, displayOrUnfilled } from '@/domain/caseCopy'
import { REPORT_KIND_META, REPORT_KIND_ORDER } from '@/domain/reportTemplates'
import { services } from '@/services'
import type { Project, ReportKind } from '@/services/types'

type SummaryRow = Awaited<ReturnType<typeof services.projects.listWithSummary>>[number]

export default function ProjectsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [list, setList] = useState<Project[]>([])
  const [summaries, setSummaries] = useState<SummaryRow[]>([])
  const [view, setView] = useState<'card' | 'table'>('table')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'archived'>('all')
  const [assigneeFilter, setAssigneeFilter] = useState<string | undefined>()
  const [accidentRange, setAccidentRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [form] = Form.useForm()

  const load = () => {
    void services.projects.list().then((rows) => setList([...rows]))
    void services.projects.listWithSummary().then((rows) => setSummaries([...rows]))
  }
  useEffect(() => {
    load()
  }, [])

  const summaryOf = (id: string) => summaries.find((s) => s.project.id === id)

  const assigneeOptions = useMemo(() => {
    const names = [...new Set(list.map((p) => p.assigneeName?.trim()).filter(Boolean) as string[])]
    return names.map((n) => ({ value: n, label: n }))
  }, [list])

  const filtered = useMemo(() => {
    return list.filter((p) => {
      if (status !== 'all' && p.status !== status) return false
      if (assigneeFilter && p.assigneeName !== assigneeFilter) return false
      if (accidentRange) {
        if (!p.accidentOccurredAt) return false
        const t = dayjs(p.accidentOccurredAt)
        if (t.isBefore(accidentRange[0].startOf('day')) || t.isAfter(accidentRange[1].endOf('day'))) return false
      }
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      )
    })
  }, [list, search, status, assigneeFilter, accidentRange])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (p: Project) => {
    setEditing(p)
    form.setFieldsValue({
      ...p,
      accidentOccurredAt: p.accidentOccurredAt ? dayjs(p.accidentOccurredAt) : undefined,
    })
    setModalOpen(true)
  }

  const save = async () => {
    const values = await form.validateFields()
    const payload = {
      ...values,
      accidentOccurredAt: values.accidentOccurredAt
        ? (values.accidentOccurredAt as dayjs.Dayjs).toISOString()
        : undefined,
    }
    if (editing) {
      await services.projects.update(editing.id, payload)
      message.success('案件已更新')
    } else {
      await services.projects.create(payload)
      message.success('案件已创建')
    }
    setModalOpen(false)
    load()
  }

  const remove = async (p: Project) => {
    const impact = await services.projects.impact(p.id)
    Modal.confirm({
      title: '确认删除案件？',
      content: `将同时影响现场资料/数据集 ${impact.datasets}、现场重建 ${impact.training}、三维现场 ${impact.models}、报告 ${impact.reports}。`,
      okType: 'danger',
      onOk: async () => {
        await services.projects.remove(p.id)
        message.success('已删除')
        load()
      },
    })
  }

  const progressText = (id: string) => {
    const s = summaryOf(id)
    return `三维 ${s?.modelCount ?? 0} · 报告 ${s?.reportsGeneratedCount ?? 0}/${REPORT_KIND_ORDER.length}`
  }

  return (
    <div>
      <PageHeader
        title={CASE_COPY.navCases}
        description="按案件查找并接续现场资料、重建、绘图与报告办理。"
        extra={
          <PermissionGate permission="admin.settings">
            <Button type="primary" onClick={openCreate}>
              {CASE_COPY.newCase}
            </Button>
          </PermissionGate>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="搜索案件名称、编号、地点"
          onSearch={setSearch}
          allowClear
          style={{ width: 280 }}
        />
        <Select
          value={status}
          onChange={setStatus}
          style={{ width: 140 }}
          options={[
            { value: 'all', label: '全部办理状态' },
            { value: 'active', label: CASE_COPY.statusActive },
            { value: 'archived', label: CASE_COPY.statusArchived },
          ]}
        />
        <DatePicker.RangePicker
          placeholder={['事故开始', '事故结束']}
          onChange={(v) => setAccidentRange(v && v[0] && v[1] ? [v[0], v[1]] : null)}
        />
        {assigneeOptions.length ? (
          <Select
            allowClear
            placeholder={CASE_COPY.assignee}
            style={{ width: 160 }}
            value={assigneeFilter}
            onChange={setAssigneeFilter}
            options={assigneeOptions}
          />
        ) : null}
        <Radio.Group value={view} onChange={(e) => setView(e.target.value)}>
          <Radio.Button value="card">卡片</Radio.Button>
          <Radio.Button value="table">表格</Radio.Button>
        </Radio.Group>
      </Space>

      {!filtered.length ? (
        <EmptyState description="没有匹配的案件" />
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
                  <Button key="d" type="link" onClick={() => navigate(`/projects/${p.id}`)}>
                    进入办理
                  </Button>,
                  <Button key="e" type="link" onClick={() => openEdit(p)}>
                    编辑
                  </Button>,
                  <Button key="a" type="link" onClick={() => void services.projects.archive(p.id).then(load)}>
                    归档
                  </Button>,
                ]}
              >
                <div>
                  {CASE_COPY.accidentPlace}：{displayOrUnfilled(p.location)}
                </div>
                <div>
                  {CASE_COPY.accidentTime}：
                  {p.accidentOccurredAt ? dayjs(p.accidentOccurredAt).format('YYYY-MM-DD HH:mm') : CASE_COPY.notFilled}
                </div>
                <div>
                  {CASE_COPY.caseStatus}：{caseStatusLabel(p.status)}
                </div>
                <div>
                  {CASE_COPY.assignee}：{displayOrUnfilled(p.assigneeName)}
                </div>
                <div>现场成果：{progressText(p.id)}</div>
                <Space size={4} wrap style={{ marginTop: 8 }}>
                  {REPORT_KIND_ORDER.map((k: ReportKind) => (
                    <Tag key={k} style={{ fontSize: 11 }}>
                      {REPORT_KIND_META[k].title}: {summaryOf(p.id)?.kindStatus[k] ?? 'not_created'}
                    </Tag>
                  ))}
                </Space>
                <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 8 }}>
                  更新 {dayjs(p.updatedAt).format('YYYY-MM-DD HH:mm')}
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
            { title: CASE_COPY.caseCode, dataIndex: 'code', width: 140 },
            { title: CASE_COPY.caseName, dataIndex: 'name' },
            {
              title: CASE_COPY.accidentTime,
              render: (_, r) =>
                r.accidentOccurredAt ? dayjs(r.accidentOccurredAt).format('YYYY-MM-DD HH:mm') : CASE_COPY.notFilled,
            },
            { title: CASE_COPY.accidentPlace, dataIndex: 'location', ellipsis: true },
            {
              title: CASE_COPY.caseStatus,
              render: (_, r) => <Tag color={r.status === 'archived' ? 'default' : 'processing'}>{caseStatusLabel(r.status)}</Tag>,
            },
            { title: '现场成果进度', render: (_, r) => progressText(r.id) },
            { title: CASE_COPY.assignee, render: (_, r) => displayOrUnfilled(r.assigneeName) },
            { title: '最近更新', render: (_, r) => dayjs(r.updatedAt).format('YYYY-MM-DD HH:mm') },
            {
              title: '操作',
              render: (_, r) => (
                <Space>
                  <Button type="link" onClick={() => navigate(`/projects/${r.id}`)}>
                    办理
                  </Button>
                  <Button type="link" onClick={() => openEdit(r)}>
                    编辑
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      )}

      <Modal
        title={editing ? '编辑案件' : CASE_COPY.newCase}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void save()}
        destroyOnClose
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label={CASE_COPY.caseName} rules={[{ required: true, message: '请输入案件名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="code"
            label={CASE_COPY.caseCode}
            extra={CASE_COPY.caseCodeHint}
          >
            <Input placeholder="系统案件标识" />
          </Form.Item>
          <Form.Item name="accidentOccurredAt" label={CASE_COPY.accidentTime}>
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="location" label={CASE_COPY.accidentPlace}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label={CASE_COPY.brief}>
            <Input.TextArea rows={3} placeholder="可先建案件，再逐步补充" />
          </Form.Item>
          <Form.Item name="assigneeName" label={CASE_COPY.assignee}>
            <Input />
          </Form.Item>
          <Form.Item name="handlingUnit" label={CASE_COPY.handlingUnit}>
            <Input placeholder="无组织配置时可不填，勿虚构单位" />
          </Form.Item>
          <Form.Item name="notes" label={CASE_COPY.notes}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
