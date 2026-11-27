import { ServiceNotConfigured } from '@/services/http/client'
import type { AuthService, LoginInput, AuthUser } from '@/services/types/auth'

/** 真实认证：HttpOnly Cookie + credentials: 'include'（待后端实现） */
export const httpAuthService: AuthService = {
  async login(_input: LoginInput): Promise<AuthUser> {
    throw new ServiceNotConfigured('HTTP 认证 API 尚未配置')
  },
  async logout(): Promise<void> {
    throw new ServiceNotConfigured('HTTP 认证 API 尚未配置')
  },
  async restoreSession(): Promise<AuthUser | null> {
    throw new ServiceNotConfigured('HTTP 认证 API 尚未配置')
  },
  async getCurrentUser(): Promise<AuthUser | null> {
    throw new ServiceNotConfigured('HTTP 认证 API 尚未配置')
  },
}