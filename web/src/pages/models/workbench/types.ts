export type WorkbenchTool = 'browse' | 'select' | 'clean' | 'transform' | 'measure' | 'annotate' | 'vehicle'

export type CleanCropTab = 'sel' | 'float' | 'height' | 'radius'

export type WorkbenchExpandGroup = 'clean' | 'vehicle' | null

export const CLEAN_CROP_LABELS: Record<CleanCropTab, string> = {
  sel: '按选区',
  float: '漂浮点',
  height: '高度裁切',
  radius: '半径裁切',
}

export const TOOL_HINTS: Record<WorkbenchTool, string> = {
  browse: '左键旋转 · 滚轮缩放 · 中键平移',
  select: '点选高亮；Shift 添加选区；Esc 清空当前操作',
  clean: '按选区：矩形/椭圆/套索/多边形/画笔框选后删除；高度/半径需先预览',
  transform: 'G 移动 · R 旋转 · S 缩放；视口 Gizmo 辅助对齐与 90° 快捷旋转',
  measure: '未标定：先点两个参考点；标定后可连续测距；Alt+左键旋转',
  annotate: '点击添加点位标注；会话内有效不写 PLY',
  vehicle: '识别当前视角车辆；结果与标签在左侧工具栏管理',
}