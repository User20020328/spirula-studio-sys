import { Button, Checkbox, Radio, Slider, Space } from 'antd'
import { REGION_SELECT_SUB_TOOLS, SELECT_SUB_TOOL_LABEL, type SelectSubTool } from '@/domain/workbench/selection/selectionModes'
import { editSelectionCount, useEditSessionStore } from '@/store/useEditSessionStore'
import { finishLassoSelection } from '@/pages/models/workbench/SelectionScreenOverlay'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'

interface Props {
  doc: DemoSplatDocument
  getCamera: () => import('three').Camera | null
  /** 清理按选区：仅区域工具，无点选 */
  regionOnly?: boolean
  compact?: boolean
}

export function RegionSelectionTools({ doc, getCamera, regionOnly, compact }: Props) {
  const selectSubTool = useEditSessionStore((s) => s.selectSubTool)
  const setSelectSubTool = useEditSessionStore((s) => s.setSelectSubTool)
  const brushRadius = useEditSessionStore((s) => s.brushRadius)
  const setBrushRadius = useEditSessionStore((s) => s.setBrushRadius)
  const combineMode = useEditSessionStore((s) => s.combineMode)
  const setCombineMode = useEditSessionStore((s) => s.setCombineMode)
  const pickVisibleOnly = useEditSessionStore((s) => s.pickVisibleOnly)
  const setPickVisibleOnly = useEditSessionStore((s) => s.setPickVisibleOnly)
  const count = editSelectionCount()

  const tools: SelectSubTool[] = regionOnly ? [...REGION_SELECT_SUB_TOOLS] : ['point', ...REGION_SELECT_SUB_TOOLS]

  return (
    <div>
      {!compact ? (
        <>
          <p style={{ fontSize: 12, marginBottom: 8 }}>
            在视口中框选区域；已选 <strong>{count}</strong> 点 · Shift 强制添加 · Alt 旋转相机
          </p>
        </>
      ) : (
        <p style={{ fontSize: 12 }}>已选 {count}</p>
      )}
      <Space wrap size={[4, 4]}>
        {tools.map((t) => (
          <Button key={t} size="small" type={selectSubTool === t ? 'primary' : 'default'} onClick={() => setSelectSubTool(t)}>
            {SELECT_SUB_TOOL_LABEL[t]}
          </Button>
        ))}
      </Space>
      {selectSubTool === 'brush' ? (
        <>
          <p style={{ marginTop: 8, fontSize: 12 }}>画笔半径 {brushRadius}px</p>
          <Slider min={8} max={80} value={brushRadius} onChange={setBrushRadius} />
        </>
      ) : null}
      {selectSubTool === 'polygon' ? (
        <Space wrap style={{ marginTop: 8 }}>
          <Button size="small" onClick={() => useEditSessionStore.getState().setPolygonDraft([])}>取消多边形</Button>
          <span style={{ fontSize: 12 }}>单击加点 · 双击结束</span>
        </Space>
      ) : null}
      {selectSubTool === 'lasso' ? (
        <Space wrap style={{ marginTop: 8 }}>
          <Button
            size="small"
            type="primary"
            onClick={() => finishLassoSelection(doc, getCamera, useEditSessionStore.getState().lassoDraft)}
          >
            结束套索
          </Button>
          <Button size="small" onClick={() => useEditSessionStore.getState().setLassoDraft([])}>取消套索</Button>
        </Space>
      ) : null}
      <Radio.Group value={combineMode} onChange={(e) => setCombineMode(e.target.value)} style={{ marginTop: 10 }}>
        <Space direction="vertical" size={2}>
          <Radio value="replace">替换选区</Radio>
          <Radio value="add">添加选区</Radio>
          <Radio value="subtract">减去选区</Radio>
          <Radio value="intersect">交集</Radio>
        </Space>
      </Radio.Group>
      <Checkbox checked={pickVisibleOnly} onChange={(e) => setPickVisibleOnly(e.target.checked)} style={{ marginTop: 8, display: 'flex' }}>
        仅选可见表面
      </Checkbox>
      <Space wrap style={{ marginTop: 10 }}>
        <Button size="small" onClick={() => useEditSessionStore.getState().selectAll()}>全选</Button>
        <Button size="small" onClick={() => useEditSessionStore.getState().invertSelection()}>反选</Button>
        <Button size="small" onClick={() => useEditSessionStore.getState().clearSelection()}>取消选择</Button>
      </Space>
    </div>
  )
}