import { resolveTrainingConfig } from '@/domain/trainingPresets'
import type {
  Annotation,
  Dataset,
  Measurement,
  ModelAsset,
  ModelVersion,
  Project,
  Report,
  ScreenshotAsset,
  SourceAsset,
  TrainingCheckpoint,
  TrainingMetric,
  TrainingTask,
} from '@/services/types'

const now = () => new Date().toISOString()

export const SEED_VERSION = 7

function trainSnap(speed: 'fast' | 'balanced' | 'high_detail', algorithm: '3dgs' | 'mip' | '3dgut' = '3dgs') {
  return resolveTrainingConfig({ speedPreset: speed, algorithm })
}

export function buildSeedData() {
  const projects: Project[] = [
    {
      id: 'proj-intersection',
      name: '演示案件 A',
      code: 'DEMO-2026-001',
      location: '上海市浦东新区张杨路与世纪大道交叉口',
      description: '演示：路口碰撞事故现场三维与现场图编制。人员与号牌均为演示虚构。',
      status: 'active',
      primaryModelId: 'model-intersection-main',
      accidentOccurredAt: '2026-01-12T08:40:00.000Z',
      assigneeName: '演示承办员甲',
      handlingUnit: '演示交警大队（非真实单位）',
      notes: '演示备注：用于系统联调，非真实办案信息。',
      createdAt: '2026-01-12T08:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'proj-parking',
      name: '演示案件 B',
      code: 'DEMO-2026-002',
      location: '杭州市西湖区文三路',
      description: '演示：停车场刮擦事故现场资料整理。',
      status: 'active',
      accidentOccurredAt: '2026-02-03T07:20:00.000Z',
      assigneeName: '演示承办员乙',
      handlingUnit: '演示交警中队（非真实单位）',
      createdAt: '2026-02-03T09:30:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'proj-campus',
      name: '演示案件 C',
      code: 'DEMO-2026-003',
      location: '苏州市工业园区星湖街 328 号',
      description: '演示：园区道路通行条件记录。',
      status: 'active',
      // 故意缺少事故时间等字段，用于验证「未填写」兼容
      createdAt: '2026-03-18T10:15:00.000Z',
      updatedAt: now(),
    },
  ]

  const datasets: Dataset[] = [
    {
      id: 'ds-intersection-1',
      projectId: 'proj-intersection',
      name: '路口监控视频抽帧集',
      sourceType: '视频抽帧',
      imageCount: 486,
      resolution: '1920×1080',
      registeredCameras: 42,
      maskStatus: 'done',
      rebuildStatus: 'success',
      status: 'ready',
      revision: 1,
      previewStatus: 'ready',
      intrinsicModelCount: 1,
      result: {
        inputImages: 510,
        keptImages: 486,
        excludedImages: 24,
        registeredImages: 42,
        intrinsicModelCount: 1,
        sparsePointCount: 18420,
        connectedComponents: 1,
        totalDurationSec: 892,
        quality: 'trainable',
        warnings: [],
        excludeReasons: { 模糊: 12, 重复: 8, 过曝: 4 },
      },
      createdAt: '2026-01-14T02:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'ds-parking-1',
      projectId: 'proj-parking',
      name: '停车场照片批次 A',
      sourceType: '照片',
      imageCount: 312,
      resolution: '4032×3024',
      registeredCameras: 28,
      maskStatus: 'demo',
      rebuildStatus: 'processing',
      status: 'processing',
      createdAt: '2026-02-05T03:20:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'ds-campus-1',
      projectId: 'proj-campus',
      name: '园区道路巡航视频',
      sourceType: '视频抽帧',
      imageCount: 156,
      resolution: '3840×2160',
      registeredCameras: 18,
      maskStatus: 'none',
      rebuildStatus: 'none',
      status: 'draft',
      createdAt: '2026-03-20T04:00:00.000Z',
      updatedAt: now(),
    },
  ]

  const trainingTasks: TrainingTask[] = [
    {
      id: 'train-intersection-run',
      projectId: 'proj-intersection',
      datasetId: 'ds-intersection-1',
      name: '路口标准质量训练',
      speedPreset: 'balanced',
      qualityTier: 'medium',
      algorithm: '3dgs',
      status: 'running',
      iterations: 30000,
      configSnapshot: trainSnap('balanced'),
      configCustomized: false,
      currentIteration: 18420,
      resourceLabel: 'GPU-0 · 演示节点',
      elapsedSec: 12600,
      etaSec: 5200,
      loss: 0.0241,
      psnr: 28.6,
      ssim: 0.892,
      createdAt: '2026-01-16T06:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'train-parking-queue',
      projectId: 'proj-parking',
      datasetId: 'ds-parking-1',
      name: '停车场快速预览',
      speedPreset: 'fast',
      qualityTier: 'low',
      algorithm: '3dgs',
      status: 'queued',
      iterations: 15000,
      configSnapshot: trainSnap('fast'),
      configCustomized: false,
      currentIteration: 0,
      resourceLabel: '排队中',
      elapsedSec: 0,
      createdAt: '2026-02-06T01:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'train-intersection-done',
      projectId: 'proj-intersection',
      datasetId: 'ds-intersection-1',
      name: '路口高质量终版',
      speedPreset: 'high_detail',
      qualityTier: 'high',
      algorithm: '3dgs',
      status: 'completed',
      iterations: 50000,
      configSnapshot: trainSnap('high_detail'),
      configCustomized: false,
      currentIteration: 40000,
      resourceLabel: 'GPU-0',
      elapsedSec: 28800,
      loss: 0.0189,
      psnr: 31.2,
      ssim: 0.921,
      createdAt: '2026-01-10T00:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'train-campus-fail',
      projectId: 'proj-campus',
      datasetId: 'ds-campus-1',
      name: '园区试运行',
      speedPreset: 'fast',
      qualityTier: 'low',
      algorithm: 'mip',
      status: 'failed',
      iterations: 15000,
      configSnapshot: trainSnap('fast', 'mip'),
      configCustomized: false,
      currentIteration: 1200,
      resourceLabel: 'GPU-1',
      elapsedSec: 900,
      createdAt: '2026-03-21T02:00:00.000Z',
      updatedAt: now(),
    },
  ]

  const models: ModelAsset[] = [
    {
      id: 'model-intersection-main',
      projectId: 'proj-intersection',
      trainingTaskId: 'train-intersection-done',
      name: '路口主场景高斯模型',
      format: 'splat',
      sizeBytes: 1_250_000_000,
      gaussianCount: 12_400_000,
      currentVersionId: 'mv-intersection-1',
      isPrimary: true,
      source: 'training',
      createdAt: '2026-01-18T12:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'model-parking-demo',
      projectId: 'proj-parking',
      name: '停车场演示模型',
      format: 'ply',
      sizeBytes: 420_000_000,
      gaussianCount: 3_200_000,
      currentVersionId: 'mv-parking-1',
      isPrimary: true,
      source: 'import',
      createdAt: '2026-02-07T08:00:00.000Z',
      updatedAt: now(),
    },
  ]

  const modelVersions: ModelVersion[] = [
    { id: 'mv-intersection-1', modelId: 'model-intersection-main', label: 'v1.0 训练输出', createdAt: '2026-01-18T12:00:00.000Z' },
    { id: 'mv-intersection-2', modelId: 'model-intersection-main', label: 'v1.1 标注后副本', createdAt: '2026-01-19T09:00:00.000Z', note: '演示副本' },
    { id: 'mv-parking-1', modelId: 'model-parking-demo', label: 'v1.0 导入', createdAt: '2026-02-07T08:00:00.000Z' },
  ]

  const screenshots: ScreenshotAsset[] = [
    {
      id: 'shot-intersection-1',
      projectId: 'proj-intersection',
      name: '路口俯视截图',
      modelId: 'model-intersection-main',
      modelVersionId: 'mv-intersection-1',
      imageAssetId: 'screenshot:shot-intersection-1',
      blobKey: 'screenshot:shot-intersection-1',
      includeAnnotations: true,
      calibrationState: 'calibrated',
      cameraSnapshot: '{"demo":true}',
      createdAt: '2026-01-19T10:30:00.000Z',
    },
  ]

  const longNotes = [
    '现场车道标线清晰，北侧人行道存在施工围挡，需在平面图中单独标注围挡范围。',
    '东侧支路设有临时导向标志，与导航地图不一致，以现场实测为准。',
    '西侧掉头缺口处路面附着物较多，影响抽帧质量，训练阶段已剔除 12 张模糊帧。',
    '雨天留痕明显，部分区域反光较强，测量结果需在报告中注明天气影响。',
    '当事人车辆最终停放位置已用箭头标注，物理距离以标定后数值为准。',
  ].join('\n')

  const reports: Report[] = [
    {
      id: 'report-intersection-scene',
      projectId: 'proj-intersection',
      kind: 'scene',
      templateId: 'scene',
      sourceModelId: 'model-intersection-main',
      sourceModelVersionId: 'mv-intersection-1',
      sourceScreenshotId: 'shot-intersection-1',
      mainImageAssetId: 'screenshot:shot-intersection-1',
      name: '现场实景记录图',
      code: 'RPT-URB-001',
      status: 'generated',
      revision: 2,
      fields: {
        place: '上海市浦东新区张杨路与世纪大道交叉口',
        arrive: '2026-01-12 09:15',
        date: '2026-01-19',
        weather: '阴，路面潮湿',
        road: '沥青路面，局部修补',
        north: '上北下南',
        notes: longNotes,
        surveyor: '张明',
        draftsperson: '李绘制',
        party: '—',
        witness: '—',
      },
      createdAt: '2026-01-19T11:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'report-parking-scene',
      projectId: 'proj-parking',
      kind: 'scene',
      templateId: 'scene',
      sourceModelId: 'model-parking-demo',
      sourceModelVersionId: 'mv-parking-1',
      name: '现场实景记录图',
      code: 'RPT-PARK-002',
      status: 'incomplete',
      revision: 0,
      fields: {
        place: '杭州市西湖区文三路智慧停车场',
        arrive: '',
        date: '2026-02-08',
        weather: '',
        road: '混凝土',
        north: '上北下南',
        notes: '',
        surveyor: '王勘查',
        draftsperson: '',
        party: '',
        witness: '',
      },
      aiPendingFields: ['arrive', 'weather'],
      createdAt: '2026-02-08T14:00:00.000Z',
      updatedAt: now(),
    },
    {
      id: 'report-campus-record',
      projectId: 'proj-campus',
      kind: 'record',
      templateId: 'record',
      name: '现场记录图',
      code: 'RPT-CAM-003',
      status: 'draft',
      revision: 0,
      fields: {
        place: '苏州市工业园区星湖街 328 号园区',
        arrive: '2026-03-20 08:40',
        date: '2026-03-22',
        weather: '晴',
        road: '园区沥青路',
        north: '上北下南',
        notes: '示意图，比例尚未验证。',
        surveyor: '赵工',
        draftsperson: '赵工',
        party: '—',
        witness: '—',
        scale: '未按比例绘制',
        baseline: '路缘石',
        scaleVerified: 'false',
        plan_unit: '米',
      },
      createdAt: '2026-03-22T09:00:00.000Z',
      updatedAt: now(),
    },
  ]

  const activities = [
    {
      id: 'act-1',
      projectId: 'proj-intersection',
      message: '生成现场实景记录图 RPT-URB-001',
      createdAt: '2026-01-19T11:00:00.000Z',
    },
    {
      id: 'act-2',
      projectId: 'proj-intersection',
      message: '保存模型截图 shot-intersection-1',
      createdAt: '2026-01-19T10:30:00.000Z',
    },
  ]

  const sourceAssets: SourceAsset[] = [
    {
      id: 'asset-intersection-vid',
      projectId: 'proj-intersection',
      name: 'intersection_dashcam.mp4',
      type: 'video',
      sizeBytes: 2_400_000_000,
      durationSec: 480,
      resolution: '1920×1080',
      uploadProgress: 100,
      status: 'done',
      createdAt: '2026-01-13T01:00:00.000Z',
    },
  ]

  const metrics: TrainingMetric[] = []
  const doneTask = trainingTasks.find((t) => t.id === 'train-intersection-done')!
  const runTask = trainingTasks.find((t) => t.id === 'train-intersection-run')!
  for (const task of [doneTask, runTask]) {
    const max = task.currentIteration
    for (let i = 500; i <= max; i += 500) {
      const t = i / task.iterations
      metrics.push({
        taskId: task.id,
        iteration: i,
        loss: 0.35 * Math.exp(-3.5 * t) + 0.015 + Math.random() * 0.005,
        psnr: 18 + 14 * t + Math.random(),
        ssim: 0.55 + 0.38 * t,
        timestamp: now(),
      })
    }
  }

  const checkpoints: TrainingCheckpoint[] = [
    { id: 'ckpt-1', taskId: 'train-intersection-done', iteration: 10000, createdAt: '2026-01-17T18:00:00.000Z' },
    { id: 'ckpt-2', taskId: 'train-intersection-done', iteration: 25000, createdAt: '2026-01-18T06:00:00.000Z' },
    { id: 'ckpt-3', taskId: 'train-intersection-done', iteration: 40000, createdAt: '2026-01-18T12:00:00.000Z' },
  ]

  const measurements: Measurement[] = []
  const annotations: Annotation[] = []

  return {
    projects,
    datasets,
    trainingTasks,
    models,
    modelVersions,
    screenshots,
    reports,
    sourceAssets,
    metrics,
    checkpoints,
    measurements,
    annotations,
    imageAssets: [] as import('@/services/types').ImageAsset[],
    activities,
    reportDuplicates: [] as import('@/services/types').ReportDuplicateArchive[],
    datasetJobs: [] as import('@/services/types').DatasetJob[],
    datasetImages: [] as import('@/services/types').DatasetImageRecord[],
    reportJobs: [] as import('@/services/types').ReportJob[],
  }
}

export type SeedBundle = ReturnType<typeof buildSeedData>