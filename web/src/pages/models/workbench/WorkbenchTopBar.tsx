import { App, Button, Modal, Segmented, Space, Tag, Tooltip } from 'antd'
import { Camera, ChevronLeft, PanelRightOpen, Redo2, Save, Undo2 } from 'lucide-react'
import type { ModelAsset } from '@/services/types'
import type { WorkbenchCapabilities } from '@/domain/workbench/capabilities'
import { useEditSessionStore } from '@/store/useEditSessionStore'

interface Props {
  model: ModelAsset
  projectName?: string
  mode: 'view' | 'edit'
  onModeChange: (m: 'view' | 'edit') => void
  isDirty: boolean
  onSave: () => Promise<void>
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  onScreenshot: () => void
  onBack: () => void
  reportId?: string
  returnTo?: string
  pinnedVersion?: string
  pendingScreenshotId?: string
  onReturnReport: () => void
  onApplyScreenshot: () => void
  onNewReport: () => void
  caps: WorkbenchCapabilities
  saveBlocked?: boolean
  onExportVehicle: () => void
  rightPanelOpen?: boolean
  onRestoreRightPanel?: () => void
  narrow?: boolean
}

export function WorkbenchTopBar({
  model,
  projectName,
  mode,
  onModeChange,
  isDirty,
  onSave,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onScreenshot,
  onBack,
  reportId,
  pinnedVersion,
  pendingScreenshotId,
  onReturnReport,
  onApplyScreenshot,
  onNewReport,
  returnTo,
  caps,
  saveBlocked,
  onExportVehicle,
  rightPanelOpen,
  onRestoreRightPanel,
  narrow,
}: Props) {
  const { message } = App.useApp()

  const tryViewMode = () => {
    if (mode === 'view') return
    if (!isDirty) {
      onModeChange('view')
      return
    }
    Modal.confirm({
      title: '有未保存的编辑',
      content: '返回查看模式前如何处理修改？',
      okText: '保存后返回',
      cancelText: '取消',
      onOk: async () => {
        try {
          await onSave()
          onModeChange('view')
        } catch {
          message.error('保存失败，仍保持编辑模式')
        }
      },
      footer: (_, { OkBtn, CancelBtn }) => (
        <Space>
          <CancelBtn />
          <Button
            danger
            onClick={() => {
              Modal.destroyAll()
              const doc = useEditSessionStore.getState().doc
              if (doc) useEditSessionStore.getState().init(doc.pointCount)
              onModeChange('view')
            }}
          >
            放弃修改
          </Button>
          <OkBtn />
        </Space>
      ),
    })
  }

  return (
    <header
      className="no-print"
      style={{
        height: 60,
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        background: 'var(--bg-nav)',
        gap: 12,
      }}
    >
      <Space wrap>
        <Tooltip title="返回">
          <Button type="text" icon={<ChevronLeft size={18} color="var(--text-primary)" />} onClick={onBack} />
        </Tooltip>
        {!narrow && rightPanelOpen === false && onRestoreRightPanel ? (
          <Tooltip title="显示模型信息栏">
            <Button type="text" icon={<PanelRightOpen size={18} color="var(--text-primary)" />} onClick={onRestoreRightPanel} />
          </Tooltip>
        ) : null}
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{projectName ?? model.projectId}</div>
          <strong>{model.name}</strong>
        </div>
        {pinnedVersion ? <Tag>版本 {pinnedVersion.slice(-8)}</Tag> : null}
        {reportId ? <Tag>报告 {reportId.slice(-8)}</Tag> : null}
        {isDirty && mode === 'edit' ? <Tag color="warning">未保存</Tag> : null}
        <Segmented
          value={mode}
          onChange={(v) => {
            const next = v as 'view' | 'edit'
            if (next === 'edit') onModeChange('edit')
            else tryViewMode()
          }}
          options={[
            { label: '查看', value: 'view' },
            { label: '编辑', value: 'edit' },
          ]}
        />
      </Space>
      <Space wrap>
        {mode === 'edit' ? (
          <>
            <Button icon={<Undo2 size={16} />} disabled={!canUndo} onClick={onUndo}>
              撤销
            </Button>
            <Button icon={<Redo2 size={16} />} disabled={!canRedo} onClick={onRedo}>
              重做
            </Button>
            <Tooltip title={saveBlocked ? '存在未应用裁切预览' : undefined}>
              <Button icon={<Save size={16} />} disabled={saveBlocked} onClick={() => void onSave()}>
                保存新版本
              </Button>
            </Tooltip>
            <Tooltip title={caps.savePly ? undefined : caps.reason}>
              <Button disabled={!caps.savePly}>另存为 PLY</Button>
            </Tooltip>
          </>
        ) : (
          <Button type="primary" onClick={() => onModeChange('edit')}>
            进入编辑
          </Button>
        )}
        <Button icon={<Camera size={16} />} onClick={onScreenshot}>
          截图
        </Button>
        <Button onClick={onExportVehicle} disabled={caps.vehicleRecognition === 'off'}>
          导出车辆标注图
        </Button>
        {returnTo ? (
          <Button type="primary" onClick={onReturnReport}>
            返回报告
          </Button>
        ) : (
          <Button onClick={onNewReport}>生成报告</Button>
        )}
        {reportId && pendingScreenshotId ? (
          <Button onClick={onApplyScreenshot}>用于当前报告</Button>
        ) : null}
      </Space>
    </header>
  )
}