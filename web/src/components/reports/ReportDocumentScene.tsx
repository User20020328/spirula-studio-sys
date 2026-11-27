import type { Report } from '@/services/types'
import { MainImageFrame, ReportPage, splitNotes } from '@/components/reports/ReportDocumentShared'
import { REPORT_KIND_META } from '@/domain/reportTemplates'

export function ReportDocumentScene({ report, imageUrl }: { report: Report; imageUrl?: string }) {
  const f = report.fields
  const notePages = splitNotes(f.notes || '')
  const total = notePages.length
  return (
    <>
      {notePages.map((note, i) => (
        <ReportPage key={i} page={i + 1} total={total}>
          <h2 style={{ textAlign: 'center', marginTop: 0 }}>{REPORT_KIND_META.scene.documentTitle}</h2>
          <p style={{ textAlign: 'right', fontSize: 12 }}>编号：{report.code}</p>
          <table>
            <tbody>
              <tr>
                <th>事故地点</th>
                <td colSpan={3}>{f.place}</td>
              </tr>
              <tr>
                <th>到达时间</th>
                <td>{f.arrive}</td>
                <th>记录日期</th>
                <td>{f.date}</td>
              </tr>
              <tr>
                <th>天气</th>
                <td>{f.weather}</td>
                <th>路面情况</th>
                <td>{f.road}</td>
              </tr>
              <tr>
                <th>北向</th>
                <td colSpan={3}>{f.north}</td>
              </tr>
            </tbody>
          </table>
          {i === 0 ? <MainImageFrame src={imageUrl} alt="现场实景记录图主图" /> : null}
          <table style={{ marginTop: 8 }}>
            <tbody>
              <tr>
                <th>说明</th>
                <td style={{ whiteSpace: 'pre-wrap' }}>{note}</td>
              </tr>
              {i === total - 1 ? (
                <tr>
                  <th>签名</th>
                  <td>
                    勘查员 {f.surveyor} · 绘图员 {f.draftsperson} · 当事人 {f.party || '—'} · 见证人 {f.witness || '—'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </ReportPage>
      ))}
    </>
  )
}
