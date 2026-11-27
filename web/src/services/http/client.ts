export class ServiceNotConfigured extends Error {
  constructor(message = 'HTTP API 尚未配置') {
    super(message)
    this.name = 'ServiceNotConfigured'
  }
}

export async function httpFetch(_path: string, _init?: RequestInit): Promise<never> {
  throw new ServiceNotConfigured()
}