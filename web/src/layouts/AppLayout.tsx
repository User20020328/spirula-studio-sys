import { Badge, Dropdown, Layout, Space, Tag, Typography } from 'antd'
import { Bell } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { canAccessPath, filterPrimaryNav, roleLabel } from '@/domain/permissions'
import { useAuthUser } from '@/hooks/usePermission'
import { useAuthStore } from '@/store/useAuthStore'
import { useNotificationStore } from '@/store/useNotificationStore'
import './AppLayout.css'

const { Header, Content } = Layout

export const SYSTEM_TITLE = '交通事故现场绘图系统'

function BrandMark({ size = 28, gradId = 'brandGrad' }: { size?: number; gradId?: string }) {
  return (
    <svg className="app-brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#3185FF" />
          <stop offset="1" stopColor="#36D6E7" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="7" fill={`url(#${gradId})`} opacity="0.2" />
      <path
        d="M4 18h10l3-8 3 14 3-6h5"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="10" r="2.2" fill="#36D6E7" />
      <path d="M8 24h16" stroke="rgba(237,243,255,0.35)" strokeWidth="1" strokeDasharray="2 2" />
    </svg>
  )
}

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthUser()
  const primaryNav = useMemo(() => filterPrimaryNav(user), [user])
  const logout = useAuthStore((s) => s.logout)
  const { items, markRead } = useNotificationStore()
  const unread = items.filter((n) => !n.read).length

  useEffect(() => {
    document.title = SYSTEM_TITLE
  }, [])

  if (!canAccessPath(location.pathname, user)) {
    return <Navigate to="/403" replace />
  }

  const selectedKey = useMemo(() => {
    if (location.pathname.startsWith('/projects')) return '/projects'
    if (location.pathname.startsWith('/training')) return '/training'
    if (location.pathname.startsWith('/reports')) return '/reports'
    if (location.pathname.startsWith('/admin/users')) return '/admin/users'
    if (location.pathname.startsWith('/settings')) return '/settings'
    if (
      location.pathname.startsWith('/quick-survey') ||
      location.pathname.startsWith('/overview')
    ) {
      return '/quick-survey'
    }
    return primaryNav[0]?.key ?? '/quick-survey'
  }, [location.pathname, primaryNav])

  const onLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const mid = Math.ceil(primaryNav.length / 2)
  const leftNav = primaryNav.slice(0, mid)
  const rightNav = primaryNav.slice(mid)

  const renderNavLink = (item: (typeof primaryNav)[number]) => (
    <Link
      key={item.key}
      to={item.key}
      className={['app-nav-tab', selectedKey === item.key ? 'is-active' : ''].filter(Boolean).join(' ')}
    >
      {item.label}
    </Link>
  )

  return (
    <Layout className="app-shell" style={{ minHeight: '100vh' }}>
      <Header className="app-topbar">
        <div className="app-topbar-left">
          <BrandMark gradId="brandGradHeader" />
          <nav className="app-primary-nav app-primary-nav-left" aria-label="业务导航左侧">
            {leftNav.map(renderNavLink)}
          </nav>
        </div>

        <div className="app-topbar-center">
          <div className="app-title-frame">
            <div className="app-title-box" />
            <h1 className="app-system-title">{SYSTEM_TITLE}</h1>
            <span className="app-title-accent" />
          </div>
        </div>

        <div className="app-topbar-right">
          <nav className="app-primary-nav app-primary-nav-right" aria-label="业务导航右侧">
            {rightNav.map(renderNavLink)}
          </nav>

          <div className="app-topbar-tools">
            <Dropdown
              menu={{
                items: items.length
                  ? items.map((n) => ({
                      key: n.id,
                      label: (
                        <div
                          onClick={() => {
                            markRead(n.id)
                            navigate(n.href)
                          }}
                        >
                          <div>{n.title}</div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {n.message}
                          </Typography.Text>
                        </div>
                      ),
                    }))
                  : [{ key: 'empty', label: '暂无通知', disabled: true }],
              }}
            >
              <Badge count={unread} size="small">
                <button type="button" className="app-icon-btn" aria-label="任务通知">
                  <Bell size={18} />
                </button>
              </Badge>
            </Dropdown>

            <Dropdown
              menu={{
                items: [
                  { key: 'profile', label: <Link to="/profile">个人资料</Link> },
                  { type: 'divider' },
                  { key: 'logout', label: '退出登录', onClick: () => void onLogout() },
                ],
              }}
            >
              <Space className="app-user-entry" style={{ cursor: 'pointer' }}>
                <Typography.Text>{user?.displayName ?? '用户'}</Typography.Text>
                {user ? (
                  <Tag color={user.role === 'admin' ? 'geekblue' : 'default'}>{roleLabel(user.role)}</Tag>
                ) : null}
              </Space>
            </Dropdown>
          </div>
        </div>
      </Header>

      <Content className="page-content app-content-full">
        <Outlet />
      </Content>
    </Layout>
  )
}
