import { Button, Form, Input, Row, Col, Select, Space, Upload, Image, Tag } from 'antd'
import type { FormInstance } from 'antd/es/form'
import { REPORT_FIELD_LABELS } from '@/utils/reportFields'
import type { Report, ScreenshotAsset } from '@/services/types'

export type EditPanelTab = 'header' | 'surface' | 'footer' | 'source'

interface Props {
  tab: EditPanelTab
  form: FormInstance
  report: Report
  projectName?: string
  shots: ScreenshotAsset[]
  highlightField?: string | null
  thumbUrl?: string
  onReplaceShot: (shotId: string) => void
  onImportLocal: (file: File) => void
  onOpenDrawing: () => void
  onValuesChange: () => void
}

function Field({
  name,
  highlight,
  textarea,
}: {
  name: string
  highlight?: string | null
  textarea?: boolean
}) {
  return (
    <Form.Item
      name={name}
      label={REPORT_FIELD_LABELS[name] ?? name}
      style={
        highlight === name
          ? { background: 'rgba(49,133,255,0.12)', borderRadius: 6, padding: '4px 8px' }
          : undefined
      }
    >
      {textarea ? <Input.TextArea rows={3} /> : <Input />}
    </Form.Item>
  )
}

export function ReportEditPropertyPanel({
  tab,
  form,
  report,
  projectName,
  shots,
  highlightField,
  thumbUrl,
  onReplaceShot,
  onImportLocal,
  onOpenDrawing,
  onValuesChange,
}: Props) {
  const show = (t: EditPanelTab) => (tab === t ? undefined : { display: 'none' as const })

  return (
    <Form form={form} layout="vertical" size="small" onValuesChange={onValuesChange} style={{ padding: '0 4px' }}>
      <div style={show('header')}>
        <div style={{ marginBottom: 12, color: 'var(--text-secondary)', fontSize: 12 }}>
          模板：{report.name} · {report.code}
        </div>
        <Field name="place" highlight={highlightField} />
        <Row gutter={8}>
          <Col span={12}>
            <Field name="arrive" highlight={highlightField} />
          </Col>
          <Col span={12}>
            <Field name="weather" highlight={highlightField} />
          </Col>
        </Row>
        <Row gutter={8}>
          <Col span={12}>
            <Field name="road" highlight={highlightField} />
          </Col>
          <Col span={12}>
            <Field name="north" highlight={highlightField} />
          </Col>
        </Row>
      </div>

      <div style={show('surface')}>
        <div style={{ marginBottom: 12 }}>
          {thumbUrl ? (
            <Image src={thumbUrl} width="100%" style={{ borderRadius: 6, maxHeight: 140, objectFit: 'contain' }} />
          ) : (
            <div
              style={{
                height: 100,
                border: '1px dashed var(--border-subtle)',
                borderRadius: 6,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
                fontSize: 12,
              }}
            >
              尚未设置主图
            </div>
          )}
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
            {report.drawingDocumentId ? (
              <Tag color="blue">已关联绘图文档</Tag>
            ) : report.sourceScreenshotId ? (
              <Tag>来源截图</Tag>
            ) : report.mainImageAssetId ? (
              <Tag>已设置主图</Tag>
            ) : (
              <Tag>无主图</Tag>
            )}
          </div>
        </div>
        <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
          {report.kind === 'scene' ? (
            <>
              <Form.Item name="sceneDiagramKind" label="实景图类别（须显式选择）">
                <Select
                  options={[
                    { value: 'real_scene', label: '现场实景记录图（C 型）' },
                    { value: 'overhead', label: '现场实景俯瞰记录图（D 型）' },
                  ]}
                />
              </Form.Item>
              <Form.Item noStyle shouldUpdate={(p, c) => p.sceneDiagramKind !== c.sceneDiagramKind}>
                {() =>
                  form.getFieldValue('sceneDiagramKind') === 'overhead' ? (
                    <Form.Item name="captureHeight" label="拍摄高度(mm)">
                      <Input placeholder="未填写则不推断、不伪造" />
                    </Form.Item>
                  ) : null
                }
              </Form.Item>
              <Form.Item name="borderMm" label="图框线宽(mm，1.0～1.5)">
                <Select
                  options={[
                    { value: '1.0', label: '1.0' },
                    { value: '1.2', label: '1.2' },
                    { value: '1.5', label: '1.5' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="drawTime" label="绘图时间">
                <Input placeholder="可与记录日期分开填写" />
              </Form.Item>
              <Form.Item name="sceneDrawingDocumentId" hidden>
                <Input />
              </Form.Item>
            </>
          ) : null}
          <Button type="primary" block onClick={onOpenDrawing}>
            {report.kind === 'scene'
              ? report.fields.sceneDrawingDocumentId
                ? '编辑实景绘图'
                : '新建实景绘图'
              : report.drawingDocumentId
                ? '编辑现有绘图'
                : '新建现场绘图'}
          </Button>
          <Select
            allowClear
            placeholder="选择本案截图作为主图"
            style={{ width: '100%' }}
            value={report.sourceScreenshotId}
            options={shots
              .filter((s) => s.projectId === report.projectId)
              .map((s) => ({ value: s.id, label: s.name ?? s.id }))}
            onChange={(v) => v && onReplaceShot(v)}
          />
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(file) => {
              onImportLocal(file)
              return false
            }}
          >
            <Button block>导入本地图片</Button>
          </Upload>
        </Space>
        {report.kind === 'record' ? (
          <>
            <Field name="plan_unit" highlight={highlightField} />
            <Field name="scale" highlight={highlightField} />
            <Field name="baseline" highlight={highlightField} />
            <Form.Item name="scaleVerified" label={REPORT_FIELD_LABELS.scaleVerified}>
              <Select
                options={[
                  { value: 'false', label: '未验证' },
                  { value: 'true', label: '已验证' },
                ]}
              />
            </Form.Item>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              比例说明文字不会自动变为“已校准”；真实长度需在绘图中两点标定。
            </p>
          </>
        ) : null}
        {/* scene 也挂载这些字段以免丢失 */}
        {report.kind !== 'record' ? (
          <>
            <Form.Item name="plan_unit" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="scale" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="baseline" hidden>
              <Input />
            </Form.Item>
            <Form.Item name="scaleVerified" hidden>
              <Input />
            </Form.Item>
          </>
        ) : null}
      </div>

      <div style={show('footer')}>
        <Field name="notes" highlight={highlightField} textarea />
        <Field name="date" highlight={highlightField} />
        <Row gutter={8}>
          <Col span={12}>
            <Field name="surveyor" highlight={highlightField} />
          </Col>
          <Col span={12}>
            <Field name="draftsperson" highlight={highlightField} />
          </Col>
        </Row>
        <Row gutter={8}>
          <Col span={12}>
            <Field name="party" highlight={highlightField} />
          </Col>
          <Col span={12}>
            <Field name="witness" highlight={highlightField} />
          </Col>
        </Row>
      </div>

      <div style={show('source')}>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <div>案件：{projectName ?? report.projectId}</div>
          <div>类型：{report.kind}</div>
          <div>状态：{report.status}</div>
          <div>主图：{report.mainImageAssetId ?? '未设置'}</div>
          <div>绘图文档：{report.drawingDocumentId ?? '无'}</div>
          <div>模型：{report.sourceModelId ?? '—'}</div>
          <div>截图：{report.sourceScreenshotId ?? '—'}</div>
        </div>
      </div>
    </Form>
  )
}
