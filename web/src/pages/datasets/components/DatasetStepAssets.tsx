import { Alert, Button, Card, Input, Progress, Select, Slider, Space, Table, Upload } from 'antd'
import type { Dispatch, SetStateAction } from 'react'
import { suggestDatasetName } from '@/domain/defaultNames'
import { CAPTURE_TYPE_OPTIONS, type CaptureType, type VideoRange } from '@/domain/datasetPresets'
import type { Project, SourceAsset } from '@/services/types'

interface Props {
  projectId: string
  setProjectId: (id: string) => void
  projects: Project[]
  datasetName: string
  setDatasetName: (n: string) => void
  assets: SourceAsset[]
  setAssets: Dispatch<SetStateAction<SourceAsset[]>>
  captureType: CaptureType
  setCaptureType: (v: CaptureType) => void
  videoRanges: VideoRange[]
  setVideoRanges: Dispatch<SetStateAction<VideoRange[]>>
  selectedAssetIds: string[]
  setSelectedAssetIds: Dispatch<SetStateAction<string[]>>
  onCreateProject: () => void
  uploadProps: object
  onBack: () => void
  onNext: () => void
}

export function DatasetStepAssets(props: Props) {
  const project = props.projects.find((p) => p.id === props.projectId)

  const syncName = (pid: string) => {
    const p = props.projects.find((x) => x.id === pid)
    if (p) props.setDatasetName(suggestDatasetName(p.name, 0))
  }

  const videos = props.assets.filter((a) => props.selectedAssetIds.includes(a.id) && a.type === 'video')

  return (
    <Card className="panel-card" title="步骤一：添加素材">
      <Alert
        type="info"
        showIcon
        message="请上传同一场景、具有不同观察位置且画面有重叠的素材。"
        style={{ marginBottom: 16 }}
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          style={{ width: 320 }}
          placeholder="选择案件"
          value={props.projectId || undefined}
          onChange={(id) => {
            props.setProjectId(id)
            syncName(id)
          }}
          options={props.projects.map((p) => ({ value: p.id, label: p.name }))}
        />
        <Button onClick={props.onCreateProject}>新建案件</Button>
      </Space>
      <Input
        style={{ maxWidth: 420, marginBottom: 16 }}
        value={props.datasetName}
        onChange={(e) => props.setDatasetName(e.target.value)}
        addonBefore="数据集名称"
        status={props.datasetName.trim() ? undefined : 'error'}
      />
      <Upload.Dragger {...props.uploadProps}>
        <p>拖拽视频/照片，或点击选择文件</p>
      </Upload.Dragger>
      <Table
        style={{ marginTop: 16 }}
        rowKey="id"
        dataSource={props.assets}
        rowSelection={{
          selectedRowKeys: props.selectedAssetIds,
          onChange: (keys) => {
            props.setSelectedAssetIds(keys as string[])
            const nextRanges: VideoRange[] = []
            for (const id of keys as string[]) {
              const a = props.assets.find((x) => x.id === id)
              if (a?.type === 'video') {
                const existing = props.videoRanges.find((v) => v.assetId === id)
                nextRanges.push(
                  existing ?? {
                    assetId: id,
                    startSec: 0,
                    endSec: a.durationSec ?? 60,
                  },
                )
              }
            }
            props.setVideoRanges(nextRanges)
          },
        }}
        pagination={false}
        columns={[
          { title: '文件', dataIndex: 'name' },
          { title: '类型', dataIndex: 'type' },
          { title: '大小', render: (_, r) => `${(r.sizeBytes / 1e6).toFixed(1)} MB` },
          {
            title: '进度',
            render: (_, r) => (
              <Progress percent={r.uploadProgress} size="small" status={r.status === 'failed' ? 'exception' : 'active'} />
            ),
          },
          { title: '状态', dataIndex: 'status' },
        ]}
      />
      {videos.length > 0 ? (
        <Card size="small" title="视频处理范围" style={{ marginTop: 16 }}>
          {videos.map((v) => {
            const range = props.videoRanges.find((r) => r.assetId === v.id) ?? {
              assetId: v.id,
              startSec: 0,
              endSec: v.durationSec ?? 60,
            }
            const duration = v.durationSec ?? 60
            return (
              <div key={v.id} style={{ marginBottom: 12 }}>
                <strong>{v.name}</strong>（全长 {duration}s）
                <Slider
                  range
                  min={0}
                  max={duration}
                  value={[range.startSec, range.endSec]}
                  onChange={([s, e]) => {
                    props.setVideoRanges((prev) => {
                      const others = prev.filter((x) => x.assetId !== v.id)
                      return [...others, { assetId: v.id, startSec: s, endSec: e }]
                    })
                  }}
                />
                <span style={{ fontSize: 12 }}>处理 {Math.max(0, range.endSec - range.startSec).toFixed(1)} 秒</span>
              </div>
            )
          })}
        </Card>
      ) : null}
      <div style={{ marginTop: 16 }}>
        <div style={{ marginBottom: 8 }}>素材类型</div>
        <Select
          style={{ width: '100%', maxWidth: 420 }}
          value={props.captureType}
          onChange={props.setCaptureType}
          options={CAPTURE_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
          {CAPTURE_TYPE_OPTIONS.find((o) => o.value === props.captureType)?.hint}
        </p>
        {props.captureType === 'panorama_fisheye' ? (
          <Alert
            type="warning"
            showIcon
            message="全景展开图与鱼眼原图使用不同相机模型，提交前请核对素材类型是否与实际采集方式一致。"
          />
        ) : null}
      </div>
      <Space style={{ marginTop: 16 }}>
        <Button onClick={props.onBack}>返回数据集列表</Button>
        <Button
          type="primary"
          disabled={
            !props.projectId ||
            !props.datasetName.trim() ||
            !props.selectedAssetIds.length ||
            !props.assets.some((a) => props.selectedAssetIds.includes(a.id) && a.status === 'done')
          }
          onClick={props.onNext}
        >
          下一步：确认处理方案
        </Button>
      </Space>
      {project ? <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>当前案件：{project.name}</p> : null}
    </Card>
  )
}