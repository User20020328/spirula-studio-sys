import { Card, Descriptions, Tag } from 'antd'
import { PageHeader } from '@/components/common/PageHeader'
import { roleLabel } from '@/domain/permissions'
import { useAuthUser } from '@/hooks/usePermission'
export default function ProfilePage() {
  const user = useAuthUser()

  if (!user) return null

  return (
    <div>
      <PageHeader title="个人资料" description="查看您的账号信息（角色与案件授权由管理员维护）。" />
      <Card className="panel-card" style={{ maxWidth: 520 }}>
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="显示名称">{user.displayName}</Descriptions.Item>
          <Descriptions.Item label="登录名">{user.username}</Descriptions.Item>
          <Descriptions.Item label="角色">
            <Tag color={user.role === 'admin' ? 'blue' : 'default'}>{roleLabel(user.role)}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="状态">{user.enabled ? '正常' : '已停用'}</Descriptions.Item>
          {user.role === 'user' ? (
            <Descriptions.Item label="可访问案件">
              {user.projectIds.length
                ? user.projectIds.join('、')
                : '尚未分配案件，请联系管理员'}
            </Descriptions.Item>
          ) : (
            <Descriptions.Item label="案件范围">全部案件（管理员）</Descriptions.Item>
          )}
        </Descriptions>
        <p style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
          会话由服务端或本地 Mock 维护；密码不在浏览器中保存。
        </p>
      </Card>
    </div>
  )
}
