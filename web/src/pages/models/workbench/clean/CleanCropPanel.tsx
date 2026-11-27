import { Alert, Button, InputNumber, Modal, Radio, Select, Slider, Space } from 'antd'
import { analyzeFloaters } from '@/domain/workbench/floaters'
import type { HeightAxis, HeightMode } from '@/domain/workbench/crop/heightCut'
import { validateHeightCut } from '@/domain/workbench/crop/heightCut'
import type { DemoPoint } from '@/domain/workbench/demoSplatDocument'
import { previewDeleteCount, useEditSessionStore } from '@/store/useEditSessionStore'
import type { CropScope } from '@/domain/workbench/crop/heightCut'
import type { CleanCropTab } from '@/pages/models/workbench/types'
import { CLEAN_CROP_LABELS } from '@/pages/models/workbench/types'
import { CleanBySelectionPanel } from '@/pages/models/workbench/clean/CleanBySelectionPanel'
import type { DemoSplatDocument } from '@/domain/workbench/demoSplatDocument'

const AXES: HeightAxis[] = ['+X', '-X', '+Y', '-Y', '+Z', '-Z']

export function CleanCropPanel({
  demoDoc,
  demoDocPoints,
  activeTab,
  getCamera,
}: {
  demoDoc: DemoSplatDocument
  demoDocPoints: DemoPoint[]
  activeTab: CleanCropTab
  getCamera: () => import('three').Camera | null
}) {
  const activePreview = useEditSessionStore((s) => s.activePreview)
  const heightCutParams = useEditSessionStore((s) => s.heightCutParams)
  const radiusClipParams = useEditSessionStore((s) => s.radiusClipParams)
  const floaterCandidate = useEditSessionStore((s) => s.floaterCandidate)
  const deleted = useEditSessionStore((s) => s.doc?.deleted)

  const runFloaters = () => {
    const doc = useEditSessionStore.getState().doc
    if (!doc) return
    const result = analyzeFloaters(demoDocPoints, doc.deleted, { cellSize: 0.35, keepLargestN: 1 })
    useEditSessionStore.getState().setFloaterCandidate(result.candidate)
  }

  const heightErr = validateHeightCut(heightCutParams)
  const previewN = previewDeleteCount()

  const tabBody = (() => {
    switch (activeTab) {
      case 'sel':
        return <CleanBySelectionPanel doc={demoDoc} getCamera={getCamera} />
      case 'float':
        return (
          <Space direction="vertical" style={{ width: '100%' }}>
            <p style={{ fontSize: 12 }}>保留最大主体区域，其余为候选（不自动删除）。</p>
            <Button onClick={runFloaters}>分析连通区域</Button>
            <Button disabled={!floaterCandidate} onClick={() => useEditSessionStore.getState().applyFloaterCandidateToSelection()}>
              候选加入选区
            </Button>
            <Button
              type="primary"
              danger
              disabled={!floaterCandidate}
              onClick={() => {
                if (!floaterCandidate) return
                const n = floaterCandidate.reduce((s, v) => s + v, 0)
                Modal.confirm({
                  title: '删除漂浮点候选',
                  content: `删除 ${n} 个候选点？`,
                  okType: 'danger',
                  onOk: () => useEditSessionStore.getState().applyDeleteMask(floaterCandidate, `漂浮点 (${n})`),
                })
              }}
            >
              确认删除候选
            </Button>
          </Space>
        )
      case 'height':
        return (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Select
              value={heightCutParams.axis}
              options={AXES.map((a) => ({ value: a, label: a }))}
              onChange={(axis) => useEditSessionStore.getState().setHeightCutParams({ axis })}
            />
            <label>基准面</label>
            <InputNumber
              style={{ width: '100%' }}
              value={heightCutParams.base}
              onChange={(v) => useEditSessionStore.getState().setHeightCutParams({ base: v ?? 0 })}
            />
            <Radio.Group
              value={heightCutParams.mode}
              onChange={(e) => useEditSessionStore.getState().setHeightCutParams({ mode: e.target.value as HeightMode })}
            >
              <Radio value="below">保留下方</Radio>
              <Radio value="above">保留上方</Radio>
              <Radio value="band">保留区间</Radio>
            </Radio.Group>
            {heightCutParams.mode === 'band' ? (
              <Slider
                range
                min={-4}
                max={4}
                step={0.05}
                value={[heightCutParams.lower, heightCutParams.upper]}
                onChange={(v) => useEditSessionStore.getState().setHeightCutParams({ lower: v[0], upper: v[1] })}
              />
            ) : (
              <InputNumber
                style={{ width: '100%' }}
                value={heightCutParams.mode === 'below' ? heightCutParams.lower : heightCutParams.upper}
                onChange={(v) =>
                  useEditSessionStore.getState().setHeightCutParams(
                    heightCutParams.mode === 'below' ? { lower: v ?? 0 } : { upper: v ?? 0 },
                  )
                }
              />
            )}
            <Radio.Group
              value={heightCutParams.scope}
              onChange={(e) => useEditSessionStore.getState().setHeightCutParams({ scope: e.target.value as CropScope })}
            >
              <Radio value="whole">整个模型</Radio>
              <Radio value="selection">仅选中</Radio>
            </Radio.Group>
            {heightErr ? <Alert type="error" message={heightErr} /> : null}
            <Space wrap>
              <Button onClick={() => useEditSessionStore.getState().previewHeightCut(demoDocPoints)}>预览</Button>
              <Button type="primary" disabled={!!heightErr || activePreview !== 'height'} onClick={() => useEditSessionStore.getState().applyHeightCutPreview(demoDocPoints)}>
                应用
              </Button>
              <Button onClick={() => useEditSessionStore.getState().clearPreview()}>取消预览</Button>
            </Space>
          </Space>
        )
      case 'radius':
        return (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Radio.Group
              value={radiusClipParams.shape}
              onChange={(e) => useEditSessionStore.getState().setRadiusClipParams({ shape: e.target.value })}
            >
              <Radio value="sphere">球形</Radio>
              <Radio value="cylinder">圆柱</Radio>
            </Radio.Group>
            <Button onClick={() => useEditSessionStore.getState().setPickRadiusCenter(true)}>拾取中心（点选表面）</Button>
            <InputNumber addonBefore="半径" value={radiusClipParams.radius} min={0.01} onChange={(v) => useEditSessionStore.getState().setRadiusClipParams({ radius: v ?? 1 })} />
            <Radio.Group value={radiusClipParams.keep} onChange={(e) => useEditSessionStore.getState().setRadiusClipParams({ keep: e.target.value })}>
              <Radio value="inside">保留内部</Radio>
              <Radio value="outside">保留外部</Radio>
            </Radio.Group>
            <Space wrap>
              <Button onClick={() => useEditSessionStore.getState().previewRadiusClip(demoDocPoints)}>预览</Button>
              <Button type="primary" disabled={activePreview !== 'radius'} onClick={() => useEditSessionStore.getState().applyRadiusClipPreview()}>
                应用
              </Button>
              <Button onClick={() => useEditSessionStore.getState().clearPreview()}>取消预览</Button>
            </Space>
          </Space>
        )
      default:
        return null
    }
  })()

  return (
    <div>
      <h4 style={{ marginBottom: 8 }}>{CLEAN_CROP_LABELS[activeTab]}</h4>
      {activeTab !== 'sel' ? (
        <Alert type="info" showIcon message="流程：选取 → 检查 → 预览 → 确认。预览基于当前可见抽样点。" style={{ marginBottom: 8 }} />
      ) : null}
      {activePreview ? (
        <Alert type="warning" showIcon message={`预览进行中（${activePreview}），预计删除 ${previewN} 点`} style={{ marginBottom: 8 }} />
      ) : null}
      {tabBody}
      <p style={{ fontSize: 11, marginTop: 8 }}>已删除锁定：{deleted?.reduce((s, v) => s + v, 0) ?? 0}</p>
    </div>
  )
}