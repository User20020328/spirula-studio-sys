import type { ReactNode } from 'react'

interface Props {
  label: string
  value: number | null
  hint?: string
  icon?: ReactNode
  onClick?: () => void
  loading?: boolean
  error?: boolean
}

export function MetricStat({ label, value, hint, icon, onClick, loading, error }: Props) {
  const display = error ? '—' : loading ? '…' : value == null ? '—' : value.toLocaleString('zh-CN')
  const clickable = Boolean(onClick && !error)

  const body = (
    <>
      <div className="ov-metric__head">
        {icon ? <span className="ov-metric__icon">{icon}</span> : null}
        <span className="ov-metric__label">{label}</span>
      </div>
      <div className="ov-metric__value">{display}</div>
      {hint ? <div className="ov-metric__hint">{hint}</div> : null}
    </>
  )

  if (clickable) {
    return (
      <button type="button" className={`ov-metric ov-metric--clickable${error ? ' ov-metric--error' : ''}`} onClick={onClick}>
        {body}
      </button>
    )
  }

  return <div className={`ov-metric${error ? ' ov-metric--error' : ''}`}>{body}</div>
}
