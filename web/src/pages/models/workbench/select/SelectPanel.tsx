import { RegionSelectionTools } from '@/pages/models/workbench/select/RegionSelectionTools'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'

export function SelectPanel({ doc, getCamera }: { doc: DemoSplatDocument; getCamera: () => import('three').Camera | null }) {
  return (
    <div>
      <h4>选取工具</h4>
      <RegionSelectionTools doc={doc} getCamera={getCamera} />
      <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>连通区域选择待服务端接入</p>
    </div>
  )
}