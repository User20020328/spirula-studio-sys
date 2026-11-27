import { App, Button, Input, Modal, Space, Table } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { services } from '@/services'
import type { ModelAsset } from '@/services/types'

export default function ModelsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [list, setList] = useState<ModelAsset[]>([])
  const [search, setSearch] = useState('')

  const load = () => void services.models.list().then(setList)
  useEffect(() => { load() }, [])

  const filtered = list.filter((m) => !search || m.name.includes(search))

  return (
    <div>
      <PageHeader
        title="三维现场"
        description="浏览与打开本案三维现场成果（非事故鉴定结论）。"
        extra={
          <Button onClick={() => message.info('三维成果导入待服务端上传接口接入')}>导入三维成果</Button>
        }
      />
      <Input.Search placeholder="搜索三维成果" onSearch={setSearch} style={{ width: 260, marginBottom: 16 }} allowClear />
      <Table
        rowKey="id"
        dataSource={filtered}
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '案件', dataIndex: 'projectId' },
          { title: '格式', dataIndex: 'format' },
          { title: '高斯数', render: (_, r) => r.gaussianCount?.toLocaleString() ?? '—' },
          { title: '大小', render: (_, r) => `${(r.sizeBytes / 1e9).toFixed(2)} GB` },
          { title: '生成时间', render: (_, r) => dayjs(r.createdAt).format('YYYY-MM-DD') },
          {
            title: '操作',
            render: (_, r) => (
              <Space>
                <Button type="link" onClick={() => navigate(`/models/${r.id}/workbench`)}>打开</Button>
                <Button type="link" onClick={() => message.info('下载待接入')}>下载</Button>
                <Button
                  type="link"
                  danger
                  onClick={() =>
                    Modal.confirm({
                      title: '删除模型？',
                      onOk: async () => {
                        await services.models.remove(r.id)
                        message.success('已删除')
                        load()
                      },
                    })
                  }
                >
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