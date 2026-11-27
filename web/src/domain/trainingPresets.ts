export interface TrainingDatasetHint {
  executionConfig?: { captureProfile?: string }
  userConfig?: { captureType?: string }
  imageCount?: number
  revision?: number
}

/** CLI `primitive` — 仅 3dgs | mip | 3dgut（TrainConfig.h） */
export type TrainingAlgorithm = '3dgs' | 'mip' | '3dgut'

/** TrainConfig `quality` 宏档位（不含 ultra 作为 Web 默认方案） */
export type TrainingQualityTier = 'low' | 'medium' | 'high'

/** 用户可见训练方案 */
export type TrainingSpeedPreset = 'fast' | 'balanced' | 'high_detail'

export type TrainResolutionMode = 'original' | 'downsample_2' | 'downsample_4'

/** 抑制漂浮物 / 干扰鲁棒性档位（与客户端 TrainConfig 演示对齐） */
export type TrainRobustnessLevel = 'off' | 'light' | 'medium' | 'strong'

export const TRAIN_ROBUSTNESS_OPTIONS: { value: TrainRobustnessLevel; label: string }[] = [
  { value: 'off', label: '关闭 (off)' },
  { value: 'light', label: '轻度' },
  { value: 'medium', label: '中度' },
  { value: 'strong', label: '强度' },
]

export const DEFAULT_TRAIN_ROBUSTNESS: TrainRobustnessLevel = 'light'

export interface TrainingAdvancedOverrides {
  stepsPerSave?: number
  evalInterval?: number
  loadMasks?: boolean
  loadDepths?: boolean
  loadNormals?: boolean
}

export interface TrainingUserConfig {
  speedPreset: TrainingSpeedPreset
  algorithm: TrainingAlgorithm
  numIterations?: number
  capMax?: number
  shDegree?: number
  trainResolutionMode?: TrainResolutionMode
  outputName?: string
  ppispColorCorrection?: boolean
  floatSuppression?: TrainRobustnessLevel
  interferenceRobustness?: TrainRobustnessLevel
  advancedOverrides?: TrainingAdvancedOverrides
}

export interface TrainingConfigSnapshot {
  presetVersion: 1
  primitive: TrainingAlgorithm
  quality: TrainingQualityTier
  num_iterations: number
  cap_max: number
  sh_degree: number
  train_resolution_divisor: number
  load_masks: boolean
  load_depths: boolean
  load_normals: boolean
  steps_per_save: number
  eval_interval: number
  output_dir_name?: string
  ppisp_color_correction: boolean
  float_suppression: TrainRobustnessLevel
  interference_robustness: TrainRobustnessLevel
  configCustomized: boolean
  touchedFields: string[]
}

export const TRAINING_ALGORITHM_OPTIONS: {
  value: TrainingAlgorithm
  label: string
  hint: string
}[] = [
  { value: '3dgs', label: '3DGS', hint: '通用默认，适合大多数数据集。' },
  { value: 'mip', label: 'Mip', hint: '抗锯齿与多尺度观感，适合需要稳定远景的场景。' },
  { value: '3dgut', label: '3DGUT', hint: '适合广角、鱼眼等相机数据（需数据集格式支持）。' },
]

export const TRAINING_SPEED_PRESET_META: Record<
  TrainingSpeedPreset,
  { title: string; description: string; qualityTier: TrainingQualityTier; recommended?: boolean }
> = {
  fast: {
    title: '快速出结果',
    description: '优先缩短训练时间，适合快速检查数据集与预览。',
    qualityTier: 'low',
  },
  balanced: {
    title: '均衡推荐',
    description: '在训练时间与模型细节之间平衡。',
    qualityTier: 'medium',
    recommended: true,
  },
  high_detail: {
    title: '高精度细节',
    description: '增加训练预算，细节更丰富；耗时与显存需求更高（非质量承诺）。',
    qualityTier: 'high',
  },
}

export const TRAIN_FIELD_BOUNDS = {
  num_iterations: { min: 1000, max: 200000 },
  cap_max: { min: 10000, max: 10_000_000 },
  sh_degree: { min: 0, max: 4 },
  steps_per_save: { min: 100, max: 20000 },
  eval_interval: { min: 1, max: 100 },
} as const

const DEFAULT_SH_DEGREE = 3
const DEFAULT_STEPS_PER_SAVE = 2000
const DEFAULT_EVAL_INTERVAL = 8

/** train_resolve_macros quality → num_iterations + cap_max */
export function qualityMacroValues(tier: TrainingQualityTier): { num_iterations: number; cap_max: number } {
  switch (tier) {
    case 'low':
      return { num_iterations: 15_000, cap_max: 200_000 }
    case 'medium':
      return { num_iterations: 30_000, cap_max: 1_000_000 }
    case 'high':
      return { num_iterations: 50_000, cap_max: 3_000_000 }
    default:
      return { num_iterations: 30_000, cap_max: 1_000_000 }
  }
}

export function speedPresetToQuality(speed: TrainingSpeedPreset): TrainingQualityTier {
  return TRAINING_SPEED_PRESET_META[speed].qualityTier
}

export function trainResolutionDivisor(mode: TrainResolutionMode): number {
  if (mode === 'downsample_2') return 2
  if (mode === 'downsample_4') return 4
  return 0
}

export function trainResolutionLabel(divisor: number): string {
  if (divisor <= 0) return '原始分辨率'
  return `${divisor}× 降采样`
}

function baseFromSpeedPreset(speed: TrainingSpeedPreset, algorithm: TrainingAlgorithm): TrainingConfigSnapshot {
  const tier = speedPresetToQuality(speed)
  const macro = qualityMacroValues(tier)
  return {
    presetVersion: 1,
    primitive: algorithm,
    quality: tier,
    num_iterations: macro.num_iterations,
    cap_max: macro.cap_max,
    sh_degree: DEFAULT_SH_DEGREE,
    train_resolution_divisor: 0,
    load_masks: true,
    load_depths: true,
    load_normals: true,
    steps_per_save: DEFAULT_STEPS_PER_SAVE,
    eval_interval: DEFAULT_EVAL_INTERVAL,
    ppisp_color_correction: true,
    float_suppression: DEFAULT_TRAIN_ROBUSTNESS,
    interference_robustness: DEFAULT_TRAIN_ROBUSTNESS,
    configCustomized: false,
    touchedFields: [],
  }
}

export function resolveTrainingConfig(
  user: TrainingUserConfig,
  _dataset?: TrainingDatasetHint | null,
): TrainingConfigSnapshot {
  const snap = baseFromSpeedPreset(user.speedPreset, user.algorithm)
  const tierDefaults = qualityMacroValues(snap.quality)
  const touched: string[] = []

  const adv = user.advancedOverrides ?? {}

  if (user.numIterations != null && user.numIterations !== tierDefaults.num_iterations) {
    snap.num_iterations = user.numIterations
    touched.push('num_iterations')
  }
  if (user.capMax != null && user.capMax !== tierDefaults.cap_max) {
    snap.cap_max = user.capMax
    touched.push('cap_max')
  }
  if (user.shDegree != null && user.shDegree !== DEFAULT_SH_DEGREE) {
    snap.sh_degree = user.shDegree
    touched.push('sh_degree')
  }
  if (user.trainResolutionMode && user.trainResolutionMode !== 'original') {
    snap.train_resolution_divisor = trainResolutionDivisor(user.trainResolutionMode)
    touched.push('train_resolution_divisor')
  }
  snap.primitive = user.algorithm

  if (adv.stepsPerSave != null && adv.stepsPerSave !== DEFAULT_STEPS_PER_SAVE) {
    snap.steps_per_save = adv.stepsPerSave
    touched.push('steps_per_save')
  }
  if (adv.evalInterval != null && adv.evalInterval !== DEFAULT_EVAL_INTERVAL) {
    snap.eval_interval = adv.evalInterval
    touched.push('eval_interval')
  }
  if (adv.loadMasks === false) {
    snap.load_masks = false
    touched.push('load_masks')
  }
  if (adv.loadDepths === false) {
    snap.load_depths = false
    touched.push('load_depths')
  }
  if (adv.loadNormals === false) {
    snap.load_normals = false
    touched.push('load_normals')
  }

  if (user.outputName) snap.output_dir_name = user.outputName

  snap.ppisp_color_correction = user.ppispColorCorrection !== false
  if (user.ppispColorCorrection === false) touched.push('ppisp_color_correction')
  snap.float_suppression = user.floatSuppression ?? DEFAULT_TRAIN_ROBUSTNESS
  if (snap.float_suppression !== DEFAULT_TRAIN_ROBUSTNESS) touched.push('float_suppression')
  snap.interference_robustness = user.interferenceRobustness ?? DEFAULT_TRAIN_ROBUSTNESS
  if (snap.interference_robustness !== DEFAULT_TRAIN_ROBUSTNESS) touched.push('interference_robustness')

  snap.configCustomized = touched.length > 0
  snap.touchedFields = touched
  return snap
}

export function suggestTrainingAlgorithm(dataset?: TrainingDatasetHint | null): {
  algorithm: TrainingAlgorithm
  reason: string
} {
  const profile = dataset?.executionConfig?.captureProfile
  const captureType = dataset?.userConfig?.captureType
  if (profile === 'fisheye' || profile === 'panorama' || captureType === 'panorama_fisheye') {
    return {
      algorithm: '3dgut',
      reason: '数据集疑似广角/鱼眼素材，建议尝试 3DGUT（仍可改为 3DGS 或 Mip）。',
    }
  }
  return {
    algorithm: '3dgs',
    reason: '大多数场景默认使用 3DGS。',
  }
}

export function diffFromSpeedPreset(user: TrainingUserConfig): string[] {
  const base = baseFromSpeedPreset(user.speedPreset, user.algorithm)
  const resolved = resolveTrainingConfig(user)
  const lines: string[] = []
  if (resolved.num_iterations !== base.num_iterations) lines.push(`训练迭代：${base.num_iterations} → ${qualityMacroValues(base.quality).num_iterations}`)
  if (resolved.cap_max !== base.cap_max) lines.push(`高斯上限：${base.cap_max.toLocaleString()}`)
  if (resolved.sh_degree !== base.sh_degree) lines.push(`SH 阶数：${base.sh_degree}`)
  if (resolved.train_resolution_divisor !== base.train_resolution_divisor) lines.push('训练分辨率将恢复为原始')
  if (resolved.steps_per_save !== base.steps_per_save) lines.push(`检查点间隔：${base.steps_per_save}`)
  if (resolved.eval_interval !== base.eval_interval) lines.push(`评估间隔：${base.eval_interval}`)
  return lines.length ? lines : ['迭代次数、高斯上限、SH 阶数等将恢复为本方案默认值']
}

function robustnessLabel(level: TrainRobustnessLevel): string {
  return TRAIN_ROBUSTNESS_OPTIONS.find((o) => o.value === level)?.label ?? level
}

export function formatTrainingConfigSummary(snap: TrainingConfigSnapshot): { label: string; value: string }[] {
  const speed = (Object.keys(TRAINING_SPEED_PRESET_META) as TrainingSpeedPreset[]).find(
    (k) => TRAINING_SPEED_PRESET_META[k].qualityTier === snap.quality,
  )
  const speedTitle = speed ? TRAINING_SPEED_PRESET_META[speed].title : snap.quality
  const algo = TRAINING_ALGORITHM_OPTIONS.find((a) => a.value === snap.primitive)?.label ?? snap.primitive
  return [
    { label: '训练方案', value: speedTitle },
    { label: '质量档位', value: snap.quality },
    { label: '训练算法', value: algo },
    { label: '迭代次数', value: String(snap.num_iterations) },
    { label: '高斯数量上限', value: snap.cap_max.toLocaleString() },
    { label: '训练分辨率', value: trainResolutionLabel(snap.train_resolution_divisor) },
    { label: 'SH 阶数', value: String(snap.sh_degree) },
    { label: 'PPISP 颜色校正', value: snap.ppisp_color_correction !== false ? '开启' : '关闭' },
    { label: '抑制漂浮物', value: robustnessLabel(snap.float_suppression ?? DEFAULT_TRAIN_ROBUSTNESS) },
    { label: '干扰鲁棒性', value: robustnessLabel(snap.interference_robustness ?? DEFAULT_TRAIN_ROBUSTNESS) },
    { label: '掩码/深度/法线', value: `${snap.load_masks ? '掩码' : '—'}/${snap.load_depths ? '深度' : '—'}/${snap.load_normals ? '法线' : '—'}` },
    { label: '检查点间隔', value: String(snap.steps_per_save) },
    { label: '评估间隔', value: String(snap.eval_interval) },
    { label: '已自定义', value: snap.configCustomized ? '是' : '否' },
  ]
}

/** @deprecated 种子/Mock 迁移 */
export function legacyPresetToSpeed(preset: 'preview' | 'standard' | 'quality'): TrainingSpeedPreset {
  if (preset === 'preview') return 'fast'
  if (preset === 'quality') return 'high_detail'
  return 'balanced'
}

export function validateTrainingSnapshot(snap: TrainingConfigSnapshot): string | null {
  const b = TRAIN_FIELD_BOUNDS
  if (snap.num_iterations < b.num_iterations.min || snap.num_iterations > b.num_iterations.max)
    return `迭代次数应在 ${b.num_iterations.min}–${b.num_iterations.max}`
  if (snap.cap_max < b.cap_max.min || snap.cap_max > b.cap_max.max) return '高斯上限超出允许范围'
  if (snap.sh_degree < b.sh_degree.min || snap.sh_degree > b.sh_degree.max) return 'SH 阶数应在 0–4'
  return null
}