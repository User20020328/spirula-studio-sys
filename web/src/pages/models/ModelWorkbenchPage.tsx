import { App, Button, Checkbox, Drawer, Modal, Result, Spin, Tooltip } from 'antd'
import type * as THREE from 'three'
import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { WorkbenchViewport } from '@/adapters/WorkbenchViewport'
import { createDemoSplatDocument } from '@/domain/workbench/demoSplatDocument'
import { getWorkbenchCapabilities } from '@/domain/workbench/capabilities'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { WorkbenchLeftRail } from '@/pages/models/workbench/WorkbenchLeftRail'
import { WorkbenchStatusBar } from '@/pages/models/workbench/WorkbenchStatusBar'
import { WorkbenchTopBar } from '@/pages/models/workbench/WorkbenchTopBar'
import { WorkbenchRightPanel } from '@/pages/models/workbench/panels'
import { captureWebGlCanvas } from '@/pages/models/workbench/captureViewport'
import { useWorkbenchHotkeys } from '@/pages/models/workbench/useWorkbenchHotkeys'
import type { CleanCropTab, WorkbenchExpandGroup, WorkbenchTool } from '@/pages/models/workbench/types'
import { REGION_SELECT_SUB_TOOLS } from '@/domain/workbench/selection/selectionModes'
import { WorkbenchResizeHandle } from '@/pages/models/workbench/WorkbenchResizeHandle'
import { useWorkbenchLayoutStore } from '@/store/useWorkbenchLayoutStore'
import { blobKeyForScreenshot, putBlob } from '@/services/persistence/blobStore'
import { services } from '@/services'
import { newId } from '@/services/mock/mockDb'
import { useWorkbenchContextStore, type WorkbenchMode } from '@/store/useWorkbenchContextStore'
import { useEditSessionStore } from '@/store/useEditSessionStore'
import { useWorkbenchSessionStore, useMeasurePickHandler } from '@/store/useWorkbenchSessionStore'
import { useWorkbenchViewStore } from '@/store/useWorkbenchViewStore'
import { useVehicleRecognitionStore } from '@/store/useVehicleRecognitionStore'
import { SelectionScreenOverlay } from '@/pages/models/workbench/SelectionScreenOverlay'
import { exportVehicleAnnotationImage } from '@/pages/models/workbench/vehicle/exportVehicleAnnotation'
import type { ModelAsset, ModelVersion } from '@/services/types'
import { X } from 'lucide-react'

class ViewportErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Workbench viewport error', error, info)
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24 }}>
          <p>三维场景加载失败：{this.state.error.message}</p>
          <Button type="primary" onClick={() => this.setState({ error: undefined })}>重试</Button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function ModelWorkbenchPage() {
  const { modelId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const wbCtx = useWorkbenchContextStore()
  const setWbContext = useWorkbenchContextStore((s) => s.setContext)

  const urlMode = searchParams.get('mode') as WorkbenchMode | null
  const mode: WorkbenchMode = urlMode || wbCtx.mode || 'view'
  const reportId = searchParams.get('reportId') || wbCtx.reportId
  const returnTo =
    searchParams.get('returnTo') ||
    searchParams.get('from') ||
    wbCtx.returnPath
  const pinnedVersion = searchParams.get('modelVersionId') || wbCtx.pinnedModelVersionId

  const [model, setModel] = useState<ModelAsset | null>(null)
  const [modelLoading, setModelLoading] = useState(true)
  const [versions, setVersions] = useState<ModelVersion[]>([])
  const [tool, setTool] = useState<WorkbenchTool>('browse')
  const [expandGroup, setExpandGroup] = useState<WorkbenchExpandGroup>(null)
  const [cleanTab, setCleanTab] = useState<CleanCropTab>('sel')

  useEffect(() => {
    if (tool === 'select') {
      setTool('clean')
      setExpandGroup('clean')
      setCleanTab('sel')
    }
  }, [tool])
  const leftWidth = useWorkbenchLayoutStore((s) => s.leftWidth)
  const rightWidth = useWorkbenchLayoutStore((s) => s.rightWidth)
  const rightOpen = useWorkbenchLayoutStore((s) => s.rightOpen)
  const adjustLeft = useWorkbenchLayoutStore((s) => s.adjustLeft)
  const adjustRight = useWorkbenchLayoutStore((s) => s.adjustRight)
  const setRightOpen = useWorkbenchLayoutStore((s) => s.setRightOpen)
  const [fps, setFps] = useState(0)
  const [includeAnn, setIncludeAnn] = useState(true)
  const [panelOpen, setPanelOpen] = useState(false)
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false)
  const [viewportFocused, setViewportFocused] = useState(true)
  const glRef = useRef<HTMLCanvasElement | null>(null)
  const cameraRef = useRef<THREE.Camera | null>(null)
  const viewportContainerRef = useRef<HTMLDivElement | null>(null)
  const frozenCameraRef = useRef<string | null>(null)
  const narrow = useMediaQuery('(max-width: 1280px)')

  const demoDoc = useMemo(
    () => (model ? createDemoSplatDocument(model.id, model.gaussianCount ?? 6000000) : null),
    [model],
  )
  const caps = useMemo(() => (model ? getWorkbenchCapabilities(model) : null), [model])

  const initEdit = useEditSessionStore((s) => s.init)
  const resetEdit = useEditSessionStore((s) => s.reset)
  const isDirty = useEditSessionStore((s) => s.isDirty)
  const editUndo = useEditSessionStore((s) => s.undo)
  const editRedo = useEditSessionStore((s) => s.redo)
  const opIndex = useEditSessionStore((s) => s.opIndex)
  const ops = useEditSessionStore((s) => s.ops)
  const activePreview = useEditSessionStore((s) => s.activePreview)
  const previewDeleteMask = useEditSessionStore((s) => s.previewDeleteMask)
  const saveBlocked = activePreview != null || previewDeleteMask != null

  const setModelId = useWorkbenchSessionStore((s) => s.setModelId)
  const calibration = useWorkbenchSessionStore((s) => s.calibration)

  useEffect(() => {
    setModelId(modelId)
  }, [modelId, setModelId])

  useEffect(() => {
    if (!demoDoc) return
    initEdit(demoDoc.previewCount)
    return () => resetEdit()
  }, [demoDoc, initEdit, resetEdit])

  useEffect(() => {
    if (tool === 'clean' && cleanTab === 'sel' && mode === 'edit') {
      const sub = useEditSessionStore.getState().selectSubTool
      if (sub === 'point' || !REGION_SELECT_SUB_TOOLS.includes(sub as (typeof REGION_SELECT_SUB_TOOLS)[number])) {
        useEditSessionStore.getState().setSelectSubTool('rect')
      }
    }
  }, [tool, cleanTab, mode])

  useEffect(() => {
    setWbContext({
      mode,
      reportId: reportId ?? undefined,
      returnPath: returnTo ?? undefined,
      pinnedModelVersionId: pinnedVersion ?? undefined,
    })
  }, [mode, reportId, returnTo, pinnedVersion, setWbContext])

  useEffect(() => {
    let cancelled = false
    setModelLoading(true)
    void services.models.get(modelId).then((m) => {
      if (cancelled) return
      setModel(m)
      setModelLoading(false)
      if (!m) message.error('未找到该模型')
    })
    void services.models.versions(modelId).then((v) => {
      if (!cancelled) setVersions(v)
    })
    return () => {
      cancelled = true
    }
  }, [modelId, message])

  const setMode = useCallback(
    (next: WorkbenchMode) => {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.set('mode', next)
      setSearchParams(nextParams, { replace: true })
      setWbContext({ mode: next })
      if (next === 'view') setTool('browse')
      if (next === 'edit' && tool === 'select') setTool('clean')
    },
    [searchParams, setSearchParams, setWbContext],
  )

  const { onPick } = useMeasurePickHandler(tool, modelId, calibration)

  useWorkbenchHotkeys(viewportFocused, () => setTool('browse'))

  const commitTool = (next: WorkbenchTool) => {
    setTool(next)
    if (next !== 'clean' && next !== 'vehicle') setExpandGroup(null)
  }

  const setToolGuarded = (next: WorkbenchTool) => {
    if (next === tool) return
    if (useEditSessionStore.getState().hasActivePreview()) {
      Modal.confirm({
        title: '未应用的裁切预览',
        content: '切换工具将放弃当前预览，不会自动应用。',
        okText: '放弃预览',
        onOk: () => {
          useEditSessionStore.getState().clearPreview()
          commitTool(next)
        },
      })
      return
    }
    commitTool(next)
  }

  const getCamera = () => cameraRef.current

  const recognizeVehicles = async () => {
    if (!useVehicleRecognitionStore.getState().canRecognize()) {
      message.warning('存在未应用裁切预览时不能识别车辆')
      return
    }
    if (!glRef.current) return
    const tokenAtStart = useEditSessionStore.getState().getStateToken()
    useVehicleRecognitionStore.getState().setJob('running')
    try {
      const canvas = await captureWebGlCanvas(glRef.current)
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
      if (!blob) throw new Error('无法捕获渲染图')
      const snap = JSON.stringify({
        preset: useWorkbenchViewStore.getState().lastPreset,
        token: tokenAtStart,
      })
      frozenCameraRef.current = snap
      const key = blobKeyForScreenshot(newId('vcap'))
      await putBlob(key, blob, 'image/png')
      const previewUrl = URL.createObjectURL(blob)
      const { batch, records } = await services.vehicles.recognize({
        modelId,
        modelVersionId: pinnedVersion ?? model?.currentVersionId,
        stateToken: tokenAtStart,
        imageWidth: canvas.width,
        imageHeight: canvas.height,
        captureBlobKey: key,
        cameraSnapshot: snap,
      })
      useEditSessionStore.getState().getStateToken()
      useVehicleRecognitionStore.getState().markBatchStaleIfToken(tokenAtStart)
      useVehicleRecognitionStore.getState().setBatch(batch, records, previewUrl)
      useVehicleRecognitionStore.getState().rememberFrozenCamera(snap)
      message.success('识别完成')
    } catch (e) {
      useVehicleRecognitionStore.getState().setJob('failed', e instanceof Error ? e.message : '识别失败')
      message.error(e instanceof Error ? e.message : '识别失败')
    }
  }

  const exportVehicleImage = async () => {
    const batch = useVehicleRecognitionStore.getState().batch
    const records = useVehicleRecognitionStore.getState().records
    const url = useVehicleRecognitionStore.getState().capturePreviewUrl
    if (!batch || !url) return
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image()
      im.onload = () => resolve(im)
      im.onerror = reject
      im.src = url
    })
    const out = await exportVehicleAnnotationImage(img, records, batch.imageWidth, batch.imageHeight)
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'))
    if (!blob) return
    const key = blobKeyForScreenshot(newId('vanno'))
    await putBlob(key, blob, 'image/png')
    message.success('车辆标注图已导出到素材库')
  }

  const saveVersion = async () => {
    if (useEditSessionStore.getState().hasActivePreview()) {
      message.error('请先应用或取消裁切预览后再保存')
      return
    }
    const state = useEditSessionStore.getState()
    const vehicleBatch = useVehicleRecognitionStore.getState().batch
    const manifest = JSON.stringify({
      ops: state.ops.slice(0, state.opIndex + 1),
      placement: state.doc?.placement,
      vehicleBatchId: vehicleBatch?.id,
      savedAt: new Date().toISOString(),
      demo: true,
    })
    const v = await services.models.saveVersion(modelId, `编辑保存 ${new Date().toLocaleString()}`, manifest)
    message.success(`已保存版本 ${v.label}`)
    void services.models.versions(modelId).then(setVersions)
    void services.models.get(modelId).then(setModel)
  }

  const captureScreenshot = async () => {
    try {
      const canvas = await captureWebGlCanvas(glRef.current)
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
      if (!blob) return
      const shotId = newId('shot')
      const key = blobKeyForScreenshot(shotId)
      await putBlob(key, blob, 'image/png')
      const layers = useWorkbenchViewStore.getState().layerVisibility
      const shot = await services.models.saveScreenshot({
        id: shotId,
        projectId: model?.projectId ?? '',
        modelId,
        modelVersionId: pinnedVersion ?? model?.currentVersionId,
        imageAssetId: key,
        blobKey: key,
        includeAnnotations: includeAnn && layers.annotations,
        calibrationState: calibration ? 'calibrated' : 'none',
        cameraSnapshot: JSON.stringify({ preset: useWorkbenchViewStore.getState().lastPreset }),
        annotationSnapshot: includeAnn ? JSON.stringify(useWorkbenchSessionStore.getState().annotations) : undefined,
        createdAt: new Date().toISOString(),
      })
      message.success('截图已保存')
      if (reportId) wbCtx.setContext({ pendingScreenshotId: shot.id })
    } catch (e) {
      message.error(e instanceof Error ? e.message : '截图失败')
    }
  }

  if (modelLoading || !demoDoc || !caps) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="加载模型工作台…" />
      </div>
    )
  }

  if (!model) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Result status="404" title="模型不存在" extra={<Button onClick={() => navigate('/models')}>模型列表</Button>} />
      </div>
    )
  }

  const vehicleHandlers = {
    onRecognize: () => void recognizeVehicles(),
    onExport: () => void exportVehicleImage(),
    onRestoreCamera: () => {
      const snap = useVehicleRecognitionStore.getState().frozenCamera ?? frozenCameraRef.current
      if (!snap) return
      try {
        const parsed = JSON.parse(snap) as { preset?: string }
        if (parsed.preset) useWorkbenchViewStore.getState().applyPreset(parsed.preset as 'top' | 'front' | 'side' | 'reset')
      } catch {
        message.info('已恢复识别视角')
      }
    },
    onFocusVehicle: (id: string) => {
      const r = useVehicleRecognitionStore.getState().records.find((x) => x.id === id)
      if (!r?.anchor) return
      useWorkbenchViewStore.getState().applyPreset('reset')
    },
  }

  const rightPanel = (
    <>
      <WorkbenchRightPanel model={model} />
      <Checkbox checked={includeAnn} onChange={(e) => setIncludeAnn(e.target.checked)} style={{ marginTop: 12 }}>
        截图包含测量与标注
      </Checkbox>
      <div style={{ marginTop: 12, fontSize: 12 }}>
        <strong>版本</strong>
        <ul>{versions.map((v) => <li key={v.id}>{v.label}</li>)}</ul>
      </div>
    </>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-page)' }}>
      <WorkbenchTopBar
        model={model}
        mode={mode}
        onModeChange={setMode}
        isDirty={isDirty()}
        onSave={saveVersion}
        onUndo={editUndo}
        onRedo={editRedo}
        canUndo={opIndex >= 0 || useWorkbenchSessionStore.getState().canUndo()}
        canRedo={opIndex < ops.length - 1}
        onScreenshot={() => void captureScreenshot()}
        saveBlocked={saveBlocked}
        onExportVehicle={() => void exportVehicleImage()}
        onBack={() => {
          if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) navigate(returnTo)
          else if (model.projectId) navigate(`/projects/${model.projectId}?tab=scene3d`)
          else navigate('/quick-survey')
        }}
        reportId={reportId}
        returnTo={returnTo}
        pinnedVersion={pinnedVersion}
        pendingScreenshotId={wbCtx.pendingScreenshotId}
        onReturnReport={() => navigate(returnTo ?? `/reports/${reportId}/edit`)}
        onApplyScreenshot={() => navigate(`${returnTo ?? `/reports/${reportId}/edit`}?applyScreenshot=${wbCtx.pendingScreenshotId}`)}
        onNewReport={() => navigate(`/reports/new?modelId=${modelId}&projectId=${model.projectId}`)}
        caps={caps}
        rightPanelOpen={rightOpen}
        onRestoreRightPanel={() => setRightOpen(true)}
        narrow={narrow}
      />
      <div className="workbench-body" style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        {!narrow ? (
          <>
            <WorkbenchLeftRail
              mode={mode}
              tool={tool}
              expandGroup={expandGroup}
              cleanTab={cleanTab}
              width={leftWidth}
              onTool={setToolGuarded}
              onExpandGroup={setExpandGroup}
              onCleanTab={setCleanTab}
              demoDoc={demoDoc}
              getCamera={getCamera}
              vehicleHandlers={vehicleHandlers}
            />
            <WorkbenchResizeHandle side="left" onDelta={adjustLeft} />
          </>
        ) : null}
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div
            ref={viewportContainerRef}
            style={{ flex: 1, minHeight: 400, position: 'relative' }}
            onMouseEnter={() => setViewportFocused(true)}
            onMouseLeave={() => setViewportFocused(false)}
          >
            <ViewportErrorBoundary>
              <WorkbenchViewport
                doc={demoDoc}
                tool={tool}
                mode={mode}
                cleanTab={cleanTab}
                onFps={setFps}
                onPickPoint={onPick}
                glCanvasRef={glRef}
                cameraRef={cameraRef}
              />
            </ViewportErrorBoundary>
            <SelectionScreenOverlay
              doc={demoDoc}
              tool={tool}
              mode={mode}
              cleanTab={cleanTab}
              containerRef={viewportContainerRef}
              getCamera={getCamera}
            />
          </div>
          <WorkbenchStatusBar fps={fps} tool={tool} doc={demoDoc} />
          {narrow ? (
            <>
              <div style={{ display: 'flex', gap: 8, margin: 8 }}>
                <Button style={{ flex: 1 }} onClick={() => setToolsDrawerOpen(true)}>工具</Button>
                <Button style={{ flex: 1 }} onClick={() => setPanelOpen(true)}>模型信息</Button>
              </div>
              <Drawer open={toolsDrawerOpen} onClose={() => setToolsDrawerOpen(false)} width={Math.min(360, leftWidth + 40)} title="工作台工具">
                <WorkbenchLeftRail
                  mode={mode}
                  tool={tool}
                  expandGroup={expandGroup}
                  cleanTab={cleanTab}
                  width={320}
                  onTool={(t) => {
                    setToolGuarded(t)
                  }}
                  onExpandGroup={setExpandGroup}
                  onCleanTab={setCleanTab}
                  demoDoc={demoDoc}
                  getCamera={getCamera}
                  vehicleHandlers={vehicleHandlers}
                />
              </Drawer>
              <Drawer open={panelOpen} onClose={() => setPanelOpen(false)} width={320} title="模型信息">
                {rightPanel}
              </Drawer>
            </>
          ) : null}
        </main>
        {!narrow && rightOpen ? (
          <>
            <WorkbenchResizeHandle side="right" onDelta={adjustRight} />
            <aside
              className="no-print"
              style={{
                width: rightWidth,
                flexShrink: 0,
                borderLeft: '1px solid var(--border-subtle)',
                padding: 12,
                overflow: 'auto',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 13 }}>模型信息</strong>
                <Tooltip title="关闭侧栏">
                  <Button
                    type="text"
                    size="small"
                    icon={<X size={16} />}
                    onClick={() => setRightOpen(false)}
                    aria-label="关闭模型信息栏"
                  />
                </Tooltip>
              </div>
              {rightPanel}
            </aside>
          </>
        ) : null}
      </div>
    </div>
  )
}