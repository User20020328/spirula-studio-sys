import { Tag } from 'antd'
import { AlertCircle, CheckCircle2, Clock, Loader2, PauseCircle, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { statusLabel } from '@/utils/statusLabels'

const iconMap: Record<string, ReactNode> = {
  success: <CheckCircle2 size={14} />,
  running: <Loader2 size={14} className="spin" />,
  queued: <Clock size={14} />,
  failed: <XCircle size={14} />,
  warning: <AlertCircle size={14} />,
  paused: <PauseCircle size={14} />,
}

interface Props {
  /** 原始状态码（自动映射为中文） */
  code?: string
  /** 直接展示文案；未提供时使用 code 映射 */
  label?: string
  tone: Tone
}

const colors = {
  success: 'success',
  running: 'processing',
  queued: 'default',
  failed: 'error',
  warning: 'warning',
  paused: 'warning',
  draft: 'default',
  processing: 'running',
} as const

type Tone = keyof typeof colors

export function StatusBadge({ code, label, tone }: Props) {
  const text = label ?? (code ? statusLabel(code) : '')
  return (
    <Tag icon={iconMap[tone]} color={colors[tone] ?? 'default'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {text}
    </Tag>
  )
}