import { Alert, Button, Modal, Space } from 'antd'
import { RegionSelectionTools } from '@/pages/models/workbench/select/RegionSelectionTools'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import { useEditSessionStore } from '@/store/useEditSessionStore'

export function CleanBySelectionPanel({
  doc,
  getCamera,
}: {
  doc: DemoSplatDocument
  getCamera: () => import('three').Camera | null
}) {
  const confirmDeleteSelected = () => {
    const d = useEditSessionStore.getState().doc
    if (!d) return
    let n = 0
    for (let i = 0; i < d.pointCount; i++) if (d.selection[i]) n++
    if (n <= 0) return
    Modal.confirm({
      title: '删除选中',
      content: `将删除 ${n} 个预览点（仅为当前预览抽样，非完整模型）。确定应用？`,
      okType: 'danger',
      onOk: () => useEditSessionStore.getState().confirmDeleteSelected(),
    })
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Alert
        type="info"
        showIcon
        message="使用下方工具在视口框选区域，再执行删除。流程：选取 → 检查 → 确认删除。"
      />
      <RegionSelectionTools doc={doc} getCamera={getCamera} regionOnly />
      <Button type="primary" danger block onClick={confirmDeleteSelected}>
        删除选中
      </Button>
    </Space>
  )
}