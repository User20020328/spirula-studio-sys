import { App, Button, Input, InputNumber, Select, Slider, Space, Switch, Tag, Tooltip, Upload } from 'antd'
import {
  ArrowLeft,
  ArrowRight,
  Circle,
  FlipHorizontal2,
  FlipVertical2,
  Hand,
  Image as ImageIcon,
  Lock,
  Minus,
  MousePointer2,
  Redo2,
  Save,
  Square,
  Type,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
  Ruler,
  Spline,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DrawingCanvas } from '@/pages/reports/drawing/DrawingCanvas'
import {
  GBT_SYMBOL_DISCLAIMER,
  GBT_SYMBOLS,
  GBT_UI_CATEGORIES,
  resolveGbtSymbolHref,
  searchGbtSymbols,
} from '@/domain/drawing/gbtSymbolCatalog'
import { LINE_STYLE_DEFS, type LineStyleCode } from '@/domain/drawing/lineStyles'
import { services } from '@/services'
import { useDrawingSessionStore } from '@/store/useDrawingSessionStore'
import { useReportDraftStore } from '@/store/useReportDraftStore'
import { composeDrawingToPng } from '@/utils/composeDrawingPng'
import { blobKeyForDrawingUpload, putBlob } from '@/services/persistence/blobStore'
import { cloneObject, flipObject, isObjectEditable } from '@/domain/drawing/geometry'
import type { DrawingTool } from '@/domain/drawing/types'
import type { Report } from '@/services/types'

const TOOLS: { id: DrawingTool; label: string; icon: ReactNode }[] = [
  { id: 'select', label: '选择', icon: <MousePointer2 size={16} /> },
  { id: 'pan', label: '平移', icon: <Hand size={16} /> },
  { id: 'linework', label: '图线', icon: <Spline size={16} /> },
  { id: 'rect', label: '矩形', icon: <Square size={16} /> },
  { id: 'ellipse', label: '椭圆', icon: <Circle size={16} /> },
  { id: 'arrow', label: '箭头', icon: <ArrowRight size={16} /> },
  { id: 'text', label: '文字', icon: <Type size={16} /> },
  { id: 'dimension', label: '尺寸', icon: <Ruler size={16} /> },
  { id: 'basemap', label: '底图', icon: <ImageIcon size={16} /> },
]

export default function DrawingPage() {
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
  const [symbolOpen, setSymbolOpen] = useState(true)
  const [symbolGroup, setSymbolGroup] = useState('机动车')
  const [symbolQuery, setSymbolQuery] = useState('')
  const [knownLen, setKnownLen] = useState(10)

  const {
    doc,
    dirty,
    saving,
    tool,
    selectedIds,
    zoom,
    showGrid,
    snap,
    defaultLineStyleCode,
    lineDrawMode,
    activeLayerId,
    load,
    setTool,
    setView,
    setPendingSymbol,
    setDefaultLineStyleCode,
    setLineDrawMode,
    setActiveLayerId,
    commit,
    undo,
    redo,
    setSaving,
    markClean,
    reset,
  } = useDrawingSessionStore()

  useEffect(() => {
    if (tool === 'linework') setSymbolOpen(true)
  }, [tool])

  const filteredSymbols = useMemo(
    () => searchGbtSymbols(symbolQuery, symbolGroup),
    [symbolQuery, symbolGroup],
  )

  useEffect(() => {
    void (async () => {
      const r = await services.reports.get(reportId)
      if (!r) return
      setReport(r)
      const drawing = await services.drawings.getOrCreate(reportId)
      load(drawing)
    })()
    return () => reset()
  }, [reportId, load, reset])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void saveOnly()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const selected = useMemo(() => doc?.objects.find((o) => o.id === selectedIds[0]) ?? null, [doc, selectedIds])

  const saveOnly = async () => {
    if (!doc) return
    setSaving('saving')
    try {
      const saved = await services.drawings.save(doc)
      load(saved)
      markClean()
      message.success('绘图已保存')
    } catch {
      setSaving('error')
      message.error('保存失败，草稿仍在内存中')
    }
  }

  const saveAndApply = async () => {
    if (!doc || !report) return
    setSaving('saving')
    try {
      // 先保存报告字段草稿（若有）
      const fieldsDraft = useReportDraftStore.getState().fieldsDraft
      if (fieldsDraft) {
        await services.reports.update(report.id, { fields: fieldsDraft })
        useReportDraftStore.getState().hydrate(report.id, fieldsDraft)
      }
      const saved = await services.drawings.save(doc)
      const png = await composeDrawingToPng(saved, 1)
      await services.drawings.saveAndApply(saved, png)
      markClean()
      message.success('已保存并应用到报告主图')
      navigate(editHref)
    } catch (err) {
      setSaving('error')
      message.error(`应用失败：${String(err)}`)
    }
  }

  const importBasemap = async (file: File) => {
    if (!doc) return
    const key = blobKeyForDrawingUpload(doc.id, `bg-${Date.now()}-${file.name}`)
    await putBlob(key, file, file.type || 'image/png')
    commit({
      type: 'setBackground',
      background: {
        kind: 'image',
        imageAssetId: key,
        opacity: 1,
        locked: true,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      },
    })
    message.success('底图已导入（已锁定，可在属性中调整透明度）')
    setTool('select')
  }

  if (!report || !doc) {
    return <div style={{ padding: 24, color: 'var(--text-secondary)' }}>加载绘图…</div>
  }

  const status = saving === 'saving' ? '保存中' : saving === 'error' ? '保存失败' : dirty ? '未保存' : '已保存'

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
        <Tag>{REPORT_KIND_LABEL(report.kind)}</Tag>
        <Tag color={dirty || saving === 'error' ? 'warning' : 'success'}>{status}</Tag>
        <Tag>{doc.calibration.status === 'calibrated' ? '比例已校准' : '未校准'}</Tag>
        <div style={{ flex: 1 }} />
        <Space>
          <Tooltip title="撤销">
            <Button icon={<Undo2 size={14} />} onClick={() => undo()} />
          </Tooltip>
          <Tooltip title="重做">
            <Button icon={<Redo2 size={14} />} onClick={() => redo()} />
          </Tooltip>
          <Button icon={<ZoomOut size={14} />} onClick={() => setView({ zoom: Math.max(0.25, zoom * 0.9) })} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{Math.round(zoom * 100)}%</span>
          <Button icon={<ZoomIn size={14} />} onClick={() => setView({ zoom: Math.min(3, zoom * 1.1) })} />
          <Button onClick={() => setView({ zoom: 1, pan: { x: 40, y: 40 } })}>适应画布</Button>
          <Button icon={<Save size={14} />} onClick={() => void saveOnly()} loading={saving === 'saving'}>
            保存绘图
          </Button>
          <Button type="primary" onClick={() => void saveAndApply()} loading={saving === 'saving'}>
            保存并应用到报告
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
                onClick={() => setTool(t.id)}
                style={{ width: 36, height: 36 }}
              />
            </Tooltip>
          ))}
          <Tooltip title="场景图符" placement="right">
            <Button
              type={symbolOpen && tool !== 'linework' ? 'primary' : 'text'}
              onClick={() => {
                setSymbolOpen((v) => tool === 'linework' || !v)
                if (tool === 'linework') setTool('select')
              }}
              style={{ width: 36, height: 36, fontSize: 11 }}
            >
              符
            </Button>
          </Tooltip>
        </aside>

        {tool === 'linework' ? (
          <aside
            style={{
              width: 220,
              flex: '0 0 auto',
              borderRight: '1px solid var(--border-subtle)',
              background: 'var(--bg-elevated)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div style={{ padding: 10, fontWeight: 600 }}>图线</div>
            <div style={{ padding: '0 10px 8px', fontSize: 12, color: 'var(--text-secondary)' }}>绘制方式</div>
            <div style={{ padding: '0 10px 12px', display: 'flex', gap: 6 }}>
              <Button
                size="small"
                type={lineDrawMode === 'line' ? 'primary' : 'default'}
                icon={<Minus size={14} />}
                onClick={() => setLineDrawMode('line')}
                block
              >
                直线
              </Button>
              <Button
                size="small"
                type={lineDrawMode === 'polyline' ? 'primary' : 'default'}
                icon={<Spline size={14} />}
                onClick={() => setLineDrawMode('polyline')}
                block
              >
                折线
              </Button>
            </div>
            <div style={{ padding: '0 10px 8px', fontSize: 12, color: 'var(--text-secondary)' }}>图线样式</div>
            <div style={{ flex: 1, overflow: 'auto', padding: '0 10px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {LINE_STYLE_DEFS.map((d) => {
                const active = defaultLineStyleCode === d.code
                return (
                  <button
                    key={d.code}
                    type="button"
                    onClick={() => setDefaultLineStyleCode(d.code)}
                    style={{
                      textAlign: 'left',
                      background: active ? 'rgba(49,133,255,0.12)' : '#f4f6fa',
                      border: active ? '1px solid #3185ff' : '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: 8,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                      {d.code} {d.nameZh}
                    </div>
                    <LineStylePreview code={d.code} compact />
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{d.usage}</div>
                  </button>
                )
              })}
            </div>
          </aside>
        ) : symbolOpen ? (
          <aside
            style={{
              width: 220,
              flex: '0 0 auto',
              borderRight: '1px solid var(--border-subtle)',
              background: 'var(--bg-elevated)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Select
                size="small"
                style={{ width: '100%' }}
                value={symbolGroup}
                options={[
                  { value: 'all', label: '全部' },
                  ...GBT_UI_CATEGORIES.map((g) => ({ value: g.key, label: g.label })),
                ]}
                onChange={setSymbolGroup}
              />
              <Input
                size="small"
                allowClear
                placeholder="搜索名称 / ID / 表号"
                value={symbolQuery}
                onChange={(e) => setSymbolQuery(e.target.value)}
              />
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {filteredSymbols.map((s) => (
                <Tooltip
                  key={s.id}
                  title={`${s.nameZh} · ${s.id}${s.table != null ? ` · 表${s.table}-${s.row}` : ''}${s.isExtraExample ? ' · 补充示例' : ''} · ${s.status}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPendingSymbol(s.id)
                      setTool('symbol')
                    }}
                    style={{
                      background: '#f4f6fa',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: 6,
                      cursor: 'pointer',
                      color: 'var(--text-secondary)',
                      fontSize: 11,
                    }}
                  >
                    <img
                      src={resolveGbtSymbolHref(s.id) ?? s.svgHref}
                      alt={s.nameZh}
                      style={{ width: '100%', height: 48, objectFit: 'contain' }}
                    />
                    <div style={{ lineHeight: 1.2 }}>{s.nameZh}</div>
                  </button>
                </Tooltip>
              ))}
            </div>
            <div style={{ padding: 8, fontSize: 11, color: 'var(--text-muted)' }}>
              GB/T 11797 · {filteredSymbols.length}/{GBT_SYMBOLS.length}
              <div style={{ marginTop: 4, lineHeight: 1.35 }}>{GBT_SYMBOL_DISCLAIMER}</div>
            </div>
          </aside>
        ) : null}

        <DrawingCanvas />

        <aside
          style={{
            width: 260,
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
              <div>画布 {doc.width}×{doc.height}</div>
              <div>
                默认图线
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={defaultLineStyleCode}
                  options={LINE_STYLE_DEFS.map((d) => ({
                    value: d.code,
                    label: `${d.code} ${d.nameZh} — ${d.usage}`,
                  }))}
                  onChange={(v) => setDefaultLineStyleCode(v as LineStyleCode)}
                />
                <LineStylePreview code={defaultLineStyleCode} />
              </div>
              <div>
                网格 <Switch checked={showGrid} onChange={(v) => setView({ showGrid: v })} />
              </div>
              <div>
                吸附 <Switch checked={snap} onChange={(v) => setView({ snap: v })} />
              </div>
              <div>
                底图透明度
                <Slider
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={doc.background.opacity}
                  onChange={(v) =>
                    commit({ type: 'setBackground', background: { ...doc.background, opacity: v } })
                  }
                />
              </div>
              <div>
                底图锁定{' '}
                <Switch
                  checked={doc.background.locked}
                  onChange={(v) => commit({ type: 'setBackground', background: { ...doc.background, locked: v } })}
                />
              </div>
              <Upload
                accept="image/*"
                showUploadList={false}
                beforeUpload={(file) => {
                  void importBasemap(file)
                  return false
                }}
              >
                <Button block icon={<ImageIcon size={14} />}>
                  导入底图
                </Button>
              </Upload>
              <Button
                block
                onClick={() =>
                  commit({
                    type: 'setBackground',
                    background: { ...doc.background, kind: 'grid', imageAssetId: undefined },
                  })
                }
              >
                使用网格背景
              </Button>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                校准：切换到尺寸工具，按住 Alt 点击两点，再输入已知长度。当前单位 {doc.calibration.unit}。
              </div>
              <InputNumber
                size="small"
                value={knownLen}
                onChange={(v) => setKnownLen(Number(v) || 0)}
                addonBefore="参考长度"
              />
            </Space>
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <div>
                {selected.type} · {selected.id}
                {selected.type === 'symbol' && selected.legacySymbol ? (
                  <Tag color="warning" style={{ marginLeft: 6 }}>
                    旧符号，请替换
                  </Tag>
                ) : null}
              </div>
              {selected.type === 'line' ||
              selected.type === 'polyline' ||
              selected.type === 'arrow' ||
              selected.type === 'dimension' ? (
                <div>
                  图线代号
                  <Select
                    size="small"
                    style={{ width: '100%' }}
                    value={selected.style.lineStyleCode ?? 'custom'}
                    options={[
                      ...LINE_STYLE_DEFS.map((d) => ({
                        value: d.code,
                        label: `${d.code} ${d.nameZh}`,
                      })),
                      { value: 'custom', label: '自定义（保留旧 dash/线宽）' },
                    ]}
                    onChange={(v) =>
                      commit({
                        type: 'updateObject',
                        id: selected.id,
                        patch: {
                          style: {
                            ...selected.style,
                            lineStyleCode: v === 'custom' ? undefined : (v as LineStyleCode),
                          },
                        },
                      })
                    }
                  />
                  {selected.style.lineStyleCode ? (
                    <LineStylePreview code={selected.style.lineStyleCode} />
                  ) : (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      用途：可见轮廓→A，尺寸→B，不可见→F，基线→G，断裂→C/D
                    </div>
                  )}
                </div>
              ) : null}
              <div>
                描边
                <Input
                  size="small"
                  value={selected.style.stroke}
                  onChange={(e) =>
                    commit({
                      type: 'updateObject',
                      id: selected.id,
                      patch: { style: { ...selected.style, stroke: e.target.value } },
                    })
                  }
                />
              </div>
              {!selected.style.lineStyleCode ? (
                <div>
                  线宽
                  <InputNumber
                    size="small"
                    min={1}
                    max={20}
                    value={selected.style.strokeWidth}
                    onChange={(v) =>
                      commit({
                        type: 'updateObject',
                        id: selected.id,
                        patch: { style: { ...selected.style, strokeWidth: Number(v) || 1 } },
                      })
                    }
                  />
                </div>
              ) : null}
              <div>
                透明度
                <Slider
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selected.style.opacity}
                  onChange={(v) =>
                    commit({
                      type: 'updateObject',
                      id: selected.id,
                      patch: { style: { ...selected.style, opacity: v } },
                    })
                  }
                />
              </div>
              <div>
                旋转
                <InputNumber
                  size="small"
                  value={selected.transform.rotation}
                  onChange={(v) =>
                    commit({
                      type: 'updateObject',
                      id: selected.id,
                      patch: { transform: { ...selected.transform, rotation: Number(v) || 0 } },
                    })
                  }
                />
              </div>
              <Space wrap>
                <Button
                  size="small"
                  icon={<FlipHorizontal2 size={14} />}
                  disabled={!isObjectEditable(selected, doc.layers)}
                  onClick={() => {
                    const next = flipObject(selected, 'h')
                    commit({ type: 'updateObject', id: selected.id, patch: next })
                  }}
                >
                  水平翻转
                </Button>
                <Button
                  size="small"
                  icon={<FlipVertical2 size={14} />}
                  disabled={!isObjectEditable(selected, doc.layers)}
                  onClick={() => {
                    const next = flipObject(selected, 'v')
                    commit({ type: 'updateObject', id: selected.id, patch: next })
                  }}
                >
                  垂直翻转
                </Button>
              </Space>
              <div>
                元素锁定{' '}
                <Switch
                  checked={!!selected.locked}
                  onChange={(locked) =>
                    commit({ type: 'updateObject', id: selected.id, patch: { locked } })
                  }
                />
                <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                  {selected.locked ? '已锁定，不可拖动/变换/删除' : '未锁定'}
                </span>
              </div>
              {selected.type === 'symbol' ? (
                <>
                  <div>
                    符号 ID
                    <Input size="small" value={selected.symbolId} disabled />
                  </div>
                  <div>
                    等比缩放
                    <Slider
                      min={0.25}
                      max={3}
                      step={0.05}
                      value={Math.abs(selected.transform.scaleX)}
                      onChange={(v) =>
                        commit({
                          type: 'updateObject',
                          id: selected.id,
                          patch: {
                            transform: {
                              ...selected.transform,
                              scaleX: Math.sign(selected.transform.scaleX || 1) * v,
                              scaleY: Math.sign(selected.transform.scaleY || 1) * v,
                            },
                          },
                        })
                      }
                    />
                  </div>
                </>
              ) : null}
              {selected.type === 'text' ? (
                <Input
                  value={selected.text}
                  onChange={(e) =>
                    commit({ type: 'updateObject', id: selected.id, patch: { text: e.target.value } })
                  }
                />
              ) : null}
              <div>
                图层
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={selected.layerId}
                  options={doc.layers.map((l) => ({ value: l.id, label: l.name }))}
                  onChange={(layerId) =>
                    commit({ type: 'updateObject', id: selected.id, patch: { layerId } })
                  }
                />
              </div>
              <Space>
                <Button
                  size="small"
                  disabled={!isObjectEditable(selected, doc.layers)}
                  onClick={() => {
                    const copy = cloneObject(selected)
                    commit({ type: 'addObject', object: copy })
                  }}
                >
                  复制
                </Button>
                <Button
                  size="small"
                  danger
                  disabled={!isObjectEditable(selected, doc.layers)}
                  onClick={() => commit({ type: 'removeObjects', ids: [selected.id] })}
                >
                  删除
                </Button>
              </Space>
            </Space>
          )}

          <div style={{ marginTop: 16, fontWeight: 600 }}>图层</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>点击名称设为当前绘制层</div>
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
                    background: activeLayerId === layer.id ? 'rgba(49,133,255,0.12)' : 'var(--bg-elevated)',
                    borderRadius: 4,
                    border: activeLayerId === layer.id ? '1px solid #3185ff' : '1px solid transparent',
                    cursor: 'pointer',
                  }}
                  onClick={() => setActiveLayerId(layer.id)}
                >
                  <span onClick={(e) => e.stopPropagation()}>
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
                  </span>
                  <Input
                    size="small"
                    value={layer.name}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      commit({
                        type: 'setLayers',
                        layers: doc.layers.map((l) => (l.id === layer.id ? { ...l, name: e.target.value } : l)),
                      })
                    }
                  />
                  <Button
                    size="small"
                    type="text"
                    icon={layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                    onClick={(e) => {
                      e.stopPropagation()
                      commit({
                        type: 'setLayers',
                        layers: doc.layers.map((l) => (l.id === layer.id ? { ...l, locked: !l.locked } : l)),
                      })
                    }}
                  />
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
        }}
      >
        <span>工具：{TOOLS.find((t) => t.id === tool)?.label}</span>
        <span>缩放：{Math.round(zoom * 100)}%</span>
        <span>单位：{doc.calibration.unit}</span>
        <span>比例：{doc.calibration.status === 'calibrated' ? '已校准' : '未校准'}</span>
        <span>提示：Space 平移 · Del 删除 · Ctrl+Z 撤销 · Ctrl+S 保存</span>
      </footer>

      <style>{`
        @media print {
          .drawing-edit-chrome { display: none !important; }
        }
      `}</style>
    </div>
  )
}

function LineStylePreview({ code, compact }: { code: LineStyleCode; compact?: boolean }) {
  const def = LINE_STYLE_DEFS.find((d) => d.code === code)
  if (!def) return null
  const path =
    code === 'C'
      ? 'M4 14 Q18 4 32 14 T60 14'
      : code === 'D'
        ? 'M4 14 L14 6 L24 14 L34 22 L44 14 L54 6 L60 14'
        : 'M4 14 H60'
  const dash = code === 'F' ? '8 4' : code === 'G' ? '12 3 2 3' : undefined
  const sw = code === 'A' ? 3 : 1.2
  return (
    <div style={{ marginTop: compact ? 0 : 6 }}>
      <svg
        width="100%"
        height={compact ? 22 : 28}
        viewBox="0 0 64 28"
        style={{ background: compact ? 'transparent' : '#f4f6fa', borderRadius: 4 }}
        shapeRendering="geometricPrecision"
      >
        <path
          d={path}
          fill="none"
          stroke="#111"
          strokeWidth={sw}
          strokeDasharray={dash}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact ? <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{def.usage}</div> : null}
    </div>
  )
}

function REPORT_KIND_LABEL(kind: string) {
  return kind === 'scene' ? '现场实景记录图' : '现场记录图'
}
