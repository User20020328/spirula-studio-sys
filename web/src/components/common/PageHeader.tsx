import { Breadcrumb, Button, Space, Tooltip, Typography } from 'antd'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  title: string
  description?: string
  breadcrumb?: { title: string; href?: string }[]
  extra?: ReactNode
  onBack?: () => void
  backTitle?: string
}

export function PageHeader({ title, description, breadcrumb, extra, onBack, backTitle = '返回' }: Props) {
  return (
    <div className="page-header" style={{ marginBottom: 20 }}>
      {breadcrumb?.length ? (
        <Breadcrumb
          style={{ marginBottom: 10 }}
          items={breadcrumb.map((b) => ({ title: b.title, href: b.href }))}
        />
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4, minWidth: 0, flex: 1 }}>
          {onBack ? (
            <Tooltip title={backTitle}>
              <Button
                type="text"
                icon={<ChevronLeft size={22} strokeWidth={2} color="var(--text-primary)" />}
                onClick={onBack}
                aria-label={backTitle}
                style={{ color: 'var(--text-primary)', flexShrink: 0, marginTop: 2 }}
              />
            </Tooltip>
          ) : null}
          <div style={{ minWidth: 0 }}>
            <Typography.Title level={3} style={{ margin: 0, color: 'var(--text-primary)', letterSpacing: '0.02em' }}>
              {title}
            </Typography.Title>
            {description ? (
              <Typography.Paragraph type="secondary" style={{ marginTop: 6, marginBottom: 0 }}>
                {description}
              </Typography.Paragraph>
            ) : null}
          </div>
        </div>
        {extra ? <Space wrap>{extra}</Space> : null}
      </div>
    </div>
  )
}