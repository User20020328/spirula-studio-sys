/** 列表与徽章用的状态码 → 中文文案（键为服务层英文枚举值） */
const STATUS_LABELS: Record<string, string> = {
  // 训练
  queued: '排队中',
  running: '运行中',
  paused: '已暂停',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
  // 数据集 / 重建 / 任务阶段
  draft: '草稿',
  processing: '处理中',
  ready: '已就绪',
  success: '成功',
  none: '未开始',
  pending: '待处理',
  uploading: '上传中',
  done: '已完成',
  // 报告
  incomplete: '待完善',
  generating: '生成中',
  generated: '已生成',
  // 项目
  active: '进行中',
  archived: '已归档',
}

export function statusLabel(code: string): string {
  return STATUS_LABELS[code] ?? code
}