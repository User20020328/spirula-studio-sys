import ReactECharts from 'echarts-for-react'
import { useEffect, useMemo, useRef } from 'react'

export interface DonutSlice {
  name: string
  value: number
  color: string
}

interface Props {
  data: DonutSlice[]
  height?: number
  emptyText?: string
}

export function StatusDonut({ data, height = 180, emptyText = '暂无数据' }: Props) {
  const chartRef = useRef<ReactECharts>(null)
  const total = data.reduce((s, d) => s + d.value, 0)

  useEffect(() => {
    const onResize = () => {
      const inst = chartRef.current?.getEchartsInstance?.()
      inst?.resize()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const option = useMemo(() => {
    if (!total) return null
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#15263F',
        borderColor: 'rgba(140,170,220,0.2)',
        textStyle: { color: '#EDF3FF' },
      },
      legend: {
        bottom: 0,
        textStyle: { color: '#9AABC5', fontSize: 11 },
        itemWidth: 10,
        itemHeight: 10,
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '68%'],
          center: ['50%', '42%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#0E1A30', borderWidth: 2 },
          label: { show: false },
          data: data.map((d) => ({ name: d.name, value: d.value, itemStyle: { color: d.color } })),
        },
      ],
    }
  }, [data, total])

  if (!total || !option) {
    return (
      <div className="ov-chart-empty" style={{ height }}>
        {emptyText}
      </div>
    )
  }

  return (
    <ReactECharts
      ref={chartRef}
      option={option}
      opts={{ renderer: 'canvas' }}
      style={{ height, width: '100%' }}
      notMerge
    />
  )
}
