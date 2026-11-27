import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import { editSelectionCount } from '@/store/useEditSessionStore'
import { TOOL_HINTS, type WorkbenchTool } from '@/pages/models/workbench/types'

export function WorkbenchStatusBar({
  fps,
  tool,
  doc,
  loading,
}: {
  fps: number
  tool: WorkbenchTool
  doc: DemoSplatDocument
  loading?: boolean
}) {
  const selected = editSelectionCount()
  return (
    <div className="no-print" style={{ padding: '8px 12px', borderTop: '1px solid var(--border-subtle)', fontSize: 12, flexShrink: 0 }}>
      {loading ? '加载中… · ' : ''}
      FPS {fps} · 预览点 {doc.previewCount.toLocaleString()} / 声明 {doc.declaredCount.toLocaleString()} · 选中 {selected} · 工具 {tool} · {TOOL_HINTS[tool]}
    </div>
  )
}