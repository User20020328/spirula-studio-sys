import { App, Button, Progress, Space, Tag, Upload } from 'antd'
import { useCallback, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { services } from '@/services'
import type { SourceAsset } from '@/services/types'

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export function CaseAssetUploadPanel({
  projectId,
  assets,
  onChanged,
  showConfirmCollection,
  collectionConfirmed,
  onConfirmCollection,
}: {
  projectId: string
  assets: SourceAsset[]
  onChanged: () => void
  showConfirmCollection?: boolean
  collectionConfirmed?: boolean
  onConfirmCollection?: () => void
}) {
  const { message, modal } = App.useApp()
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)

  const stats = useMemo(() => {
    const videos = assets.filter((a) => a.type === 'video')
    const images = assets.filter((a) => a.type === 'image')
    const uploading = assets.filter((a) => a.status === 'uploading' || a.status === 'pending')
    const failed = assets.filter((a) => a.status === 'failed')
    const done = assets.filter((a) => a.status === 'done')
    const latest = [...assets].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    return { videos, images, uploading, failed, done, latest }
  }, [assets])

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return
      setBusy(true)
      try {
        for (const file of files) {
          const type = file.type.startsWith('video') ? 'video' : 'image'
          await services.uploads.addMockUpload(projectId, file.name, file.size || 1, type)
        }
        message.success(`已提交 ${files.length} 个文件上传（关联本案）`)
        onChanged()
        // Poll briefly so progress updates appear
        window.setTimeout(() => onChanged(), 500)
        window.setTimeout(() => onChanged(), 1500)
        window.setTimeout(() => onChanged(), 3500)
      } catch (e) {
        message.error(e instanceof Error ? e.message : '上传失败')
      } finally {
        setBusy(false)
      }
    },
    [projectId, message, onChanged],
  )

  const removeAsset = (asset: SourceAsset) => {
    modal.confirm({
      title: '移除本案资料记录？',
      content:
        '当前环境将删除该资料在本案中的记录（Mock 无独立原文件存储）。此操作不可恢复。',
      okType: 'danger',
      okText: '移除记录',
      onOk: async () => {
        await services.uploads.removeAsset(asset.id)
        message.success('已移除资料记录')
        onChanged()
      },
    })
  }

  const canConfirm =
    stats.done.length > 0 && stats.uploading.length === 0 && !collectionConfirmed

  return (
    <div>
      <div
        className={['qs-dropzone', dragOver ? 'is-active' : ''].filter(Boolean).join(' ')}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void uploadFiles(Array.from(e.dataTransfer.files || []))
        }}
      >
        <p style={{ margin: '0 0 8px' }}>拖拽视频或图片到此处，或点击选择文件（可批量）</p>
        <Upload
          multiple
          showUploadList={false}
          accept="image/*,video/*"
          beforeUpload={() => false}
          onChange={(info) => {
            const files = info.fileList.map((f) => f.originFileObj).filter(Boolean) as File[]
            if (files.length) void uploadFiles(files)
          }}
          disabled={busy}
        >
          <Button type="primary" loading={busy}>
            选择文件上传
          </Button>
        </Upload>
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
          上传后自动关联当前案件。打开本页或选择文件不会自动创建案件。
        </p>
      </div>

      <div className="qs-panel-grid" style={{ marginTop: 12 }}>
        <div className="qs-stat">
          <div className="qs-stat-label">视频</div>
          <div className="qs-stat-value">{stats.videos.length}</div>
        </div>
        <div className="qs-stat">
          <div className="qs-stat-label">图片</div>
          <div className="qs-stat-value">{stats.images.length}</div>
        </div>
        <div className="qs-stat">
          <div className="qs-stat-label">上传中 / 失败</div>
          <div className="qs-stat-value">
            {stats.uploading.length} / {stats.failed.length}
          </div>
        </div>
        <div className="qs-stat">
          <div className="qs-stat-label">最近上传</div>
          <div className="qs-stat-value" style={{ fontSize: 14 }}>
            {stats.latest ? dayjs(stats.latest.createdAt).format('MM-DD HH:mm') : '—'}
          </div>
        </div>
      </div>

      {assets.length === 0 ? (
        <div className="qs-empty" style={{ marginTop: 12 }}>
          本案尚无现场资料。请先上传视频或图片后再确认采集完成。
        </div>
      ) : (
        <div className="qs-asset-grid" style={{ marginTop: 12 }}>
          {assets.map((a) => (
            <div key={a.id} className="qs-asset-card">
              <div className="qs-asset-thumb">{a.type === 'video' ? '视频' : a.type === 'image' ? '图片' : '资料'}</div>
              <div className="qs-asset-name">{a.name}</div>
              <div style={{ fontSize: 12, color: '#9aabc5' }}>
                {formatBytes(a.sizeBytes)}
                {a.durationSec ? ` · ${a.durationSec}s` : ''}
                {' · '}
                {dayjs(a.createdAt).format('YYYY-MM-DD HH:mm')}
              </div>
              {a.status === 'uploading' || a.status === 'pending' ? (
                <Progress percent={Math.round(a.uploadProgress)} size="small" />
              ) : null}
              <Space wrap size={6}>
                <Tag
                  color={
                    a.status === 'done' ? 'success' : a.status === 'failed' ? 'error' : 'processing'
                  }
                >
                  {a.status === 'done'
                    ? '已上传'
                    : a.status === 'failed'
                      ? '失败'
                      : a.status === 'uploading'
                        ? '上传中'
                        : '等待'}
                </Tag>
                {a.status === 'failed' ? (
                  <Button
                    size="small"
                    onClick={() =>
                      void uploadFiles([
                        new File([new Blob(['retry'])], a.name, {
                          type: a.type === 'video' ? 'video/mp4' : 'image/jpeg',
                        }),
                      ])
                    }
                  >
                    重试上传
                  </Button>
                ) : null}
                <Button size="small" danger onClick={() => removeAsset(a)}>
                  移除记录
                </Button>
              </Space>
            </div>
          ))}
        </div>
      )}

      {showConfirmCollection ? (
        <div className="qs-actions-row" style={{ marginTop: 12 }}>
          <Button type="primary" disabled={!canConfirm} onClick={onConfirmCollection}>
            {collectionConfirmed ? '已确认采集完成' : '确认采集完成'}
          </Button>
          {stats.uploading.length ? (
            <span className="qs-hint">仍有资料上传中，请稍候再确认。</span>
          ) : null}
          {stats.failed.length ? (
            <span className="qs-hint">存在上传失败的资料，请处理后再确认。</span>
          ) : null}
          {!stats.done.length && !collectionConfirmed ? (
            <span className="qs-hint">至少需要一份上传成功的资料。</span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
