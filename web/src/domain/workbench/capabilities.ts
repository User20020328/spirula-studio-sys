import type { ModelAsset } from '@/services/types'

export type WorkbenchRenderMode = 'demo' | 'real'

export type VehicleRecognitionCapability = 'demo' | 'api' | 'off'

export interface WorkbenchCapabilities {
  render: WorkbenchRenderMode
  geometryEdit: boolean
  savePly: boolean
  vehicleRecognition: VehicleRecognitionCapability
  fullModelCrop: boolean
  connectedRegionSelect: boolean
  reason?: string
}

export function getWorkbenchCapabilities(_model: ModelAsset): WorkbenchCapabilities {
  return {
    render: 'demo',
    geometryEdit: true,
    savePly: false,
    vehicleRecognition: 'demo',
    fullModelCrop: false,
    connectedRegionSelect: false,
    reason: '演示点云可编辑；完整模型裁切与真实推理待服务端接入',
  }
}