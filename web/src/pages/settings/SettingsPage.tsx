import { App, Button, Card, Input, Typography } from 'antd'
import { Link } from 'react-router-dom'
import { PermissionGate } from '@/components/auth/PermissionGate'
import { PageHeader } from '@/components/common/PageHeader'
import { resetMockDb } from '@/services/mock/mockDb'
import { clearAllBlobs } from '@/services/persistence/blobStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useAppStore } from '@/store/useAppStore'

function connectionStatusLabel(status: string) {
  if (status === 'demo') return '本地缓存'
  if (status === 'connected') return '已连接'
  if (status === 'disconnected') return '未连接'
  return status
}

export default function SettingsPage() {
  const { message } = App.useApp()
  const { connectionStatus } = useAppStore()
  const logout = useAuthStore((s) => s.logout)

  const clearLocal = async () => {
    resetMockDb()
    await clearAllBlobs()
    await logout()
    message.success('本地数据已重置，请重新登录')
    window.location.href = '/login'
  }

  return (
    <div>
      <PageHeader title="系统设置" description="个人偏好与（管理员）服务端配置。" />
      <Card className="panel-card" title="账号" style={{ marginBottom: 16, maxWidth: 520 }}>
        <Typography.Paragraph type="secondary">
          查看显示名称、角色与项目授权请前往 <Link to="/profile">个人资料</Link>。
        </Typography.Paragraph>
      </Card>
      <PermissionGate permission="admin.settings">
        <Card className="panel-card" title="服务连接" style={{ marginBottom: 16 }}>
          <p>状态：{connectionStatusLabel(connectionStatus)}</p>
          <Input addonBefore="API 基址" placeholder="待配置" disabled value="" style={{ maxWidth: 480 }} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
            接入服务端 API 后，将在此配置连接地址。
          </Typography.Paragraph>
        </Card>
        <Card className="panel-card" title="本地数据">
          <Typography.Paragraph type="secondary">
            清除浏览器中保存的项目、数据集、训练记录等本地缓存（不可恢复），并重置演示用户与会话。
          </Typography.Paragraph>
          <Button danger onClick={() => void clearLocal()}>
            清除本地数据
          </Button>
        </Card>
      </PermissionGate>
    </div>
  )
}