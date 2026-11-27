import { Button, Space, Typography } from 'antd'
import { Box, FilePenLine, FolderOpen, PenLine, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CASE_COPY } from '@/domain/caseCopy'
import { getBlob } from '@/services/persistence/blobStore'

export interface SceneActions {
  onOpenModel?: () => void
  onOpenDrawing?: () => void
  onEditReport?: () => void
  onViewProject?: () => void
  onUploadAssets?: () => void
  onStartRebuild?: () => void
  canOpenModel?: boolean
  canOpenDrawing?: boolean
  canEditReport?: boolean
  canViewProject?: boolean
  canUploadAssets?: boolean
  canStartRebuild?: boolean
  placeHint?: string | null
}

interface Props {
  title: string
  projectName?: string | null
  /** Prefer blob key / asset id for IndexedDB preview */
  imageAssetId?: string | null
  previewUrl?: string | null
  caption?: string
  schematic?: boolean
  actions?: SceneActions
}

function SchematicScene() {
  return (
    <svg className="ov-scene__svg" viewBox="0 0 640 360" role="img" aria-label="道路交叉口示意场景">
      <defs>
        <pattern id="ovGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="rgba(49,133,255,0.12)" strokeWidth="1" />
        </pattern>
        <linearGradient id="ovRoad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a2d4d" />
          <stop offset="100%" stopColor="#0f1c33" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="#07101f" />
      <rect width="640" height="360" fill="url(#ovGrid)" />

      {/* Roads */}
      <rect x="0" y="140" width="640" height="80" fill="url(#ovRoad)" />
      <rect x="280" y="0" width="80" height="360" fill="url(#ovRoad)" />

      {/* Lane lines */}
      <line x1="20" y1="180" x2="260" y2="180" stroke="rgba(237,243,255,0.45)" strokeWidth="2" strokeDasharray="14 10" />
      <line x1="380" y1="180" x2="620" y2="180" stroke="rgba(237,243,255,0.45)" strokeWidth="2" strokeDasharray="14 10" />
      <line x1="320" y1="20" x2="320" y2="120" stroke="rgba(237,243,255,0.45)" strokeWidth="2" strokeDasharray="14 10" />
      <line x1="320" y1="240" x2="320" y2="340" stroke="rgba(237,243,255,0.45)" strokeWidth="2" strokeDasharray="14 10" />

      {/* Crosswalk */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={`cw-h-${i}`} x={248 + i * 10} y="148" width="5" height="20" fill="rgba(237,243,255,0.55)" />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={`cw-v-${i}`} x="292" y={228 + i * 10} width="20" height="5" fill="rgba(237,243,255,0.55)" />
      ))}

      {/* Vehicles (top-down) */}
      <g transform="translate(160 168)">
        <rect width="42" height="22" rx="4" fill="#3185FF" opacity="0.85" />
        <rect x="4" y="4" width="12" height="14" rx="2" fill="#9ad0ff" opacity="0.5" />
      </g>
      <g transform="translate(430 172) rotate(180)">
        <rect width="40" height="20" rx="4" fill="#36D6E7" opacity="0.8" />
        <rect x="4" y="3" width="10" height="14" rx="2" fill="#dffcff" opacity="0.45" />
      </g>
      <g transform="translate(304 60)">
        <rect width="22" height="40" rx="4" fill="#5BA0FF" opacity="0.8" />
      </g>

      {/* Survey marks */}
      <circle className="anim-breathe" cx="320" cy="180" r="6" fill="none" stroke="#36D6E7" strokeWidth="1.5" />
      <circle cx="320" cy="180" r="2" fill="#36D6E7" />
      <line x1="320" y1="180" x2="390" y2="130" stroke="#36D6E7" strokeWidth="1" opacity="0.7" />
      <text x="396" y="128" fill="#9AABC5" fontSize="11">
        BP-01
      </text>
      <line x1="210" y1="210" x2="300" y2="210" stroke="#F2B84B" strokeWidth="1" markerEnd="url(#arrow)" />
      <text x="236" y="226" fill="#F2B84B" fontSize="10">
        示意尺寸
      </text>

      {/* North arrow */}
      <g transform="translate(560 40)">
        <polygon points="0,-16 6,8 -6,8" fill="#36D6E7" opacity="0.85" />
        <text y="22" textAnchor="middle" fill="#9AABC5" fontSize="11">
          N
        </text>
      </g>

      <text x="16" y="28" fill="rgba(54,214,231,0.75)" fontSize="12" letterSpacing="2">
        示意场景 · 非真实事故数据
      </text>
    </svg>
  )
}

export function ScenePreview({
  title,
  projectName,
  imageAssetId,
  previewUrl,
  caption,
  schematic,
  actions,
}: Props) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [blobFailed, setBlobFailed] = useState(false)

  useEffect(() => {
    let revoked: string | null = null
    let cancelled = false
    setBlobUrl(null)
    setBlobFailed(false)
    if (!imageAssetId) return
    void getBlob(imageAssetId).then((blob) => {
      if (cancelled) return
      if (!blob) {
        setBlobFailed(true)
        return
      }
      const url = URL.createObjectURL(blob)
      revoked = url
      setBlobUrl(url)
    })
    return () => {
      cancelled = true
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [imageAssetId])

  const showSchematic = schematic || (!previewUrl && (!imageAssetId || blobFailed || !blobUrl))
  const src = previewUrl || blobUrl
  const displayCaption = showSchematic
    ? blobFailed
      ? '预览资源不可用 · 示意场景'
      : caption || '示意场景'
    : caption

  return (
    <div className="ov-scene">
      <div className="ov-scene__chrome">
        <div className="ov-scene__corner ov-scene__corner--tl" />
        <div className="ov-scene__corner ov-scene__corner--tr" />
        <div className="ov-scene__corner ov-scene__corner--bl" />
        <div className="ov-scene__corner ov-scene__corner--br" />
        <div className="ov-scene__scan anim-scan" />
        <div className="ov-scene__head">
          <div>
            <Typography.Text className="ov-scene__title">{title}</Typography.Text>
            {projectName ? (
              <Typography.Text type="secondary" className="ov-scene__project">
                {projectName}
                {actions?.placeHint ? ` · ${actions.placeHint}` : ''}
              </Typography.Text>
            ) : null}
          </div>
          {showSchematic ? <span className="ov-scene__badge">示意场景</span> : <span className="ov-scene__badge ov-scene__badge--live">成果预览</span>}
        </div>
        <div className="ov-scene__viewport">
          {showSchematic ? (
            <SchematicScene />
          ) : (
            <img className="ov-scene__img" src={src!} alt={displayCaption || projectName || '现场预览'} />
          )}
        </div>
        {displayCaption ? <div className="ov-scene__caption">{displayCaption}</div> : null}
      </div>
      {actions ? (
        <Space wrap size={6} className="ov-scene__actions">
          {actions.canOpenModel ? (
            <Button size="small" icon={<Box size={13} />} onClick={actions.onOpenModel}>
              {CASE_COPY.viewScene3d}
            </Button>
          ) : null}
          {actions.canOpenDrawing ? (
            <Button size="small" icon={<PenLine size={13} />} onClick={actions.onOpenDrawing}>
              {CASE_COPY.drawScene}
            </Button>
          ) : null}
          {actions.canEditReport ? (
            <Button size="small" type="primary" icon={<FilePenLine size={13} />} onClick={actions.onEditReport}>
              {CASE_COPY.editReport}
            </Button>
          ) : null}
          {actions.canViewProject ? (
            <Button size="small" icon={<FolderOpen size={13} />} onClick={actions.onViewProject}>
              {CASE_COPY.viewCase}
            </Button>
          ) : null}
          {actions.canUploadAssets ? (
            <Button size="small" icon={<Upload size={13} />} onClick={actions.onUploadAssets}>
              {CASE_COPY.uploadAssets}
            </Button>
          ) : null}
          {actions.canStartRebuild ? (
            <Button size="small" onClick={actions.onStartRebuild}>
              {CASE_COPY.startRebuild}
            </Button>
          ) : null}
        </Space>
      ) : null}
    </div>
  )
}
