import type { CaptureType, DatasetExecutionConfig, DatasetUserConfig, ProcessingPreset, SourceAsset } from '@/services/types'

export type {
  CaptureType,
  DatasetAdvancedOverrides,
  DatasetExecutionConfig,
  DatasetUserConfig,
  InterferenceMode,
  ProcessingPreset,
  VideoRange,
} from '@/services/types'

export interface SubmissionSummary {
  processDurationSec?: number
  estimatedKeepImages: number
  maxEdgePx: number
  interferenceLabel: string
  etaLabel: string
}

export const PROCESSING_PRESET_META: Record<
  ProcessingPreset,
  { title: string; description: string; recommended?: boolean }
> = {
  quick: {
    title: '快速预览',
    description: '优先缩短处理时间，用于检查素材能否重建。',
  },
  standard: {
    title: '标准',
    description: '平衡处理时间、图像数量与重建细节。',
    recommended: true,
  },
  fine: {
    title: '精细',
    description: '保留更多图像和细节，处理时间及资源需求更高。',
  },
}

export const CAPTURE_TYPE_OPTIONS: { value: CaptureType; label: string; hint: string }[] = [
  { value: 'auto', label: '自动识别（默认）', hint: '依据文件元数据与比例初步判断，不保证完全准确。' },
  { value: 'phone', label: '普通手机 / 相机拍摄', hint: '针孔相机模型。' },
  {
    value: 'panorama_fisheye',
    label: '全景 / 鱼眼素材',
    hint: '全景展开图与鱼眼原始素材处理路径不同，需后续服务端确认。',
  },
  {
    value: 'mixed_sources',
    label: '来源各异的照片',
    hint: '多设备、多批次拍摄的同一场景照片；重建将尝试统一相机与光照假设。',
  },
]

function presetBase(preset: ProcessingPreset) {
  if (preset === 'quick') {
    return { frameIntervalSec: 1.0, maxImages: 120, maxEdgePx: 1280, rebuildQuality: 'preview' as const }
  }
  if (preset === 'fine') {
    return { frameIntervalSec: 0.25, maxImages: 800, maxEdgePx: 2048, rebuildQuality: 'high' as const }
  }
  return { frameIntervalSec: 0.5, maxImages: 360, maxEdgePx: 1600, rebuildQuality: 'standard' as const }
}

function captureProfile(captureType: CaptureType, assets: SourceAsset[]): DatasetExecutionConfig['captureProfile'] {
  if (captureType === 'phone') return 'phone'
  if (captureType === 'mixed_sources') return 'general'
  if (captureType === 'panorama_fisheye') return 'panorama'
  if (captureType === 'auto') {
    const video = assets.find((a) => a.type === 'video')
    if (video?.resolution?.includes('3840')) return 'fisheye'
    return 'general'
  }
  return 'general'
}

export function resolveExecutionConfig(user: DatasetUserConfig, assets: SourceAsset[]): DatasetExecutionConfig {
  const base = presetBase(user.processingPreset)
  const adv = user.advancedOverrides
  const frameIntervalSec =
    adv?.frameMode === 'custom' && adv.customFps ? 1 / Math.max(0.1, adv.customFps) : base.frameIntervalSec
  const maxImages = adv?.maxImages ?? base.maxImages
  const maxEdgePx = adv?.maxEdgePx ?? base.maxEdgePx

  return {
    presetVersion: 1,
    processingPreset: user.processingPreset,
    captureProfile: captureProfile(user.captureType, assets),
    frameIntervalSec,
    maxImages,
    maxEdgePx,
    blurFilter: 'conservative',
    dedupe: true,
    maskMode: user.interference === 'none' ? 'none' : 'demo',
    rebuildQuality: base.rebuildQuality,
  }
}

export function estimateSubmissionSummary(
  user: DatasetUserConfig,
  assets: SourceAsset[],
  execution: DatasetExecutionConfig,
): SubmissionSummary {
  let totalSec = 0
  for (const id of user.sourceAssetIds) {
    const a = assets.find((x) => x.id === id)
    if (!a) continue
    if (a.type === 'video') {
      const range = user.videoRanges?.find((v) => v.assetId === id)
      const span = range ? Math.max(0, range.endSec - range.startSec) : (a.durationSec ?? 60)
      totalSec += span
    } else {
      totalSec += 0.04
    }
  }
  const videoFrames = assets
    .filter((a) => user.sourceAssetIds.includes(a.id) && a.type === 'video')
    .reduce((acc, a) => {
      const range = user.videoRanges?.find((v) => v.assetId === a.id)
      const span = range ? Math.max(0, range.endSec - range.startSec) : (a.durationSec ?? 60)
      return acc + Math.floor(span / execution.frameIntervalSec)
    }, 0)
  const photoCount = assets.filter((a) => user.sourceAssetIds.includes(a.id) && a.type !== 'video').length
  const rawEstimate = Math.min(execution.maxImages, videoFrames + photoCount)
  const estimatedKeepImages = Math.max(photoCount > 0 ? photoCount : 0, Math.floor(rawEstimate * 0.82))

  const targetLabels: Record<string, string> = {
    person: '人',
    shadow: '人影',
    hand: '手',
    tree: '树',
  }
  const interferenceLabel =
    user.interference === 'none'
      ? '不处理，保留原始场景'
      : user.excludeTargets?.length
        ? `排除：${user.excludeTargets.map((t) => targetLabels[t] ?? t).join('、')}`
        : '排除指定对象（未选择具体目标）'

  const etaMin = user.processingPreset === 'quick' ? 8 : user.processingPreset === 'fine' ? 35 : 18
  const etaLabel = assets.length ? `预计 ${etaMin}–${etaMin + 12} 分钟` : '开始后估算'

  return {
    processDurationSec: totalSec,
    estimatedKeepImages,
    maxEdgePx: execution.maxEdgePx,
    interferenceLabel,
    etaLabel,
  }
}