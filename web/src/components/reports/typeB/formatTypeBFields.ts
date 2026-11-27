/** 将报告字段格式化为 B 型表单展示文案 */

export function formatArriveForTypeB(arrive: string | undefined): string {
  const raw = (arrive ?? '').trim()
  if (!raw) return '年　　月　　日　　时　　分'

  // 已是「年 月 日」风格则原样
  if (/年/.test(raw) && /月/.test(raw)) return raw

  const normalized = raw.replace('T', ' ').replace(/\//g, '-')
  const m = normalized.match(
    /(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?:\D+(\d{1,2})\D+(\d{1,2}))?/,
  )
  if (!m) return raw

  const y = m[1]
  const mo = m[2]
  const d = m[3]
  const h = m[4]
  const mi = m[5]
  if (h != null && mi != null) {
    return `${y} 年 ${mo} 月 ${d} 日 ${h} 时 ${mi} 分`
  }
  return `${y} 年 ${mo} 月 ${d} 日　　时　　分`
}

export function formatDrawTimeForTypeB(date: string | undefined): string {
  const raw = (date ?? '').trim()
  if (!raw) return ''
  if (/年/.test(raw)) return raw
  const m = raw.replace(/\//g, '-').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/)
  if (!m) return raw
  return `${m[1]} 年 ${m[2]} 月 ${m[3]} 日`
}

/** 说明区固定三行：第 0 行带「说明：」前缀内容，后两行续写 */
export function splitNotesForTypeB(notes: string | undefined, lines = 3): string[] {
  const text = (notes ?? '').trim()
  if (!text) return Array.from({ length: lines }, () => '')

  const soft = text.split(/\n/)
  if (soft.length >= lines) {
    return soft.slice(0, lines).map((s) => s.trim())
  }

  // 按大致字数均分，避免破坏版式
  const maxChars = 42
  const out: string[] = []
  let rest = text.replace(/\s+/g, ' ')
  for (let i = 0; i < lines; i++) {
    if (!rest) {
      out.push('')
      continue
    }
    if (i === lines - 1) {
      out.push(rest)
      rest = ''
      break
    }
    if (rest.length <= maxChars) {
      out.push(rest)
      rest = ''
      continue
    }
    let cut = maxChars
    const space = rest.lastIndexOf(' ', maxChars)
    if (space > maxChars * 0.5) cut = space
    out.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  while (out.length < lines) out.push('')
  return out
}
