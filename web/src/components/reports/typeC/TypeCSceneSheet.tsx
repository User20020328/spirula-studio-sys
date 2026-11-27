import type { MouseEvent, ReactNode, Ref } from 'react'
import type { Report } from '@/services/types'
import {
  SCENE_DIAGRAM_TITLES,
  TYPE_C_FRAME,
  TYPE_C_TABLE_COLS,
  type SceneDiagramKind,
} from '@/domain/sceneTypeCLayout'
import {
  formatArriveForTypeB,
  formatDrawTimeForTypeB,
  splitNotesForTypeB,
} from '@/components/reports/typeB/formatTypeBFields'
import type { ReportSheetField, ReportSheetZone } from '@/components/reports/typeB/TypeBRecordSheet'

export interface TypeCSceneSheetProps {
  report?: Pick<Report, 'fields' | 'code'> | null
  imageUrl?: string
  editOverlay?: ReactNode
  className?: string
  sheetRef?: Ref<HTMLDivElement>
  interactive?: boolean
  onZoneClick?: (zone: ReportSheetZone, field?: ReportSheetField) => void
  highlightField?: string | null
}

function zoneClass(interactive?: boolean, highlight?: boolean) {
  return [
    interactive ? 'report-type-c-hit report-type-c-edit-only' : '',
    highlight ? 'report-type-c-hit-active' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * C/D 型「现场实景记录图 / 俯瞰记录图」版式。
 * 纸张与图文区依据用户提供的 GA/T 49-2019 截图 5.1–5.2；内部行高 ESTIMATED。
 */
export function TypeCSceneSheet({
  report,
  imageUrl,
  editOverlay,
  className,
  sheetRef,
  interactive,
  onZoneClick,
  highlightField,
}: TypeCSceneSheetProps) {
  const f = report?.fields ?? {}
  const kind: SceneDiagramKind = f.sceneDiagramKind === 'overhead' ? 'overhead' : 'real_scene'
  const title = SCENE_DIAGRAM_TITLES[kind]
  const noteLines = splitNotesForTypeB(f.notes, 2)
  const arrive = formatArriveForTypeB(f.arrive)
  const drawTime = formatDrawTimeForTypeB(f.drawTime || f.date)
  const borderMm = Math.min(1.5, Math.max(1.0, Number(f.borderMm) || TYPE_C_FRAME.borderMm))

  const click = (zone: ReportSheetZone, field?: ReportSheetField) => (e: MouseEvent) => {
    if (!interactive || !onZoneClick) return
    e.stopPropagation()
    onZoneClick(zone, field)
  }

  const emptyHint = (value: string | undefined, hint: string) => {
    if (value?.trim()) return value
    return interactive ? <span className="report-type-c-empty-hint report-type-c-edit-only">{hint}</span> : ''
  }

  return (
    <div
      ref={sheetRef}
      className={['report-type-c-page', className].filter(Boolean).join(' ')}
      data-report-template={kind === 'overhead' ? 'type-d-overhead' : 'type-c-scene'}
      data-scene-kind={kind}
    >
      <div className="report-type-c-graphic">
        <h1 className="report-type-c-title">{title}</h1>

        <div className="report-type-c-frame" style={{ borderWidth: `${borderMm}mm` }}>
          <table
            className={['report-type-c-table', zoneClass(interactive, highlightField === 'arrive' || highlightField === 'place')].join(
              ' ',
            )}
            onClick={click('header')}
          >
            <colgroup>
              <col style={{ width: `${TYPE_C_TABLE_COLS.arriveLabelMm}mm` }} />
              <col style={{ width: `${TYPE_C_TABLE_COLS.arriveValueMm}mm` }} />
              <col style={{ width: `${TYPE_C_TABLE_COLS.weatherLabelMm}mm` }} />
              <col style={{ width: `${TYPE_C_TABLE_COLS.weatherValueMm}mm` }} />
              <col style={{ width: `${TYPE_C_TABLE_COLS.roadLabelMm}mm` }} />
              <col style={{ width: `${TYPE_C_TABLE_COLS.roadValueMm}mm` }} />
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
                  {kind === 'overhead' && f.captureHeight?.trim() ? (
                    <span className="report-type-c-height">　拍摄高度：{f.captureHeight.trim()} mm</span>
                  ) : null}
                  {kind === 'overhead' && !f.captureHeight?.trim() && interactive ? (
                    <span className="report-type-c-empty-hint report-type-c-edit-only">　拍摄高度：未填写</span>
                  ) : null}
                </td>
              </tr>
            </tbody>
          </table>

          <div
            className={['report-type-c-image', zoneClass(interactive, highlightField === 'mainImage')].join(' ')}
            onClick={click('surface', 'mainImage')}
          >
            <div className="report-type-c-image-content">
              {imageUrl ? (
                <img src={imageUrl} alt="现场实景记录图主图" />
              ) : interactive ? (
                <span className="report-type-c-empty-hint report-type-c-edit-only">点击进入实景绘图 / 设置主图</span>
              ) : null}
            </div>
            {editOverlay ? <div className="report-type-c-edit-only">{editOverlay}</div> : null}
          </div>

          <div
            className={[
              'report-type-c-notes',
              zoneClass(interactive, highlightField === 'notes' || highlightField === 'date'),
            ].join(' ')}
            onClick={click('footer')}
          >
            <div className="report-type-c-note-line" onClick={click('footer', 'notes')}>
              <span className="note-label">说明：</span>
              <span className="note-body">{emptyHint(noteLines[0], '点击填写说明')}</span>
            </div>
            <div className="report-type-c-note-line">
              <span className="note-body">{noteLines[1]}</span>
            </div>
            <div className="report-type-c-note-line report-type-c-draw-time" onClick={click('footer', 'date')}>
              <span className="note-label">绘图时间：</span>
              <span className="note-body" style={{ flex: '0 1 auto', textAlign: 'left' }}>
                {emptyHint(drawTime, '填写日期')}
              </span>
            </div>
          </div>
        </div>

        <div
          className={[
            'report-type-c-signatures',
            zoneClass(interactive, ['surveyor', 'draftsperson', 'party', 'witness'].includes(highlightField ?? '')),
          ].join(' ')}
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
