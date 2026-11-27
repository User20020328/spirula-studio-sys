import { Button, Space, Tooltip } from 'antd'
import type { ReactNode } from 'react'
import { BoxSelect, Car, ChevronDown, ChevronRight, Eraser, Move3d, Ruler, Scan } from 'lucide-react'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import { CleanCropPanel } from '@/pages/models/workbench/clean/CleanCropPanel'
import { VehicleRecognitionPanel } from '@/pages/models/workbench/vehicle/VehicleRecognitionPanel'
import { TransformPanel, MeasurePanel, AnnotatePanel } from '@/pages/models/workbench/panels'
import type { CleanCropTab, WorkbenchExpandGroup, WorkbenchTool } from '@/pages/models/workbench/types'
import { CLEAN_CROP_LABELS } from '@/pages/models/workbench/types'
import type * as THREE from 'three'

const CLEAN_SUBS: CleanCropTab[] = ['sel', 'float', 'height', 'radius']

const BASE_TOOLS: { key: WorkbenchTool; label: string; icon: ReactNode; editOnly?: boolean; expandable?: WorkbenchExpandGroup }[] = [
  { key: 'browse', label: '浏览', icon: <Scan size={16} /> },
  { key: 'clean', label: '清理裁剪', icon: <Eraser size={16} />, editOnly: true, expandable: 'clean' },
  { key: 'transform', label: '变换', icon: <Move3d size={16} />, editOnly: true },
  { key: 'measure', label: '测量', icon: <Ruler size={16} /> },
  { key: 'annotate', label: '标注', icon: <BoxSelect size={16} />, editOnly: true },
  { key: 'vehicle', label: '车牌识别', icon: <Car size={16} />, expandable: 'vehicle' },
]

interface VehicleHandlers {
  onRecognize: () => void
  onExport: () => void
  onRestoreCamera: () => void
  onFocusVehicle: (id: string) => void
}

interface Props {
  mode: 'view' | 'edit'
  tool: WorkbenchTool
  expandGroup: WorkbenchExpandGroup
  cleanTab: CleanCropTab
  width: number
  onTool: (t: WorkbenchTool) => void
  onExpandGroup: (g: WorkbenchExpandGroup) => void
  onCleanTab: (tab: CleanCropTab) => void
  demoDoc: DemoSplatDocument
  getCamera: () => THREE.Camera | null
  vehicleHandlers: VehicleHandlers
}

export function WorkbenchLeftRail({
  mode,
  tool,
  expandGroup,
  cleanTab,
  width,
  onTool,
  onExpandGroup,
  onCleanTab,
  demoDoc,
  getCamera,
  vehicleHandlers,
}: Props) {
  const tools = BASE_TOOLS.filter((t) => mode === 'edit' || !t.editOnly)

  const pickTool = (t: (typeof BASE_TOOLS)[0]) => {
    if (t.expandable) {
      if (tool === t.key && expandGroup === t.expandable) {
        onExpandGroup(null)
        return
      }
      onExpandGroup(t.expandable)
      onTool(t.key)
      return
    }
    onExpandGroup(null)
    onTool(t.key)
  }

  return (
    <aside
      className="no-print"
      style={{
        width,
        flexShrink: 0,
        borderRight: 'none',
        padding: 12,
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        background: 'var(--bg-page)',
      }}
    >
      <div>
        <RailSectionLabel>工具</RailSectionLabel>
        <Space direction="vertical" style={{ width: '100%' }} size={4}>
          {tools.map((t) => {
            const active = tool === t.key
            const expanded = t.expandable != null && expandGroup === t.expandable && active
            return (
              <div key={t.key}>
                <Tooltip title={t.label}>
                  <Button
                    block
                    type={active ? 'primary' : 'default'}
                    icon={t.icon}
                    onClick={() => pickTool(t)}
                    style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 6 }}
                  >
                    <span style={{ flex: 1, textAlign: 'left' }}>{t.label}</span>
                    {t.expandable ? expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} /> : null}
                  </Button>
                </Tooltip>
                {expanded && t.expandable === 'clean' && mode === 'edit' ? (
                  <Space direction="vertical" size={2} style={{ width: '100%', marginTop: 4, paddingLeft: 8 }}>
                    {CLEAN_SUBS.map((sub) => (
                      <Button
                        key={sub}
                        block
                        size="small"
                        type={cleanTab === sub ? 'primary' : 'default'}
                        onClick={() => onCleanTab(sub)}
                      >
                        {CLEAN_CROP_LABELS[sub]}
                      </Button>
                    ))}
                  </Space>
                ) : null}
                {expanded && t.expandable === 'vehicle' ? (
                  <Space direction="vertical" size={2} style={{ width: '100%', marginTop: 4, paddingLeft: 8 }}>
                    <Button block size="small" onClick={vehicleHandlers.onRecognize}>
                      识别当前视角
                    </Button>
                    <Button block size="small" onClick={vehicleHandlers.onRestoreCamera}>
                      返回识别视角
                    </Button>
                    <Button block size="small" onClick={vehicleHandlers.onExport}>
                      导出标注图
                    </Button>
                  </Space>
                ) : null}
              </div>
            )
          })}
        </Space>
      </div>

      <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, flex: 1, minHeight: 0, overflow: 'auto' }}>
        {tool === 'browse' ? (
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>浏览模式：在右侧查看模型信息与图层；视口中旋转缩放场景。</p>
        ) : null}
        {tool === 'clean' && mode === 'edit' ? (
          <CleanCropPanel demoDoc={demoDoc} demoDocPoints={demoDoc.points} activeTab={cleanTab} getCamera={getCamera} />
        ) : null}
        {tool === 'transform' && mode === 'edit' ? <TransformPanel /> : null}
        {tool === 'measure' ? <MeasurePanel mode={mode} /> : null}
        {tool === 'annotate' && mode === 'edit' ? <AnnotatePanel /> : null}
        {tool === 'vehicle' ? (
          <VehicleRecognitionPanel mode={mode} embedded {...vehicleHandlers} />
        ) : null}
      </div>
    </aside>
  )
}

function RailSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {children}
    </div>
  )
}