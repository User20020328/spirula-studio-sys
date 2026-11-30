import { App, Form, Input, Modal, Steps, Upload } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { suggestDatasetName } from '@/domain/defaultNames'
import {
  estimateSubmissionSummary,
  resolveExecutionConfig,
  type CaptureType,
  type DatasetAdvancedOverrides,
  type DatasetUserConfig,
  type InterferenceMode,
  type ProcessingPreset,
  type VideoRange,
} from '@/domain/datasetPresets'
import { DatasetStepAssets } from '@/pages/datasets/components/DatasetStepAssets'
import { DatasetStepGenerate } from '@/pages/datasets/components/DatasetStepGenerate'
import { DatasetStepPlan } from '@/pages/datasets/components/DatasetStepPlan'
import { services } from '@/services'
import { useNotificationStore } from '@/store/useNotificationStore'
import type { DatasetJob, InterferenceExcludeTarget, Project, SourceAsset } from '@/services/types'
import { resolveQuickSurveyReturn } from '@/utils/quickSurveyReturn'

const WIZARD_STEPS = ['添加素材', '确认处理方案', '生成与查看结果']

export default function DatasetNewPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const projectIdParam = params.get('projectId') ?? ''
  const datasetIdParam = params.get('datasetId')
  const reprocessId = params.get('reprocess')
  const stepParam = Number(params.get('step') ?? 0)

  const [step, setStep] = useState(Number.isFinite(stepParam) ? stepParam : 0)
  const [projects, setProjects] = useState<Project[]>([])
  const [projectId, setProjectId] = useState(projectIdParam)
  const [assets, setAssets] = useState<SourceAsset[]>([])
  const [datasetName, setDatasetName] = useState('新数据集')
  const [datasetId, setDatasetId] = useState<string | null>(datasetIdParam)
  const [job, setJob] = useState<DatasetJob | null>(null)
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([])
  const [captureType, setCaptureType] = useState<CaptureType>('auto')
  const [preset, setPreset] = useState<ProcessingPreset>('standard')
  const [interference, setInterference] = useState<InterferenceMode>('none')
  const [excludeTargets, setExcludeTargets] = useState<InterferenceExcludeTarget[]>([])
  const [videoRanges, setVideoRanges] = useState<VideoRange[]>([])
  const [advanced, setAdvanced] = useState<DatasetAdvancedOverrides>({ frameMode: 'auto' })
  const [starting, setStarting] = useState(false)
  const [createProjectOpen, setCreateProjectOpen] = useState(false)
  const [projectForm] = Form.useForm()
  const pushNotice = useNotificationStore((s) => s.push)

  const reloadProjects = () => void services.projects.list().then((rows) => setProjects([...rows]))

  useEffect(() => {
    reloadProjects()
  }, [])

  useEffect(() => {
    if (!projectId) return
    void services.uploads.listAssets(projectId).then(setAssets)
    const p = projects.find((x) => x.id === projectId)
    if (p && datasetName === '新数据集') setDatasetName(suggestDatasetName(p.name, 0))
  }, [projectId, projects])

  useEffect(() => {
    if (!reprocessId) return
    void services.datasets.get(reprocessId).then((ds) => {
      if (!ds) return
      setProjectId(ds.projectId)
      setDatasetName(`${ds.name} 重新处理`)
      setDatasetId(null)
      if (ds.userConfig) {
        setCaptureType(ds.userConfig.captureType)
        setPreset(ds.userConfig.processingPreset)
        setInterference(ds.userConfig.interference)
        setExcludeTargets(ds.userConfig.excludeTargets ?? [])
        setSelectedAssetIds(ds.userConfig.sourceAssetIds)
        setVideoRanges(ds.userConfig.videoRanges ?? [])
        setAdvanced(ds.userConfig.advancedOverrides ?? { frameMode: 'auto' })
      }
    })
  }, [reprocessId])

  useEffect(() => {
    if (!datasetIdParam) return
    void services.datasets.getJobForDataset(datasetIdParam).then((j) => {
      if (j) {
        setDatasetId(datasetIdParam)
        setJob(j)
        setStep(2)
      }
    })
  }, [datasetIdParam])

  const userConfig = useMemo((): DatasetUserConfig | null => {
    if (!projectId || !datasetName.trim() || !selectedAssetIds.length) return null
    return {
      projectId,
      name: datasetName,
      sourceAssetIds: selectedAssetIds,
      videoRanges,
      captureType,
      processingPreset: preset,
      interference,
      excludeTargets: interference === 'exclude_objects' ? excludeTargets : undefined,
      advancedOverrides: advanced,
    }
  }, [projectId, datasetName, selectedAssetIds, videoRanges, captureType, preset, interference, excludeTargets, advanced])

  const summary = useMemo(() => {
    if (!userConfig) return null
    const picked = assets.filter((a) => selectedAssetIds.includes(a.id))
    const execution = resolveExecutionConfig(userConfig, picked)
    return estimateSubmissionSummary(userConfig, picked, execution)
  }, [userConfig, assets, selectedAssetIds])

  const createProject = async () => {
    const values = await projectForm.validateFields()
    const p = await services.projects.create({
      name: values.name as string,
      code: (values.code as string) || `PRJ-${Date.now().toString(36).toUpperCase()}`,
      location: (values.location as string) || '',
      description: (values.description as string) || '',
    })
    message.success(`案件「${p.name}」已创建`)
    setCreateProjectOpen(false)
    projectForm.resetFields()
    reloadProjects()
    setProjectId(p.id)
    setDatasetName(suggestDatasetName(p.name, 0))
  }

  const uploadProps = {
    multiple: true,
    showUploadList: false,
    beforeUpload: (file: File) => {
      if (!projectId) {
        message.warning('请先选择案件')
        return Upload.LIST_IGNORE
      }
      const type = file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : 'folder'
      void services.uploads.addMockUpload(projectId, file.name, file.size, type).then((a) => {
        setAssets((prev) => [...prev, a])
        pushNotice({
          title: '上传进行中',
          message: file.name,
          kind: 'upload',
          refId: a.id,
          href: '/datasets/new',
        })
      })
      return false
    },
  }

  const startJob = async () => {
    if (!userConfig) {
      message.error('请完成素材与方案配置')
      return
    }
    setStarting(true)
    try {
      let dsId = datasetId
      if (!dsId) {
        const ds = await services.datasets.createOrUpdateDraft(projectId, datasetName, userConfig)
        dsId = ds.id
        setDatasetId(dsId)
      } else {
        await services.datasets.updateDraft(dsId, { name: datasetName, userConfig })
      }
      const j = await services.datasets.startJobWithConfig(dsId, userConfig)
      setJob(j)
      pushNotice({
        title: '数据集生成',
        message: datasetName,
        kind: 'dataset',
        refId: j.id,
        href: `/datasets/${dsId}`,
      })
    } catch (e) {
      message.error(e instanceof Error ? e.message : '提交失败')
    } finally {
      setStarting(false)
    }
  }

  const fromParam = params.get('from')
  const returnHref = resolveQuickSurveyReturn({
    from: fromParam,
    projectId: projectId || projectIdParam,
    step: 'collect',
  })
  const backToQuickSurvey = Boolean(fromParam?.includes('/quick-survey'))

  return (
    <div>
      <PageHeader
        title="整理现场资料"
        description="三步向导：选素材 → 确认方案 → 生成并在完成后查看稀疏重建预览。"
        breadcrumb={
          backToQuickSurvey
            ? [{ title: '事故快勘', href: returnHref }, { title: '整理现场资料' }]
            : undefined
        }
        onBack={backToQuickSurvey ? () => navigate(returnHref) : undefined}
        backTitle="返回事故快勘"
      />
      <Steps current={step} items={WIZARD_STEPS.map((s) => ({ title: s }))} style={{ marginBottom: 24 }} />

      {step === 0 ? (
        <DatasetStepAssets
          projectId={projectId}
          setProjectId={setProjectId}
          projects={projects}
          datasetName={datasetName}
          setDatasetName={setDatasetName}
          assets={assets}
          setAssets={setAssets}
          captureType={captureType}
          setCaptureType={setCaptureType}
          videoRanges={videoRanges}
          setVideoRanges={setVideoRanges}
          selectedAssetIds={selectedAssetIds}
          setSelectedAssetIds={setSelectedAssetIds}
          onCreateProject={() => setCreateProjectOpen(true)}
          uploadProps={uploadProps}
          onBack={() => navigate(backToQuickSurvey ? returnHref : '/projects')}
          onNext={() => setStep(1)}
        />
      ) : null}

      {step === 1 ? (
        <DatasetStepPlan
          preset={preset}
          setPreset={setPreset}
          interference={interference}
          setInterference={setInterference}
          excludeTargets={excludeTargets}
          setExcludeTargets={setExcludeTargets}
          summary={summary}
          advanced={advanced}
          setAdvanced={setAdvanced}
          onBack={() => setStep(0)}
          onNext={() => setStep(2)}
        />
      ) : null}

      {step === 2 ? (
        <DatasetStepGenerate
          projectId={projectId}
          datasetId={datasetId}
          job={job}
          setJob={setJob}
          summary={summary}
          datasetName={datasetName}
          onStart={startJob}
          onBack={() => setStep(1)}
          starting={starting}
        />
      ) : null}

      <Modal
        title="新建案件"
        open={createProjectOpen}
        onCancel={() => setCreateProjectOpen(false)}
        onOk={() => void createProject()}
        destroyOnClose
      >
        <Form form={projectForm} layout="vertical">
          <Form.Item name="name" label="案件名称" rules={[{ required: true, message: '请输入案件名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="code" label="案件编号" extra="本系统标识，非外部正式案号">
            <Input placeholder="可选" />
          </Form.Item>
          <Form.Item name="location" label="事故地点">
            <Input />
          </Form.Item>
          <Form.Item name="description" label="简要情况">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}