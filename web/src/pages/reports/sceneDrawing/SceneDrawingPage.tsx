import { App, Button, Input, InputNumber, Modal, Select, Slider, Space, Switch, Tag, Tooltip, Upload } from 'antd'
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  Hand,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MessageSquare,
  MousePointer2,
  Redo2,
  Ruler,
  Save,
  Search,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { invalidateCalibration } from '@/domain/sceneDrawing/calibration'
import { MEASUREMENT_DISCLAIMER, SCENE_DIAGRAM_TITLES, type SceneDiagramKind } from '@/domain/sceneTypeCLayout'
import { SceneCanvas } from '@/pages/reports/sceneDrawing/SceneCanvas'
import { services } from '@/services'
import { blobKeyForDrawingUpload, putBlob } from '@/services/persistence/blobStore'
import type { Report, ScreenshotAsset } from '@/services/types'
import { useReportDraftStore } from '@/store/useReportDraftStore'
import { useSceneDrawingSessionStore, type SceneTool } from '@/store/useSceneDrawingSessionStore'
import { composeSceneDrawingToPng } from '@/utils/composeSceneDrawingPng'

const TOOLS: { id: SceneTool; label: string; icon: ReactNode }[] = [
  { id: 'select', label: '选择', icon: <MousePointer2 size={16} /> },
  { id: 'pan', label: '平移', icon: <Hand size={16} /> },
  { id: 'dimension', label: '尺寸', icon: <Ruler size={16} /> },
  { id: 'continuousDimension', label: '连续尺寸', icon: <Ruler size={16} /> },
  { id: 'text', label: '文字', icon: <Type size={16} /> },
  { id: 'callout', label: '引出线', icon: <MessageSquare size={16} /> },
  { id: 'arrow', label: '箭头', icon: <ArrowRight size={16} /> },
  { id: 'magnifier', label: '局部放大', icon: <Search size={16} /> },
  { id: 'calibrate', label: '校准', icon: <Maximize2 size={16} /> },
  { id: 'basemap', label: '底图编辑', icon: <Crop size={16} /> },
]

export default function SceneDrawingPage() {
  const { reportId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { message } = App.useApp()
  const editHref = (() => {
    const from = searchParams.get('from')
    const q = from ? `?from=${encodeURIComponent(from)}` : ''
    return `/reports/${reportId}/edit${q}`
  })()
  const [report, setReport] = useState<Report | null>(null)
  const [shots, setShots] = useState<ScreenshotAsset[]>([])
  const [basemapModal, setBasemapModal] = useState(false)

  const {
    doc,
    dirty,
    saving,
    tool,
    selectedIds,
    zoom,
    showGuide,
    load,
    setTool,
    setView,
    commit,
    undo,
    redo,
    setSaving,
    markClean,
    reset,
  } = useSceneDrawingSessionStore()

  useEffect(() => {
    void (async () => {
      const r = await services.reports.get(reportId)
      if (!r) return
      setReport(r)
      void services.models.screenshots(r.projectId).then(setShots)
      const drawing = await services.sceneDrawings.getOrCreate(reportId)
      load(drawing)
    })()
    return () => reset()
  }, [reportId, load, reset])

  const selected = useMemo(() => doc?.objects.find((o) => o.id === selectedIds[0]) ?? null, [doc, selectedIds])

  const saveOnly = async () => {
    if (!doc) return
    setSaving('saving')
    try {
      const saved = await services.sceneDrawings.save(doc)
      load(saved)
      markClean()
      message.success('实景绘图已保存')
    } catch {
      setSaving('error')
      message.error('保存失败，草稿仍在内存中')
    }
  }

  const saveAndApply = async () => {
    if (!doc || !report) return
    setSaving('saving')
    try {
      const fieldsDraft = useReportDraftStore.getState().fieldsDraft
      if (fieldsDraft) {
        await services.reports.update(report.id, { fields: fieldsDraft })
        useReportDraftStore.getState().hydrate(report.id, fieldsDraft)
      }
      const saved = await services.sceneDrawings.save(doc)
      const png = await composeSceneDrawingToPng(saved, 1)
      await services.sceneDrawings.saveAndApply(saved, png)
      markClean()
      message.success('已保存并应用到报告主图')
      navigate(editHref)
    } catch (err) {
      setSaving('error')
      message.error(`应用失败：${String(err)}`)
    }
  }

  const importLocal = async (file: File) => {
    if (!doc) return
    Modal.confirm({
      title: '替换底图',
      content: '替换底图将使现有校准失效，标注坐标可能需重新核对。是否继续？',
      onOk: async () => {
        const key = blobKeyForDrawingUpload(doc.id, `scene-${Date.now()}-${file.name}`)
        await putBlob(key, file, file.type || 'image/jpeg')
        const dims = await readImageSize(file)
        commit({
          type: 'setBasemap',
          originalImageAssetId: key,
          workingImageAssetId: key,
          width: dims.width,
          height: dims.height,
        })
        commit({
          type: 'setCalibration',
          calibration: invalidateCalibration(doc.calibration),
        })
        message.success('底图已导入（原图引用已保留在资产键中）')
        setBasemapModal(false)
        setTool('select')
      },
    })
  }

  const useShot = (shot: ScreenshotAsset) => {
    if (!doc) return
    const assetId = shot.imageAssetId || shot.blobKey
    if (!assetId) {
      message.error('截图无可用资源')
      return
    }
    Modal.confirm({
      title: '使用案件截图作为底图',
      content: '将使现有校准失效。是否继续？',
      onOk: () => {
        commit({
          type: 'setBasemap',
          originalImageAssetId: assetId,
          workingImageAssetId: assetId,
          width: doc.width,
          height: doc.height,
        })
        commit({ type: 'setCalibration', calibration: invalidateCalibration(doc.calibration) })
        setBasemapModal(false)
        message.success('已设置底图')
      },
    })
  }

  if (!report || !doc) {
    return <div style={{ padding: 24, color: 'var(--text-secondary)' }}>加载实景绘图…</div>
  }

  const status = saving === 'saving' ? '保存中' : saving === 'error' ? '保存失败' : dirty ? '未保存' : '已保存'
  const calLabel =
    doc.calibration.status === 'calibrated'
      ? '已校准'
      : doc.calibration.status === 'needs_recalibration'
        ? '需重新校准'
        : '未校准'

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, background: 'var(--bg-page)' }}>
      <header
        style={{
          flex: '0 0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-nav)',
          flexWrap: 'wrap',
        }}
      >
        <Button type="text" icon={<ArrowLeft size={16} />} onClick={() => navigate(editHref)}>
          返回报告
        </Button>
        <strong>{doc.name}</strong>
        <Tag>{SCENE_DIAGRAM_TITLES[doc.sceneDiagramKind]}</Tag>
        <Tag color={dirty || saving === 'error' ? 'warning' : 'success'}>{status}</Tag>
        <Tag color={doc.calibration.status === 'calibrated' ? 'success' : 'warning'}>{calLabel}</Tag>
        <div style={{ flex: 1 }} />
        <Space>
          <Tooltip title="撤销">
            <Button icon={<Undo2 size={14} />} onClick={() => undo()} />
          </Tooltip>
          <Tooltip title="重做">
            <Button icon={<Redo2 size={14} />} onClick={() => redo()} />
          </Tooltip>
          <Button icon={<ZoomOut size={14} />} onClick={() => setView({ zoom: Math.max(0.2, zoom * 0.9) })} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{Math.round(zoom * 100)}%</span>
          <Button icon={<ZoomIn size={14} />} onClick={() => setView({ zoom: Math.min(4, zoom * 1.1) })} />
          <Button onClick={() => setView({ zoom: 1, pan: { x: 40, y: 40 } })}>适应画布</Button>
          <Button icon={<Save size={14} />} onClick={() => void saveOnly()} loading={saving === 'saving'}>
            保存
          </Button>
          <Button type="primary" onClick={() => void saveAndApply()} loading={saving === 'saving'}>
            保存并应用
          </Button>
        </Space>
      </header>

      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <aside
          style={{
            width: 52,
            flex: '0 0 auto',
            borderRight: '1px solid var(--border-subtle)',
            background: 'var(--bg-panel)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '8px 0',
            gap: 4,
          }}
        >
          {TOOLS.map((t) => (
            <Tooltip key={t.id} title={t.label} placement="right">
              <Button
                type={tool === t.id ? 'primary' : 'text'}
                icon={t.icon}
                onClick={() => {
                  if (t.id === 'basemap') setBasemapModal(true)
                  setTool(t.id)
                }}
                style={{ width: 36, height: 36 }}
              />
            </Tooltip>
          ))}
          <Tooltip title="图层" placement="right">
            <Button type="text" icon={<Layers size={16} />} style={{ width: 36, height: 36 }} />
          </Tooltip>
        </aside>

        <SceneCanvas />

        <aside
          style={{
            width: 280,
            flex: '0 0 auto',
            borderLeft: '1px solid var(--border-subtle)',
            background: 'var(--bg-panel)',
            padding: 12,
            overflow: 'auto',
            minHeight: 0,
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 8 }}>属性</div>
          {!selected ? (
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <div>
                实景图类别
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={doc.sceneDiagramKind}
                  options={[
                    { value: 'real_scene', label: '现场实景记录图（C 型）' },
                    { value: 'overhead', label: '现场实景俯瞰记录图（D 型）' },
                  ]}
                  onChange={(v: SceneDiagramKind) => commit({ type: 'setSceneDiagramKind', sceneDiagramKind: v })}
                />
              </div>
              {doc.sceneDiagramKind === 'overhead' ? (
                <div>
                  拍摄高度 (mm)
                  <InputNumber
                    size="small"
                    style={{ width: '100%' }}
                    value={doc.captureHeightMm}
                    placeholder="未填写"
                    onChange={(v) =>
                      commit({
                        type: 'setCaptureHeight',
                        captureHeightMm: v == null ? undefined : Number(v),
                        heightSource: v == null ? 'unset' : 'user',
                      })
                    }
                  />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    来源：{doc.heightSource === 'unset' ? '未填写（禁止推断）' : doc.heightSource}
                  </div>
                </div>
              ) : null}
              <div>
                校准状态：{calLabel} · 单位 {doc.calibration.unit}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{MEASUREMENT_DISCLAIMER}</div>
              <div>
                定位方法提示{' '}
                <Switch checked={showGuide} onChange={(v) => setView({ showGuide: v })} />
              </div>
              {showGuide ? (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  1. 在影像上选定可复核的基准点；2. 用已知实地长度两点校准；3. 再绘制尺寸线。提示不能替代现场测量，也不会自动生成无来源尺寸。
                </div>
              ) : null}
              <div>
                亮度
                <Slider
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={doc.imageEdit.brightness}
                  onChange={(v) => commit({ type: 'setImageEdit', imageEdit: { ...doc.imageEdit, brightness: v } })}
                />
              </div>
              <div>
                对比度
                <Slider
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={doc.imageEdit.contrast}
                  onChange={(v) => commit({ type: 'setImageEdit', imageEdit: { ...doc.imageEdit, contrast: v } })}
                />
              </div>
              <div>
                饱和度
                <Slider
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={doc.imageEdit.saturation}
                  onChange={(v) => commit({ type: 'setImageEdit', imageEdit: { ...doc.imageEdit, saturation: v } })}
                />
              </div>
              <div>
                旋转 (°)
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={doc.imageEdit.rotationDeg}
                  options={[0, 90, 180, 270].map((d) => ({ value: d, label: `${d}°` }))}
                  onChange={(v) => {
                    commit({ type: 'setImageEdit', imageEdit: { ...doc.imageEdit, rotationDeg: v } })
                    if (v !== 0) {
                      commit({
                        type: 'setCalibration',
                        calibration: invalidateCalibration(doc.calibration),
                      })
                      message.warning('旋转后请重新校准')
                    }
                  }}
                />
              </div>
              <Button block icon={<ImageIcon size={14} />} onClick={() => setBasemapModal(true)}>
                选择/导入底图
              </Button>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                视频抽帧、激光扫描底图、图像拼接：当前未接入验证服务，请外部处理后导入。
              </div>
            </Space>
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <div>
                {selected.type} · {selected.id}
              </div>
              {(selected.type === 'dimension' || selected.type === 'continuousDimension') && (
                <div>
                  端点样式
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    value={selected.endpointStyle}
                    options={[
                      { value: 'arrow', label: '简明箭头' },
                      { value: 'dot', label: '圆点' },
                      { value: 'slash', label: '斜线' },
                    ]}
                    onChange={(endpointStyle) =>
                      commit({ type: 'updateObject', id: selected.id, patch: { endpointStyle } as never })
                    }
                  />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    端点样式为可选控件；条款号待对照 GA/T 49 正文确认
                  </div>
                </div>
              )}
              {(selected.type === 'text' || selected.type === 'callout') && (
                <Input
                  value={selected.type === 'text' ? selected.text : selected.text}
                  onChange={(e) =>
                    commit({ type: 'updateObject', id: selected.id, patch: { text: e.target.value } as never })
                  }
                />
              )}
              {selected.type === 'magnifier' && (
                <div>
                  放大倍率
                  <InputNumber
                    size="small"
                    min={1.5}
                    max={8}
                    step={0.5}
                    value={selected.magnification}
                    onChange={(v) =>
                      commit({
                        type: 'updateObject',
                        id: selected.id,
                        patch: { magnification: Number(v) || 2 } as never,
                      })
                    }
                  />
                </div>
              )}
              <div>
                透明度
                <Slider
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={selected.style.opacity}
                  onChange={(v) =>
                    commit({
                      type: 'updateObject',
                      id: selected.id,
                      patch: { style: { ...selected.style, opacity: v } } as never,
                    })
                  }
                />
              </div>
              <Button danger size="small" onClick={() => commit({ type: 'removeObjects', ids: [selected.id] })}>
                删除
              </Button>
            </Space>
          )}

          <div style={{ marginTop: 16, fontWeight: 600 }}>图层</div>
          <Space direction="vertical" style={{ width: '100%', marginTop: 8 }}>
            {[...doc.layers]
              .sort((a, b) => b.order - a.order)
              .map((layer) => (
                <div
                  key={layer.id}
                  style={{
                    display: 'flex',
                    gap: 6,
                    alignItems: 'center',
                    fontSize: 12,
                    padding: '4px 6px',
                    background: 'var(--bg-elevated)',
                    borderRadius: 4,
                  }}
                >
                  <Switch
                    size="small"
                    checked={layer.visible}
                    onChange={(visible) =>
                      commit({
                        type: 'setLayers',
                        layers: doc.layers.map((l) => (l.id === layer.id ? { ...l, visible } : l)),
                      })
                    }
                  />
                  <span style={{ flex: 1 }}>{layer.name}</span>
                </div>
              ))}
          </Space>
        </aside>
      </div>

      <footer
        style={{
          flex: '0 0 auto',
          padding: '4px 12px',
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-nav)',
          fontSize: 12,
          color: 'var(--text-muted)',
          display: 'flex',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <span>工具：{TOOLS.find((t) => t.id === tool)?.label}</span>
        <span>缩放：{Math.round(zoom * 100)}%</span>
        <span>单位：{doc.calibration.unit}</span>
        <span>校准：{calLabel}</span>
        <span>Space 平移 · Del 删除 · 编辑视图缩放不改变测量与纸面尺寸</span>
      </footer>

      <Modal title="底图来源" open={basemapModal} onCancel={() => setBasemapModal(false)} footer={null} width={480}>
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(file) => {
              void importLocal(file)
              return false
            }}
          >
            <Button block icon={<ImageIcon size={14} />}>
              本地图片导入
            </Button>
          </Upload>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>案件已关联截图</div>
          {shots.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>暂无截图</div>
          ) : (
            shots.slice(0, 12).map((s) => (
              <Button key={s.id} block onClick={() => useShot(s)}>
                {s.id}
              </Button>
            ))
          )}
          {report.mainImageAssetId ? (
            <Button
              block
              onClick={() => {
                commit({
                  type: 'setBasemap',
                  originalImageAssetId: report.mainImageAssetId,
                  workingImageAssetId: report.mainImageAssetId,
                  width: doc.width,
                  height: doc.height,
                })
                setBasemapModal(false)
              }}
            >
              使用报告当前主图
            </Button>
          ) : null}
        </Space>
      </Modal>

      <style>{`
        @media print {
          .scene-edit-chrome { display: none !important; }
        }
      `}</style>
    </div>
  )
}

function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 800 })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('无法读取图像尺寸'))
    }
    img.src = url
  })
}
