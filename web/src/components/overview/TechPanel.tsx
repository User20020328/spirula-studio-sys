import type { ReactNode } from 'react'

interface Props {
  title: string
  extra?: ReactNode
  children: ReactNode
  className?: string
}

export function TechPanel({ title, extra, children, className }: Props) {
  return (
    <section className={`tech-panel${className ? ` ${className}` : ''}`}>
      <h3 className="tech-panel__title">
        {title}
        {extra ? <span className="tech-panel__extra">{extra}</span> : null}
      </h3>
      {children}
    </section>
  )
}
