import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PAGE } from '@/domain/recordTypeBLayout'

/** 屏幕仅整体缩放纸面；内部 mm 比例不变。打印时 CSS 取消 transform。 */
export function TypeBScaleHost({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const update = () => {
      const pageWidthPx = (PAGE.widthMm / 25.4) * 96
      const available = host.clientWidth - 16
      if (available <= 0) return
      setScale(Math.min(1, available / pageWidthPx))
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(host)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <div ref={hostRef} className="report-type-b-scale-host">
      <div
        className="report-type-b-scale-inner"
        style={{
          width: `calc(${PAGE.widthMm}mm * ${scale})`,
          height: `calc(${PAGE.heightMm}mm * ${scale})`,
        }}
      >
        <div
          style={{
            width: `${PAGE.widthMm}mm`,
            height: `${PAGE.heightMm}mm`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
