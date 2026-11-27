import { App, Button, Input, Modal, Select, Space, Table, Tag } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { services } from '@/services'
import type { Dataset } from '@/services/types'

type Row = { dataset: Dataset; projectName: string }

const statusLabel: Record<Dataset['status'], string> = {
  draft: '草稿',
  processing: '处理中',
  ready: '已就绪',
  failed: '失败',
}

export default function DatasetsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [list, setList] = useState<Row[]>([])
  const [search, setSearch] = useState('')

  const load = useCallback(() => {
    void services.datasets.listWithProject().then(setList)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = list.filter((r) => !search || r.dataset.name.includes(search))

  const removeDataset = (row: Row) => {
    Modal.confirm({
      title: '删除数据集？',
      content: `将删除「${row.dataset.name}」及其处理记录，不影响已生成的模型文件（如有）。`,
      okType: 'danger',
      okText: '删除',
      onOk: async () => {
        await services.datasets.remove(row.dataset.id)
        message.success('已删除')
        load()
      },
    })
  }

  return (
    <div>
      <PageHeader
        title="现场资料"
        description="管理原始采集资料与重建数据集（二者分开）。"
        extra={<Button type="primary" onClick={() => navigate('/datasets/new')}>整理现场资料</Button>}
      />
      <Space style={{ marginBottom: 16 }}>
        <Input.Search placeholder="搜索数据集名称" onSearch={setSearch} allowClear style={{ width: 260 }} />
        <Select placeholder="状态" allowClear style={{ width: 140 }} options={Object.entries(statusLabel).map(([v, l]) => ({ value: v, label: l }))} />
      </Space>
      <Table
        rowKey={(r) => r.dataset.id}
        dataSource={filtered}
        columns={[
          { title: '名称', render: (_, r) => r.dataset.name },
          { title: '案件', render: (_, r) => r.projectName },
          { title: '状态', render: (_, r) => <Tag>{statusLabel[r.dataset.status]}</Tag> },
          { title: '保留图像', render: (_, r) => r.dataset.result?.keptImages ?? r.dataset.imageCount },
          { title: '注册位姿', render: (_, r) => r.dataset.result?.registeredImages ?? r.dataset.registeredCameras },
          { title: '更新时间', render: (_, r) => dayjs(r.dataset.updatedAt).format('YYYY-MM-DD HH:mm') },
          {
            title: '重建',
            render: (_, r) => (
              <StatusBadge
                code={r.dataset.rebuildStatus}
                tone={
                  r.dataset.rebuildStatus === 'success'
                    ? 'success'
                    : r.dataset.rebuildStatus === 'processing'
                      ? 'running'
                      : r.dataset.rebuildStatus === 'failed'
                        ? 'failed'
                        : r.dataset.rebuildStatus === 'queued'
                          ? 'queued'
                          : 'draft'
                }
              />
            ),
          },
          {
            title: '操作',
            render: (_, r) => (
              <Space wrap size="small">
                <Button type="link" size="small" onClick={() => navigate(`/datasets/${r.dataset.id}?tab=result`)}>
                  查看
                </Button>
                {r.dataset.status === 'ready' ? (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => navigate(`/training/new?datasetId=${r.dataset.id}&projectId=${r.dataset.projectId}`)}
                  >
                    训练
                  </Button>
                ) : null}
                <Button type="link" size="small" danger onClick={() => removeDataset(r)}>
                  删除
                </Button>
              </Space>
            ),
          },
        ]}
      />
    </div>
  )
}