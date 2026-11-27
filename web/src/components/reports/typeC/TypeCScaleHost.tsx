import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TYPE_C_PAGE } from '@/domain/sceneTypeCLayout'

/** 屏幕仅整体缩放纸面；内部 mm 比例不变。打印时 CSS 取消 transform。 */
export function TypeCScaleHost({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const update = () => {
      const pageWidthPx = (TYPE_C_PAGE.widthMm / 25.4) * 96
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
    <div ref={hostRef} className="report-type-c-scale-host">
      <div
        className="report-type-c-scale-inner"
        style={{
          width: `calc(${TYPE_C_PAGE.widthMm}mm * ${scale})`,
          height: `calc(${TYPE_C_PAGE.heightMm}mm * ${scale})`,
        }}
      >
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            width: `${TYPE_C_PAGE.widthMm}mm`,
            height: `${TYPE_C_PAGE.heightMm}mm`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
