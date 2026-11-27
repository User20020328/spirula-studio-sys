import { App, Button, Input, Modal, Space, Table } from 'antd'
import dayjs from 'dayjs'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { services } from '@/services'
import type { TrainingTask } from '@/services/types'

export default function TrainingPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [list, setList] = useState<TrainingTask[]>([])
  const [search, setSearch] = useState('')

  const load = useCallback(() => {
    void services.training.list().then(setList)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = list.filter((t) => !search || t.name.includes(search))

  const tone = (s: TrainingTask['status']) => {
    if (s === 'running') return 'running'
    if (s === 'completed') return 'success'
    if (s === 'failed') return 'failed'
    if (s === 'queued') return 'queued'
    return 'draft'
  }

  const removeTask = (task: TrainingTask) => {
    Modal.confirm({
      title: '删除训练任务？',
      content: `将删除任务「${task.name}」及重建指标记录；已生成的三维成果仍保留，可从三维现场中管理。`,
      okType: 'danger',
      okText: '删除',
      onOk: async () => {
        await services.training.remove(task.id)
        message.success('已删除')
        load()
      },
    })
  }

  return (
    <div>
      <PageHeader title="现场重建" extra={<Button type="primary" onClick={() => navigate('/training/new')}>开始现场重建</Button>} />
      <Input.Search placeholder="搜索任务名称" onSearch={setSearch} style={{ width: 260, marginBottom: 16 }} allowClear />
      <Table
        rowKey="id"
        dataSource={filtered}
        columns={[
          { title: '任务', dataIndex: 'name' },
          { title: '案件', dataIndex: 'projectId' },
          { title: '重建数据集', dataIndex: 'datasetId' },
          {
            title: '方案 / 算法',
            render: (_, r) => `${r.speedPreset ?? '—'} · ${r.algorithm ?? '3dgs'}`,
          },
          { title: '资源', dataIndex: 'resourceLabel' },
          { title: '状态', render: (_, r) => <StatusBadge code={r.status} tone={tone(r.status)} /> },
          { title: '迭代', render: (_, r) => `${r.currentIteration}/${r.iterations}` },
          { title: 'Loss', render: (_, r) => (r.loss != null ? r.loss.toFixed(4) : '—') },
          { title: '更新', render: (_, r) => dayjs(r.updatedAt).format('MM-DD HH:mm') },
          {
            title: '操作',
            render: (_, r) => (
              <Space wrap size="small">
                <Button type="link" size="small" onClick={() => navigate(`/training/${r.id}`)}>
                  查看
                </Button>
                {r.status === 'running' ? (
                  <Button
                    type="link"
                    size="small"
                    danger
                    onClick={() => void services.training.stop(r.id).then(() => load())}
                  >
                    停止
                  </Button>
                ) : null}
                {r.status === 'failed' ? <Button type="link" size="small">重试（待接入）</Button> : null}
                <Button type="link" size="small" danger onClick={() => removeTask(r)}>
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