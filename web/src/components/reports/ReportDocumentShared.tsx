import type { ReactNode } from 'react'

export function splitNotes(notes: string, chunk = 280) {
  if (notes.length <= chunk) return [notes]
  const parts: string[] = []
  for (let i = 0; i < notes.length; i += chunk) parts.push(notes.slice(i, i + chunk))
  return parts
}

export function ReportPage({
  children,
  page,
  total,
}: {
  children: ReactNode
  page: number
  total: number
}) {
  return (
    <div className="report-a4-page">
      {children}
      <div style={{ textAlign: 'right', fontSize: 11, marginTop: 8, color: '#666' }}>
        第 {page} / {total} 页
      </div>
    </div>
  )
}

export function MainImageFrame({ src, alt }: { src?: string; alt: string }) {
  return (
    <div
      style={{
        margin: '12px 0',
        minHeight: 200,
        border: '1px solid #333',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f4f4f4',
      }}
    >
      {src ? (
        <img src={src} alt={alt} style={{ maxWidth: '100%', maxHeight: 320, objectFit: 'contain' }} />
      ) : (
        <span style={{ color: '#666' }}>主图（正式输出必填）</span>
      )}
    </div>
  )
}