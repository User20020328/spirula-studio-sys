import type { MouseEvent, ReactNode, Ref } from 'react'
import type { Report } from '@/services/types'
import { TABLE_COLS } from '@/domain/recordTypeBLayout'
import {
  formatArriveForTypeB,
  formatDrawTimeForTypeB,
  splitNotesForTypeB,
} from '@/components/reports/typeB/formatTypeBFields'

export type ReportSheetZone = 'header' | 'surface' | 'footer'
export type ReportSheetField =
  | 'place'
  | 'arrive'
  | 'weather'
  | 'road'
  | 'notes'
  | 'date'
  | 'surveyor'
  | 'draftsperson'
  | 'party'
  | 'witness'
  | 'mainImage'

export interface TypeBRecordSheetProps {
  report?: Pick<Report, 'fields' | 'code'> | null
  imageUrl?: string
  editOverlay?: ReactNode
  className?: string
  sheetRef?: Ref<HTMLDivElement>
  /** 编辑态：点击纸面分区定位左侧表单；打印/导出时不要传 */
  interactive?: boolean
  onZoneClick?: (zone: ReportSheetZone, field?: ReportSheetField) => void
  highlightField?: string | null
}

function zoneClass(interactive?: boolean, highlight?: boolean) {
  return [
    interactive ? 'report-type-b-hit report-type-b-edit-only' : '',
    highlight ? 'report-type-b-hit-active' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

function DirectionMark() {
  return (
    <div className="report-type-b-direction" aria-hidden>
      <span>方向：</span>
      <svg className="report-type-b-direction-arrow" viewBox="0 0 40 70" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 2 L28 22 L22 22 L22 68 L18 68 L18 22 L12 22 Z" fill="#000" />
      </svg>
    </div>
  )
}

/**
 * B 型「道路交通事故现场图」唯一版式实现。
 */
export function TypeBRecordSheet({
  report,
  imageUrl,
  editOverlay,
  className,
  sheetRef,
  interactive,
  onZoneClick,
  highlightField,
}: TypeBRecordSheetProps) {
  const f = report?.fields ?? {}
  const noteLines = splitNotesForTypeB(f.notes, 2)
  const arrive = formatArriveForTypeB(f.arrive)
  const drawTime = formatDrawTimeForTypeB(f.date)
  const metaBits = [f.plan_unit?.trim() && `单位：${f.plan_unit.trim()}`, f.scale?.trim() && `比例：${f.scale.trim()}`]
    .filter(Boolean)
    .join('　')

  const click = (zone: ReportSheetZone, field?: ReportSheetField) => (e: MouseEvent) => {
    if (!interactive || !onZoneClick) return
    e.stopPropagation()
    onZoneClick(zone, field)
  }

  const emptyHint = (value: string | undefined, hint: string) => {
    if (value?.trim()) return value
    return interactive ? <span className="report-type-b-empty-hint report-type-b-edit-only">{hint}</span> : ''
  }

  return (
    <div
      ref={sheetRef}
      className={['report-type-b-page', className].filter(Boolean).join(' ')}
      data-report-template="type-b-record"
    >
      <div className="report-type-b-graphic">
        <h1 className="report-type-b-title">道路交通事故现场图</h1>

        <div className="report-type-b-frame">
          <table
            className={['report-type-b-table', zoneClass(interactive, highlightField === 'arrive' || highlightField === 'place')].join(' ')}
            onClick={click('header')}
          >
            <colgroup>
              <col style={{ width: `${TABLE_COLS.arriveLabelMm}mm` }} />
              <col style={{ width: `${TABLE_COLS.arriveValueMm}mm` }} />
              <col style={{ width: `${TABLE_COLS.weatherLabelMm}mm` }} />
              <col style={{ width: `${TABLE_COLS.weatherValueMm}mm` }} />
              <col style={{ width: `${TABLE_COLS.roadLabelMm}mm` }} />
              <col style={{ width: `${TABLE_COLS.roadValueMm}mm` }} />
            </colgroup>
            <tbody>
              <tr className="row-arrive">
                <th className="label">到达事故现场时间</th>
                <td className="value" onClick={click('header', 'arrive')}>
                  {emptyHint(arrive.includes('年　　月') && !f.arrive?.trim() ? '' : arrive, '点击填写到达时间')}
                </td>
                <th className="label">天　气</th>
                <td className="value" onClick={click('header', 'weather')}>
                  {emptyHint(f.weather, '天气')}
                </td>
                <th className="label">路面性质</th>
                <td className="value" onClick={click('header', 'road')}>
                  {emptyHint(f.road, '路面性质')}
                </td>
              </tr>
              <tr className="row-place">
                <th className="label">事故发生地点</th>
                <td className="value" colSpan={5} onClick={click('header', 'place')}>
                  {emptyHint(f.place, '点击填写事故发生地点')}
                </td>
              </tr>
            </tbody>
          </table>

          <div
            className={['report-type-b-grid', zoneClass(interactive, highlightField === 'mainImage')].join(' ')}
            onClick={click('surface', 'mainImage')}
          >
            <DirectionMark />
            {metaBits ? <div className="report-type-b-meta-corner">{metaBits}</div> : null}
            <div className="report-type-b-grid-content">
              {imageUrl ? (
                <img src={imageUrl} alt="现场记录图主图" />
              ) : interactive ? (
                <span className="report-type-b-empty-hint report-type-b-edit-only">点击进入现场绘图 / 设置主图</span>
              ) : null}
            </div>
            {editOverlay ? <div className="report-type-b-edit-only">{editOverlay}</div> : null}
          </div>

          <div
            className={['report-type-b-notes', zoneClass(interactive, highlightField === 'notes' || highlightField === 'date')].join(
              ' ',
            )}
            onClick={click('footer')}
          >
            <div className="report-type-b-note-line" onClick={click('footer', 'notes')}>
              <span className="note-label">说明：</span>
              <span className="note-body">{emptyHint(noteLines[0], '点击填写说明')}</span>
            </div>
            <div className="report-type-b-note-line">
              <span className="note-body">{noteLines[1]}</span>
            </div>
            <div className="report-type-b-note-line report-type-b-draw-time" onClick={click('footer', 'date')}>
              <span className="note-label">绘图时间：</span>
              <span className="note-body" style={{ flex: '0 1 auto', textAlign: 'left' }}>
                {emptyHint(drawTime, '填写日期')}
              </span>
            </div>
          </div>
        </div>

        <div
          className={['report-type-b-signatures', zoneClass(interactive, ['surveyor', 'draftsperson', 'party', 'witness'].includes(highlightField ?? ''))].join(
            ' ',
          )}
          onClick={click('footer', 'surveyor')}
        >
          <span onClick={click('footer', 'surveyor')}>勘查员：{emptyHint(f.surveyor, '—')}</span>
          <span onClick={click('footer', 'draftsperson')}>绘图员：{emptyHint(f.draftsperson, '—')}</span>
          <span onClick={click('footer', 'party')}>当事人签字：{emptyHint(f.party, '—')}</span>
          <span onClick={click('footer', 'witness')}>见证人签字：{emptyHint(f.witness, '—')}</span>
        </div>
      </div>
    </div>
  )
}
