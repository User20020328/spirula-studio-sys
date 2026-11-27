export type SelectSubTool = 'point' | 'rect' | 'ellipse' | 'polygon' | 'lasso' | 'brush'

export const REGION_SELECT_SUB_TOOLS = ['rect', 'ellipse', 'lasso', 'polygon', 'brush'] as const satisfies readonly SelectSubTool[]

export const SELECT_SUB_TOOL_LABEL: Record<SelectSubTool, string> = {
  point: '点选',
  rect: '矩形',
  ellipse: '椭圆',
  polygon: '多边形',
  lasso: '套索',
  brush: '画笔',
}