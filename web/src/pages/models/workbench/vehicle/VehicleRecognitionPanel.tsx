import { App, Button, Checkbox, Input, Select, Space, Table, Tag, Tooltip } from 'antd'
import { useVehicleRecognitionStore } from '@/store/useVehicleRecognitionStore'
import type { WorkbenchMode } from '@/store/useWorkbenchContextStore'

const VEHICLE_TYPES = ['轿车', 'SUV', '面包车', '掀背车', 'MPV', '皮卡', '客车', '卡车', '旅行车', '未知']
const COLORS = ['白', '黑', '红', '蓝', '黄', '灰', '绿', '棕', '金', '橙', '未知']

interface Props {
  mode: WorkbenchMode
  embedded?: boolean
  onRecognize: () => void
  onExport: () => void
  onRestoreCamera: () => void
  onFocusVehicle: (id: string) => void
}

export function VehicleRecognitionPanel({ mode, embedded, onRecognize, onExport, onRestoreCamera, onFocusVehicle }: Props) {
  const { message } = App.useApp()
  const batch = useVehicleRecognitionStore((s) => s.batch)
  const records = useVehicleRecognitionStore((s) => s.records)
  const job = useVehicleRecognitionStore((s) => s.job)
  const jobError = useVehicleRecognitionStore((s) => s.jobError)
  const capturePreviewUrl = useVehicleRecognitionStore((s) => s.capturePreviewUrl)
  const labelsVisible = useVehicleRecognitionStore((s) => s.labelsVisible)
  const setLabelsVisible = useVehicleRecognitionStore((s) => s.setLabelsVisible)
  const canRecognize = useVehicleRecognitionStore((s) => s.canRecognize)
  const updateRecord = useVehicleRecognitionStore((s) => s.updateRecord)
  const removeRecord = useVehicleRecognitionStore((s) => s.removeRecord)
  const clearRecords = useVehicleRecognitionStore((s) => s.clearRecords)
  const undoEdit = useVehicleRecognitionStore((s) => s.undoEdit)

  const shellStyle = embedded
    ? { marginTop: 0, borderTop: 'none', paddingTop: 0 }
    : { marginTop: 20, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }

  return (
    <div style={shellStyle}>
      <h4>车辆识别</h4>
      <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>基于当前视角识别，结果需人工核验后写入报告。</p>
      {batch?.stale ? <Tag color="warning">结果已过期</Tag> : null}
      {embedded ? (
        <Space wrap style={{ marginTop: 8 }}>
          <Checkbox checked={labelsVisible} onChange={(e) => setLabelsVisible(e.target.checked)}>显示 3D 标签</Checkbox>
          <Tooltip title={canRecognize() ? undefined : '存在未应用裁切预览时不可识别'}>
            <Button size="small" loading={job === 'running'} disabled={!canRecognize()} onClick={onRecognize}>
              重新识别
            </Button>
          </Tooltip>
        </Space>
      ) : (
        <Space wrap style={{ marginTop: 8 }}>
          <Tooltip title={canRecognize() ? undefined : '存在未应用裁切预览时不可识别'}>
            <Button type="primary" loading={job === 'running'} disabled={!canRecognize()} onClick={onRecognize}>
              识别当前视角车辆
            </Button>
          </Tooltip>
          <Button onClick={onRestoreCamera} disabled={!batch}>返回识别视角</Button>
          <Button onClick={onExport} disabled={!batch || !records.length}>导出车辆标注图</Button>
          <Checkbox checked={labelsVisible} onChange={(e) => setLabelsVisible(e.target.checked)}>显示标签</Checkbox>
        </Space>
      )}
      {job === 'failed' && jobError ? <p style={{ color: 'var(--color-danger)' }}>{jobError}</p> : null}
      {capturePreviewUrl ? (
        <div style={{ marginTop: 8, position: 'relative', border: '1px solid var(--border-subtle)' }}>
          <img src={capturePreviewUrl} alt="识别截图" style={{ width: '100%', display: 'block' }} />
        </div>
      ) : null}
      <p style={{ marginTop: 8 }}>车辆 {records.length}</p>
      <Table
        size="small"
        rowKey="id"
        pagination={false}
        scroll={{ y: 180 }}
        dataSource={records}
        columns={[
          { title: '#', width: 40, render: (_, __, i) => i + 1 },
          {
            title: '车型',
            dataIndex: 'vehicleType',
            render: (_, r) =>
              mode === 'edit' ? (
                <Select size="small" value={r.vehicleType} options={VEHICLE_TYPES.map((v) => ({ value: v, label: v }))} onChange={(v) => updateRecord(r.id, { vehicleType: v })} />
              ) : (
                r.vehicleType
              ),
          },
          {
            title: '颜色',
            dataIndex: 'color',
            render: (_, r) =>
              mode === 'edit' ? (
                <Select size="small" value={r.color} options={COLORS.map((v) => ({ value: v, label: v }))} onChange={(v) => updateRecord(r.id, { color: v })} />
              ) : (
                r.color
              ),
          },
          {
            title: '车牌',
            dataIndex: 'plateText',
            render: (_, r) =>
              mode === 'edit' ? (
                <Input size="small" value={r.plateText} onChange={(e) => updateRecord(r.id, { plateText: e.target.value }, false)} onBlur={(e) => updateRecord(r.id, { plateText: e.target.value })} />
              ) : (
                r.plateText || '未识别'
              ),
          },
          {
            title: '置信度',
            render: (_, r) => (r.detConfidence != null ? r.detConfidence.toFixed(2) : '—'),
          },
          {
            title: '定位',
            render: (_, r) => (
              <Tag color={r.anchorStatus === 'anchored' ? 'success' : r.anchorStatus === 'stale' ? 'warning' : 'default'}>
                {r.anchorStatus === 'anchored' ? '已锚定' : r.anchorStatus === 'stale' ? '需复核' : '未定位'}
              </Tag>
            ),
          },
          {
            title: '操作',
            render: (_, r) => (
              <Space size="small">
                <Button type="link" size="small" disabled={r.anchorStatus !== 'anchored'} onClick={() => onFocusVehicle(r.id)}>
                  定位
                </Button>
                {mode === 'edit' ? (
                  <Button type="link" size="small" danger onClick={() => removeRecord(r.id)}>删</Button>
                ) : (
                  <Button type="link" size="small" onClick={() => message.info('请在编辑模式中修改')}>改</Button>
                )}
              </Space>
            ),
          },
        ]}
      />
      {mode === 'edit' ? (
        <Space style={{ marginTop: 8 }}>
          <Button size="small" onClick={() => undoEdit()}>撤销修改</Button>
          <Button size="small" danger onClick={() => clearRecords()}>清空结果</Button>
        </Space>
      ) : null}
    </div>
  )
}