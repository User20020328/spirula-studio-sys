import type { CleanCropTab, WorkbenchTool } from '@/pages/models/workbench/types'
import type { SelectSubTool } from '@/domain/workbench/selection/selectionModes'

export function isRegionSelectionViewportActive(
  mode: 'view' | 'edit',
  tool: WorkbenchTool,
  cleanTab: CleanCropTab,
  selectSubTool: SelectSubTool,
): boolean {
  if (mode !== 'edit') return false
  if (selectSubTool === 'point') return false
  if (tool === 'clean' && cleanTab === 'sel') return true
  return false
}