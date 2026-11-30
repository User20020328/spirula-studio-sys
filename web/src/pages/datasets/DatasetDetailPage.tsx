import { Button, Card, Col, Image, Row, Select, Space, Tabs, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DatasetResultViewer } from '@/components/datasets/DatasetResultViewer'
import { PageHeader } from '@/components/common/PageHeader'
import { DatasetResultStats } from '@/pages/datasets/components/DatasetResultStats'
import { services } from '@/services'
import type { Dataset, DatasetImageRecord, DatasetPreviewBundle, Project } from '@/services/types'
import { resolveQuickSurveyReturn } from '@/utils/quickSurveyReturn'

const statusLabel: Record<Dataset['status'], string> = {
  draft: '草稿',
  processing: '处理中',
  ready: '已就绪',
  failed: '失败',
}

export default function DatasetDetailPage() {
  const { datasetId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const tab = searchParams.get('tab') ?? 'result'
  const navigate = useNavigate()
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [preview, setPreview] = useState<DatasetPreviewBundle | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [images, setImages] = useState<DatasetImageRecord[]>([])
  const [imageFilter, setImageFilter] = useState<string>('all')

  useEffect(() => {
    void services.datasets.get(datasetId).then(async (d) => {
      setDataset(d)
      if (d) {
        const p = await services.projects.get(d.projectId)
        setProject(p)
        if (d.status === 'ready') loadPreview(d)
        setImages(await services.datasets.listImages(datasetId, 'all'))
      }
    })
  }, [datasetId])

  const loadPreview = async (d: Dataset) => {
    if (d.previewStatus === 'failed') return
    setPreviewLoading(true)
    try {
      const bundle = await services.datasets.getPreview(datasetId)
      setPreview(bundle)
    } finally {
      setPreviewLoading(false)
    }
  }

  if (!dataset) return null

  const canTrain = dataset.status === 'ready' && dataset.result?.quality !== 'failed'
  const filteredImages =
    imageFilter === 'all' ? images : images.filter((i) => i.status === imageFilter)

  const headerExtra = (
    <Space wrap>
      <Button
        type="primary"
        disabled={!canTrain}
        onClick={() => {
          const from = searchParams.get('from')
          const q = from ? `&from=${encodeURIComponent(from)}` : ''
          navigate(`/training/new?projectId=${dataset.projectId}&datasetId=${dataset.id}${q}`)
        }}
      >
        开始现场重建
      </Button>
      <Button onClick={() => navigate(`/datasets/new?reprocess=${dataset.id}`)}>重新处理</Button>
    </Space>
  )

  return (
    <div>
      <PageHeader
        title={dataset.name}
        description={`${project?.name ?? dataset.projectId} · ${statusLabel[dataset.status]} · 更新 ${dayjs(dataset.updatedAt).format('YYYY-MM-DD HH:mm')}`}
        breadcrumb={
          searchParams.get('from')?.includes('/quick-survey')
            ? [
                {
                  title: '事故快勘',
                  href: resolveQuickSurveyReturn({
                    from: searchParams.get('from'),
                    projectId: dataset.projectId,
                    step: 'rebuild',
                  }),
                },
                { title: dataset.name },
              ]
            : [{ title: '案件详情', href: `/projects/${dataset.projectId}` }, { title: dataset.name }]
        }
        onBack={() => {
          const from = searchParams.get('from')
          if (from?.includes('/quick-survey')) {
            navigate(
              resolveQuickSurveyReturn({
                from,
                projectId: dataset.projectId,
                step: 'rebuild',
              }),
            )
          } else {
            navigate(`/projects/${dataset.projectId}`)
          }
        }}
        backTitle={
          searchParams.get('from')?.includes('/quick-survey') ? '返回事故快勘' : '返回案件'
        }
        extra={headerExtra}
      />
      <Tabs
        defaultActiveKey={tab === 'images' || tab === 'logs' ? tab : 'result'}
        items={[
          {
            key: 'result',
            label: '重建结果',
            children: (
              <Row gutter={16}>
                <Col xs={24} lg={17}>
                  {dataset.previewStatus === 'failed' ? (
                    <Card>
                      <p>预览加载失败，数据集可能仍可用于训练。</p>
                      <Button onClick={() => void services.datasets.retryPreview(datasetId).then(loadPreview.bind(null, dataset))}>
                        重试预览
                      </Button>
                    </Card>
                  ) : preview ? (
                    <DatasetResultViewer
                      bundle={preview}
                      loading={previewLoading}
                      onRetry={() => void services.datasets.retryPreview(datasetId).then(() => loadPreview(dataset))}
                    />
                  ) : (
                    <Card>{dataset.status === 'processing' ? '处理中，完成后可查看稀疏预览' : '暂无预览'}</Card>
                  )}
                </Col>
                <Col xs={24} lg={7}>
                  <DatasetResultStats dataset={dataset} />
                </Col>
              </Row>
            ),
          },
          {
            key: 'images',
            label: '图像',
            children: (
              <Card className="panel-card">
                <Select
                  style={{ width: 200, marginBottom: 16 }}
                  value={imageFilter}
                  onChange={setImageFilter}
                  options={[
                    { value: 'all', label: '全部' },
                    { value: 'kept', label: '保留' },
                    { value: 'excluded', label: '排除' },
                    { value: 'registered', label: '已注册' },
                    { value: 'unregistered', label: '未注册' },
                  ]}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))', gap: 8 }}>
                  {filteredImages.slice(0, 48).map((img) => (
                    <Card key={img.id} size="small" bodyStyle={{ padding: 8 }}>
                      <Image
                        src={`data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='120'><rect fill='%23111e35' width='100%' height='100%'/><text x='50%' y='50%' fill='%239aabc5' font-size='11' text-anchor='middle'>${img.thumbLabel}</text></svg>`)}`}
                        alt={img.thumbLabel}
                        preview={false}
                      />
                      <Tag style={{ marginTop: 4, fontSize: 10 }}>{img.status}</Tag>
                      {img.excludeReason ? <div style={{ fontSize: 10 }}>{img.excludeReason}</div> : null}
                    </Card>
                  ))}
                </div>
              </Card>
            ),
          },
          {
            key: 'summary',
            label: '处理摘要',
            children: (
              <Card className="panel-card">
                <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>
                  {JSON.stringify(
                    {
                      userConfig: dataset.userConfig,
                      executionConfig: dataset.executionConfig,
                      result: dataset.result,
                    },
                    null,
                    2,
                  )}
                </pre>
              </Card>
            ),
          },
          {
            key: 'logs',
            label: '处理日志',
            children: (
              <pre className="panel-card" style={{ padding: 12 }}>
                [INFO] 保守模糊/去重完成{'\n'}[INFO] 稀疏重建 SfM 成功{'\n'}注册图像 {dataset.registeredCameras} · 内参模型{' '}
                {dataset.intrinsicModelCount ?? 1}
              </pre>
            ),
          },
        ]}
      />
    </div>
  )
}