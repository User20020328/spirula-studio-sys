import { Button, Select, Space } from 'antd'
import { useMemo, useState } from 'react'

interface Props {
  lines: string[]
}

export function LogViewer({ lines }: Props) {
  const [level, setLevel] = useState<'all' | 'info' | 'warn' | 'error'>('all')
  const filtered = useMemo(() => {
    if (level === 'all') return lines
    return lines.filter((l) => l.toLowerCase().includes(level))
  }, [lines, level])

  const copy = () => {
    void navigator.clipboard.writeText(filtered.join('\n'))
  }

  return (
    <div>
      <Space style={{ marginBottom: 8 }}>
        <Select
          value={level}
          onChange={setLevel}
          options={[
            { value: 'all', label: '全部级别' },
            { value: 'info', label: 'INFO' },
            { value: 'warn', label: 'WARN' },
            { value: 'error', label: 'ERROR' },
          ]}
          style={{ width: 120 }}
        />
        <Button size="small" onClick={copy} aria-label="复制日志">
          复制
        </Button>
        <Button
          size="small"
          onClick={() => {
            const blob = new Blob([filtered.join('\n')], { type: 'text/plain' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = 'training-log.txt'
            a.click()
          }}
        >
          下载
        </Button>
      </Space>
      <pre
        style={{
          maxHeight: 220,
          overflow: 'auto',
          background: 'var(--bg-input)',
          padding: 12,
          borderRadius: 8,
          fontSize: 12,
          border: '1px solid var(--border-subtle)',
        }}
      >
        {filtered.join('\n') || '等待日志输出…'}
      </pre>
    </div>
  )
}