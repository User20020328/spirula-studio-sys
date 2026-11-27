import { mockAuthService } from '@/services/mock/mockAuthService'
import { mockServices } from '@/services/mock/mockServices'
import { mockUserService } from '@/services/mock/mockUserService'

export type ApiMode = 'mock' | 'http'

const mode = (import.meta.env.VITE_API_MODE as ApiMode | undefined) ?? 'mock'

export function getApiMode(): ApiMode {
  return mode
}

export function getServices() {
  if (mode === 'http') {
    throw new Error('ServiceNotConfigured: HTTP API 尚未配置，请使用 VITE_API_MODE=mock')
  }
  return {
    ...mockServices,
    auth: mockAuthService,
    users: mockUserService,
  }
}

export const services = getServices()