import { Alert, App, Button, Checkbox, Collapse, Divider, Form, Input, InputNumber, Row, Col, Select, Slider, Space, Tag } from 'antd'
import { useWorkbenchViewStore } from '@/store/useWorkbenchViewStore'
import { useEditSessionStore } from '@/store/useEditSessionStore'
import { useWorkbenchSessionStore } from '@/store/useWorkbenchSessionStore'
import { useWorkbenchTransformStore, type TransformGizmoMode } from '@/store/useWorkbenchTransformStore'
import type { ModelAsset } from '@/services/types'
import type { WorkbenchCapabilities } from '@/domain/workbench/capabilities'
import type { Placement } from '@/domain/workbench/editOps'
import { defaultPlacement } from '@/domain/workbench/editOps'
import { useEffect } from 'react'

const HALF_PI = Math.PI / 2

function commitPlacement(before: Placement, after: Placement, label: string) {
  if (
    before.tx === after.tx &&
    before.ty === after.ty &&
    before.tz === after.tz &&
    before.rx === after.rx &&
    before.ry === after.ry &&
    before.rz === after.rz &&
    before.scale === after.scale
  ) {
    return
  }
  useEditSessionStore.getState().pushOp({
    type: 'placement',
    before,
    after,
    label,
  })
}

export function BrowsePanel({ model }: { model: ModelAsset }) {
  const layers = useWorkbenchViewStore((s) => s.layerVisibility)
  const setLayer = useWorkbenchViewStore((s) => s.setLayer)
  const display = useWorkbenchViewStore((s) => s.displaySettings)
  const setDisplay = useWorkbenchViewStore((s) => s.setDisplay)

  return (
    <div>
      <h4>模型信息</h4>
      <p>{model.name}</p>
      <p>格式：{model.format}</p>
      <p>声明高斯：{model.gaussianCount?.toLocaleString() ?? '—'}</p>
      <h4 style={{ marginTop: 16 }}>图层</h4>
      {(Object.keys(layers) as (keyof typeof layers)[]).map((k) => (
        <div key={k} style={{ marginBottom: 6 }}>
          <Checkbox checked={layers[k]} onChange={(e) => setLayer(k, e.target.checked)}>
            {k}
          </Checkbox>
        </div>
      ))}
      <h4 style={{ marginTop: 16 }}>显示设置（仅视口）</h4>
      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>不改变模型颜色属性</p>
      <label>背景色</label>
      <Input value={display.background} onChange={(e) => setDisplay({ background: e.target.value })} style={{ marginBottom: 8 }} />
      <label>曝光 {display.exposure.toFixed(2)}</label>
      <Slider min={0.5} max={2} step={0.05} value={display.exposure} onChange={(v) => setDisplay({ exposure: v })} />
    </div>
  )
}

function GizmoModeButtons() {
  const mode = useWorkbenchTransformStore((s) => s.gizmoMode)
  const setMode = useWorkbenchTransformStore((s) => s.setGizmoMode)
  const items: { key: TransformGizmoMode; label: string; shortcut: string }[] = [
    { key: 'translate', label: '移动', shortcut: 'G' },
    { key: 'rotate', label: '旋转', shortcut: 'R' },
    { key: 'scale', label: '缩放', shortcut: 'S' },
  ]
  return (
  <Space.Compact style={{ width: '100%', marginBottom: 12 }}>
    {items.map((it) => (
      <Button key={it.key} type={mode === it.key ? 'primary' : 'default'} block onClick={() => setMode(it.key)}>
        {it.label} ({it.shortcut})
      </Button>
    ))}
  </Space.Compact>
  )
}

export function TransformPanel() {
  const { message } = App.useApp()
  const doc = useEditSessionStore((s) => s.doc)
  const placement = doc?.placement
  const pivot = useWorkbenchTransformStore((s) => s.pivot)
  const setPivot = useWorkbenchTransformStore((s) => s.setPivot)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return
      if (e.key === 'g' || e.key === 'G') useWorkbenchTransformStore.getState().setGizmoMode('translate')
      if (e.key === 'r' || e.key === 'R') useWorkbenchTransformStore.getState().setGizmoMode('rotate')
      if (e.key === 's' || e.key === 'S') useWorkbenchTransformStore.getState().setGizmoMode('scale')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!placement) return null

  const patch = (p: Partial<Placement>, label = '调整变换') => {
    const before = { ...placement }
    const after = { ...placement, ...p }
    useEditSessionStore.getState().setPlacement(after)
    commitPlacement(before, after, label)
  }

  const rotate90 = (axis: 'x' | 'y' | 'z', sign: 1 | -1) => {
    const key = axis === 'x' ? 'rx' : axis === 'y' ? 'ry' : 'rz'
    patch({ [key]: placement[key] + sign * HALF_PI }, `绕 ${axis.toUpperCase()} 轴旋转 90°`)
  }

  return (
    <div>
      <Divider orientation="left" plain style={{ marginTop: 0 }}>
        移动、旋转、缩放
      </Divider>
      <GizmoModeButtons />
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
        视口中将出现彩色 Gizmo，拖动箭头/环以变换点云。
      </p>
      <Row gutter={8} align="middle" style={{ marginBottom: 12 }}>
        <Col span={16}>
          <Select
            style={{ width: '100%' }}
            value={pivot}
            onChange={setPivot}
            options={[
              { value: 'median', label: '中位点' },
              { value: 'origin', label: '原点' },
            ]}
          />
        </Col>
        <Col span={8}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>轴心</span>
        </Col>
      </Row>

      <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--text-secondary)' }}>90° 旋转</div>
      <Row gutter={[6, 6]} style={{ marginBottom: 16 }}>
        {(['x', 'y', 'z'] as const).flatMap((axis) =>
          ([1, -1] as const).map((sign) => (
            <Col span={8} key={`${axis}${sign}`}>
              <Button size="small" block onClick={() => rotate90(axis, sign)}>
                {axis.toUpperCase()} {sign > 0 ? '+' : '−'}90°
              </Button>
            </Col>
          )),
        )}
      </Row>

      <Divider orientation="left" plain>
        对齐
      </Divider>
      <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }}>
        <Button block onClick={() => patch({ rx: 0, ry: 0, rz: 0 }, '自动对齐')}>
          自动对齐
        </Button>
        <Button
          block
          onClick={() => {
            useWorkbenchViewStore.getState().applyPreset('top')
            message.info('已切换俯瞰视角（相机）')
          }}
        >
          俯瞰视角
        </Button>
        <Row gutter={8}>
          <Col span={12}>
            <Button block size="small" onClick={() => message.info('请在视口中点击地面点以拾取')}>
              点击地面
            </Button>
          </Col>
          <Col span={12}>
            <Button block size="small" onClick={() => message.info('请在视口中点击墙角')}>
              点击墙角
            </Button>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col span={12}>
            <Button block size="small" onClick={() => patch({ tx: 0, ty: 0, tz: 0 }, '原点对齐')}>
              点击原点
            </Button>
          </Col>
          <Col span={12}>
            <Button
              block
              size="small"
              onClick={() => message.info('将当前选区作为地面基准')}
            >
              以所选为地面
            </Button>
          </Col>
        </Row>
      </Space>

      <Divider orientation="left" plain>
        位置与姿态
      </Divider>
      <label>平移 X / Y / Z</label>
      <Row gutter={8}>
        {(['tx', 'ty', 'tz'] as const).map((k) => (
          <Col span={8} key={k}>
            <InputNumber
              size="small"
              style={{ width: '100%', marginBottom: 8 }}
              value={placement[k]}
              step={0.1}
              onChange={(v) => patch({ [k]: v ?? 0 })}
            />
          </Col>
        ))}
      </Row>
      <label>旋转 X / Y / Z（弧度）</label>
      <Row gutter={8}>
        {(['rx', 'ry', 'rz'] as const).map((k) => (
          <Col span={8} key={k}>
            <InputNumber
              size="small"
              style={{ width: '100%', marginBottom: 8 }}
              value={placement[k]}
              step={0.05}
              onChange={(v) => patch({ [k]: v ?? 0 })}
            />
          </Col>
        ))}
      </Row>
      <label>统一缩放</label>
      <InputNumber
        style={{ width: '100%', marginBottom: 8 }}
        value={placement.scale}
        min={0.1}
        max={5}
        step={0.05}
        onChange={(v) => patch({ scale: v ?? 1 })}
      />
      <Button
        onClick={() => {
          const d = defaultPlacement()
          patch(d, '重置位置与姿态')
        }}
      >
        重置位置与姿态
      </Button>
    </div>
  )
}

export function MeasurePanel({ mode }: { mode: 'view' | 'edit' }) {
  const [form] = Form.useForm()
  const calPoints = useWorkbenchSessionStore((s) => s.calibrationPoints)
  const measurements = useWorkbenchSessionStore((s) => s.measurements)
  const applyCal = useWorkbenchSessionStore((s) => s.applyCalibrationFromPoints)
  const setCalibration = useWorkbenchSessionStore((s) => s.setCalibration)

  return (
    <div>
      <h4>测距标定</h4>
      <Alert type="warning" showIcon message="标定与测量仅当前会话有效，不写入 PLY" style={{ marginBottom: 8 }} />
      <p>参考点：{calPoints.length}/2</p>
      {mode === 'edit' ? (
        <Form
          form={form}
          layout="vertical"
          onFinish={(v) => {
            if (applyCal(v.realDistance, v.unit ?? 'm')) form.resetFields()
          }}
        >
          <Form.Item name="realDistance" label="已知距离" rules={[{ required: true }]}>
            <InputNumber min={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="unit" label="单位" initialValue="m">
            <Input />
          </Form.Item>
          <Button htmlType="submit" type="primary" size="small" disabled={calPoints.length < 2}>
            应用标定
          </Button>
        </Form>
      ) : (
        <p style={{ fontSize: 12 }}>查看模式：仅浏览已有测量</p>
      )}
      <Button size="small" style={{ marginTop: 8 }} onClick={() => { setCalibration(null); useWorkbenchSessionStore.getState().setCalibrationPoints([]) }}>
        重新标定
      </Button>
      <h4 style={{ marginTop: 16 }}>测量列表</h4>
      {measurements.map((m) => (
        <div key={m.id} style={{ fontSize: 12, marginBottom: 6 }}>
          {m.needsReview ? <Tag color="warning">需复核</Tag> : null}
          {m.calibrated && m.physicalDistance != null
            ? `${m.physicalDistance.toFixed(3)} ${m.unit}`
            : `场景单位 ${m.screenDistance?.toFixed(3) ?? '—'}`}
        </div>
      ))}
      <Button size="small" onClick={() => useWorkbenchSessionStore.getState().clearMeasurements()}>清空</Button>
    </div>
  )
}

export function AnnotatePanel() {
  const annotations = useWorkbenchSessionStore((s) => s.annotations)
  return (
    <div>
      <h4>标注</h4>
      <p style={{ fontSize: 12 }}>点击视口添加点位；会话内有效</p>
      <ul style={{ fontSize: 12, paddingLeft: 16 }}>
        {annotations.map((a) => (
          <li key={a.id}>
            {a.text ?? a.type} <Button type="link" size="small" danger onClick={() => useWorkbenchSessionStore.getState().removeAnnotation(a.id)}>删</Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AdvancedPanel({ caps }: { caps: WorkbenchCapabilities }) {
  return (
    <Collapse
      style={{ marginTop: 16 }}
      items={[
        {
          key: 'adv',
          label: '高级工具',
          children: (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button disabled={!caps.geometryEdit}>{caps.reason ?? '待真实高斯属性'}</Button>
              <Button disabled>按不透明度筛选</Button>
              <Button disabled>漂浮点清理</Button>
              <Button disabled>颜色/亮度写入模型</Button>
            </Space>
          ),
        },
      ]}
    />
  )
}

export function WorkbenchRightPanel({ model }: { model: ModelAsset }) {
  return (
    <div>
      <BrowsePanel model={model} />
    </div>
  )
}