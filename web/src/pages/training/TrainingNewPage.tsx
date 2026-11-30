import { App, Button, Card, Checkbox, Col, Collapse, Descriptions, Drawer, Form, Input, InputNumber, Modal, Radio, Row, Select, Space, Tag } from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import {
  diffFromSpeedPreset,
  formatTrainingConfigSummary,
  resolveTrainingConfig,
  suggestTrainingAlgorithm,
  TRAIN_FIELD_BOUNDS,
  TRAIN_ROBUSTNESS_OPTIONS,
  DEFAULT_TRAIN_ROBUSTNESS,
  type TrainResolutionMode,
  type TrainRobustnessLevel,
  type TrainingSpeedPreset,
  type TrainingUserConfig,
  validateTrainingSnapshot,
} from '@/domain/trainingPresets'
import { suggestTrainingOutputName, suggestTrainingTaskName } from '@/domain/defaultNames'
import { TrainingAlgorithmPicker } from '@/pages/training/components/TrainingAlgorithmPicker'
import { TrainingConfirmPanel } from '@/pages/training/components/TrainingConfirmPanel'
import { TrainingSpeedPresetCards } from '@/pages/training/components/TrainingSpeedPresetCards'
import { services } from '@/services'
import type { Dataset, Project } from '@/services/types'
import { resolveQuickSurveyReturn } from '@/utils/quickSurveyReturn'

type FormValues = {
  projectId: string
  datasetId: string
  name: string
  outputName: string
  speedPreset: TrainingSpeedPreset
  algorithm: TrainingUserConfig['algorithm']
  numIterations: number
  capMax: number
  shDegree: number
  trainResolutionMode: TrainResolutionMode
  stepsPerSave: number
  evalInterval: number
  loadMasks: boolean
  loadDepths: boolean
  loadNormals: boolean
  ppispColorCorrection: boolean
  floatSuppression: TrainRobustnessLevel
  interferenceRobustness: TrainRobustnessLevel
}

export default function TrainingNewPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form] = Form.useForm<FormValues>()
  const [projects, setProjects] = useState<Project[]>([])
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [resource, setResource] = useState<{ gpu: number; vram: number } | null>(null)
  const [paramsDrawerOpen, setParamsDrawerOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const userTouchedRef = useRef(false)

  useEffect(() => {
    void services.projects.list().then(setProjects)
    void services.resources.getStatus().then((r) => setResource({ gpu: 100 - r.gpuUtilization, vram: r.vramTotalGb - r.vramUsedGb }))
  }, [])

  const projectId = Form.useWatch('projectId', form)
  const datasetId = Form.useWatch('datasetId', form)
  const speedPreset = Form.useWatch('speedPreset', form) ?? 'balanced'
  const algorithm = Form.useWatch('algorithm', form) ?? '3dgs'

  useEffect(() => {
    if (!projectId) return
    void services.datasets.list(projectId).then((d) => setDatasets(d.filter((x) => x.status === 'ready')))
    const pj = params.get('projectId')
    if (pj) form.setFieldValue('projectId', pj)
    const ds = params.get('datasetId')
    if (ds) form.setFieldValue('datasetId', ds)
  }, [projectId, form, params])

  const selectedDataset = useMemo(() => datasets.find((d) => d.id === datasetId), [datasets, datasetId])
  const algoSuggestion = useMemo(() => suggestTrainingAlgorithm(selectedDataset), [selectedDataset])

  useEffect(() => {
    const p = projects.find((x) => x.id === projectId)
    const d = selectedDataset
    if (p && d && !params.get('copyFrom')) {
      form.setFieldValue('name', suggestTrainingTaskName(p.name, d.name))
      form.setFieldValue('outputName', suggestTrainingOutputName(d.id))
    }
  }, [projectId, selectedDataset, projects, form, params])

  useEffect(() => {
    if (!selectedDataset || userTouchedRef.current) return
    form.setFieldValue('algorithm', algoSuggestion.algorithm)
  }, [selectedDataset, algoSuggestion.algorithm, form])

  const numIterations = Form.useWatch('numIterations', form)
  const capMax = Form.useWatch('capMax', form)
  const shDegree = Form.useWatch('shDegree', form)
  const trainResolutionMode = Form.useWatch('trainResolutionMode', form)
  const outputName = Form.useWatch('outputName', form)
  const stepsPerSave = Form.useWatch('stepsPerSave', form)
  const evalInterval = Form.useWatch('evalInterval', form)
  const loadMasks = Form.useWatch('loadMasks', form)
  const loadDepths = Form.useWatch('loadDepths', form)
  const loadNormals = Form.useWatch('loadNormals', form)
  const ppispColorCorrection = Form.useWatch('ppispColorCorrection', form)
  const floatSuppression = Form.useWatch('floatSuppression', form)
  const interferenceRobustness = Form.useWatch('interferenceRobustness', form)

  const userConfig = useMemo((): TrainingUserConfig => {
    return {
      speedPreset,
      algorithm,
      numIterations,
      capMax,
      shDegree,
      trainResolutionMode,
      outputName,
      ppispColorCorrection,
      floatSuppression,
      interferenceRobustness,
      advancedOverrides: {
        stepsPerSave,
        evalInterval,
        loadMasks,
        loadDepths,
        loadNormals,
      },
    }
  }, [
    speedPreset,
    algorithm,
    numIterations,
    capMax,
    shDegree,
    trainResolutionMode,
    outputName,
    ppispColorCorrection,
    floatSuppression,
    interferenceRobustness,
    stepsPerSave,
    evalInterval,
    loadMasks,
    loadDepths,
    loadNormals,
  ])

  const snapshot = useMemo(() => resolveTrainingConfig(userConfig, selectedDataset), [userConfig, selectedDataset])

  const applyPresetToForm = (preset: TrainingSpeedPreset) => {
    const snap = resolveTrainingConfig({ speedPreset: preset, algorithm: form.getFieldValue('algorithm') ?? '3dgs' })
    form.setFieldsValue({
      speedPreset: preset,
      numIterations: snap.num_iterations,
      capMax: snap.cap_max,
      shDegree: snap.sh_degree,
      trainResolutionMode: 'original',
      stepsPerSave: snap.steps_per_save,
      evalInterval: snap.eval_interval,
      loadMasks: snap.load_masks,
      loadDepths: snap.load_depths,
      loadNormals: snap.load_normals,
    })
    userTouchedRef.current = false
  }

  const onSpeedPresetChange = (next: TrainingSpeedPreset) => {
    const current = form.getFieldsValue() as FormValues
    const probe: TrainingUserConfig = {
      speedPreset: current.speedPreset,
      algorithm: current.algorithm,
      numIterations: current.numIterations,
      capMax: current.capMax,
      shDegree: current.shDegree,
      trainResolutionMode: current.trainResolutionMode,
      advancedOverrides: {
        stepsPerSave: current.stepsPerSave,
        evalInterval: current.evalInterval,
        loadMasks: current.loadMasks,
        loadDepths: current.loadDepths,
        loadNormals: current.loadNormals,
      },
    }
    const customized = resolveTrainingConfig(probe).configCustomized
    if (customized) {
      Modal.confirm({
        title: '切换训练方案',
        content: (
          <div>
            <p>将重置与方案相关的参数：</p>
            <ul>
              {diffFromSpeedPreset(probe).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ),
        onOk: () => applyPresetToForm(next),
      })
      return
    }
    applyPresetToForm(next)
  }

  useEffect(() => {
    const copyFrom = params.get('copyFrom')
    if (!copyFrom) return
    void services.training.get(copyFrom).then((task) => {
      if (!task) return
      const s = task.configSnapshot
      form.setFieldsValue({
        projectId: task.projectId,
        datasetId: task.datasetId,
        name: `${task.name} 副本`,
        speedPreset: task.speedPreset,
        algorithm: task.algorithm,
        numIterations: s.num_iterations,
        capMax: s.cap_max,
        shDegree: s.sh_degree,
        trainResolutionMode:
          s.train_resolution_divisor === 2 ? 'downsample_2' : s.train_resolution_divisor === 4 ? 'downsample_4' : 'original',
        stepsPerSave: s.steps_per_save,
        evalInterval: s.eval_interval,
        loadMasks: s.load_masks,
        loadDepths: s.load_depths,
        loadNormals: s.load_normals,
        outputName: s.output_dir_name ?? suggestTrainingOutputName(task.datasetId),
        ppispColorCorrection: s.ppisp_color_correction !== false,
        floatSuppression: s.float_suppression ?? DEFAULT_TRAIN_ROBUSTNESS,
        interferenceRobustness: s.interference_robustness ?? DEFAULT_TRAIN_ROBUSTNESS,
      })
    })
  }, [params, form])

  const onFinish = async (values: FormValues) => {
    const cfg: TrainingUserConfig = {
      speedPreset: values.speedPreset,
      algorithm: values.algorithm,
      numIterations: values.numIterations,
      capMax: values.capMax,
      shDegree: values.shDegree,
      trainResolutionMode: values.trainResolutionMode,
      outputName: values.outputName,
      ppispColorCorrection: values.ppispColorCorrection,
      floatSuppression: values.floatSuppression,
      interferenceRobustness: values.interferenceRobustness,
      advancedOverrides: {
        stepsPerSave: values.stepsPerSave,
        evalInterval: values.evalInterval,
        loadMasks: values.loadMasks,
        loadDepths: values.loadDepths,
        loadNormals: values.loadNormals,
      },
    }
    const snap = resolveTrainingConfig(cfg, selectedDataset)
    const err = validateTrainingSnapshot(snap)
    if (err) {
      message.error(err)
      return
    }
    setSubmitting(true)
    try {
      const task = await services.training.create({
        projectId: values.projectId,
        datasetId: values.datasetId,
        name: values.name || suggestTrainingTaskName('项目', '数据集'),
        speedPreset: values.speedPreset,
        algorithm: values.algorithm,
        configSnapshot: snap,
        datasetRevision: selectedDataset?.revision,
        configCustomized: snap.configCustomized,
      })
      message.success('现场重建任务已创建')
      const fromQ = fromParam ? `?from=${encodeURIComponent(fromParam)}` : ''
      navigate(`/training/${task.id}${fromQ}`)
    } catch (e) {
      message.error(e instanceof Error ? e.message : '创建失败')
    } finally {
      setSubmitting(false)
    }
  }

  const projectName = projects.find((p) => p.id === projectId)?.name
  const fromParam = params.get('from')
  const returnHref = resolveQuickSurveyReturn({
    from: fromParam,
    projectId: projectId || params.get('projectId'),
    step: 'rebuild',
  })
  const backToQuickSurvey = Boolean(fromParam?.includes('/quick-survey') || params.get('projectId'))

  return (
    <div>
      <PageHeader
        title="开始三维重建"
        description="选择案件现场资料与重建方案；详细算法参数可在高级选项中调整。"
        breadcrumb={
          backToQuickSurvey
            ? [
                { title: '事故快勘', href: returnHref },
                { title: projectName || '本案', href: returnHref },
                { title: '开始三维重建' },
              ]
            : [{ title: '三维重建', href: '/training' }, { title: '开始三维重建' }]
        }
        onBack={() => navigate(backToQuickSurvey ? returnHref : '/training')}
        backTitle={backToQuickSurvey ? '返回事故快勘' : '返回重建列表'}
      />
      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <Card className="panel-card">
            <Form
              form={form}
              layout="vertical"
              initialValues={{
                speedPreset: 'balanced',
                algorithm: '3dgs',
                numIterations: 30_000,
                capMax: 1_000_000,
                shDegree: 3,
                trainResolutionMode: 'original',
                stepsPerSave: 2000,
                evalInterval: 8,
                loadMasks: true,
                loadDepths: true,
                loadNormals: true,
                ppispColorCorrection: true,
                floatSuppression: DEFAULT_TRAIN_ROBUSTNESS,
                interferenceRobustness: DEFAULT_TRAIN_ROBUSTNESS,
              }}
              onValuesChange={() => {
                userTouchedRef.current = true
              }}
              onFinish={(v) => void onFinish(v)}
            >
              <Form.Item name="projectId" label="案件" rules={[{ required: true }]}>
                <Select options={projects.map((p) => ({ value: p.id, label: p.name }))} />
              </Form.Item>
              <Form.Item name="datasetId" label="现场资料 / 重建数据集" rules={[{ required: true }]}>
                <Select options={datasets.map((d) => ({ value: d.id, label: d.name }))} />
              </Form.Item>
              <Form.Item name="name" label="重建任务名称" rules={[{ required: true }]}>
                <Input placeholder="根据案件与资料自动建议" />
              </Form.Item>

              <Form.Item name="speedPreset" hidden>
                <Input />
              </Form.Item>
              <Form.Item label="重建方案" required>
                <TrainingSpeedPresetCards value={speedPreset} onChange={onSpeedPresetChange} />
              </Form.Item>

              <Form.Item name="algorithm" label="训练算法" rules={[{ required: true }]}>
                <TrainingAlgorithmPicker recommended={algoSuggestion.algorithm} recommendReason={algoSuggestion.reason} />
              </Form.Item>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="numIterations" label="训练迭代次数">
                    <InputNumber
                      min={TRAIN_FIELD_BOUNDS.num_iterations.min}
                      max={TRAIN_FIELD_BOUNDS.num_iterations.max}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="trainResolutionMode" label="训练分辨率">
                    <Radio.Group>
                      <Radio value="original">原始</Radio>
                      <Radio value="downsample_2">2× 降采样</Radio>
                      <Radio value="downsample_4">4× 降采样</Radio>
                    </Radio.Group>
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="capMax"
                label="最大高斯数量（上限，非保证达到）"
                extra="数值越大，显存与训练时间通常越高。"
              >
                <InputNumber
                  min={TRAIN_FIELD_BOUNDS.cap_max.min}
                  max={TRAIN_FIELD_BOUNDS.cap_max.max}
                  style={{ width: '100%' }}
                  formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                />
              </Form.Item>

              <Form.Item name="ppispColorCorrection" valuePropName="checked">
                <Checkbox>PPISP 颜色校正</Checkbox>
              </Form.Item>
              <Row gutter={12} align="middle">
                <Col span={12}>
                  <Form.Item name="floatSuppression" label="抑制漂浮物" style={{ marginBottom: 8 }}>
                    <Select options={TRAIN_ROBUSTNESS_OPTIONS} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="interferenceRobustness" label="干扰鲁棒性" style={{ marginBottom: 8 }}>
                    <Select options={TRAIN_ROBUSTNESS_OPTIONS} />
                  </Form.Item>
                </Col>
              </Row>

              <Collapse
                items={[
                  {
                    key: 'adv',
                    label: '更多设置',
                    children: (
                      <>
                        <Form.Item
                          name="shDegree"
                          label="SH 颜色细节阶数"
                          extra="阶数越高，视角相关颜色越细腻，训练更慢。"
                        >
                          <InputNumber min={0} max={4} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item name="outputName" label="输出目录名">
                          <Input placeholder="自动生成" />
                        </Form.Item>
                        <Row gutter={12}>
                          <Col span={12}>
                            <Form.Item name="stepsPerSave" label="检查点间隔（迭代）">
                              <InputNumber min={100} max={20000} style={{ width: '100%' }} />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="evalInterval" label="评估频率">
                              <InputNumber min={1} max={100} style={{ width: '100%' }} />
                            </Form.Item>
                          </Col>
                        </Row>
                        <Form.Item label="数据集附加输入">
                          <Space direction="vertical">
                            <Form.Item name="loadMasks" valuePropName="checked" noStyle>
                              <Checkbox>加载掩码</Checkbox>
                            </Form.Item>
                            <Form.Item name="loadDepths" valuePropName="checked" noStyle>
                              <Checkbox>加载深度</Checkbox>
                            </Form.Item>
                            <Form.Item name="loadNormals" valuePropName="checked" noStyle>
                              <Checkbox>加载法线</Checkbox>
                            </Form.Item>
                          </Space>
                        </Form.Item>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          优化器、密化、学习率等 expert 参数待 HTTP 训练 API 接入。
                        </p>
                      </>
                    ),
                  },
                ]}
              />

              <Space style={{ marginTop: 16 }}>
                <Button type="link" onClick={() => setParamsDrawerOpen(true)}>
                  查看本方案参数
                </Button>
                {snapshot.configCustomized ? <Tag color="warning">已自定义</Tag> : null}
              </Space>

              <Button type="primary" htmlType="submit" loading={submitting} style={{ marginTop: 16 }}>
                创建任务
              </Button>
            </Form>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card className="panel-card" title="配置确认">
            <TrainingConfirmPanel
              projectName={projectName}
              dataset={selectedDataset}
              speedPreset={speedPreset}
              snapshot={snapshot}
              gpuFreePct={resource?.gpu}
              vramFreeGb={resource?.vram}
              configCustomized={snapshot.configCustomized}
            />
          </Card>
        </Col>
      </Row>

      <Drawer title="本方案参数" open={paramsDrawerOpen} onClose={() => setParamsDrawerOpen(false)} width={400}>
        <Descriptions column={1} size="small" items={formatTrainingConfigSummary(snapshot).map((r) => ({ key: r.label, label: r.label, children: r.value }))} />
      </Drawer>
    </div>
  )
}
