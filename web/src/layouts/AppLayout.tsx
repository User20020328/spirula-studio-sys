import { Badge, Dropdown, Layout, Menu, Select, Space, Tag, Tooltip, Typography } from 'antd'
import {
  Bell,
  Box,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  LayoutDashboard,
  Settings,
  Shapes,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { roleLabel } from '@/domain/permissions'
import { useAuthUser, useNavItems } from '@/hooks/usePermission'
import { services } from '@/services'
import type { Project } from '@/services/types'
import { useAppStore } from '@/store/useAppStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useNotificationStore } from '@/store/useNotificationStore'
import './AppLayout.css'

const { Header, Sider, Content } = Layout

export const SYSTEM_TITLE = '交通事故现场绘图系统'

const NAV_ICONS: Record<string, React.ReactNode> = {
  '/overview': <LayoutDashboard size={18} />,
  '/projects': <Box size={18} />,
  '/datasets': <Database size={18} />,
  '/training': <Shapes size={18} />,
  '/models': <Shapes size={18} />,
  '/reports': <FileText size={18} />,
  '/admin/users': <Users size={18} />,
  '/settings': <Settings size={18} />,
}

function BrandMark({ size = 28, gradId = 'brandGrad' }: { size?: number; gradId?: string }) {
  return (
    <svg
      className="app-brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
    >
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

function useLocalClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = window.setInterval(tick, 30_000)
    const onVis = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now),
    [now],
  )
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthUser()
  const navItems = useNavItems()
  const logout = useAuthStore((s) => s.logout)
  const { currentProjectId, setCurrentProjectId } = useAppStore()
  const { items, markRead } = useNotificationStore()
  const [projects, setProjects] = useState<Project[]>([])
  const unread = items.filter((n) => !n.read).length
  const clock = useLocalClock()

  useEffect(() => {
    document.title = SYSTEM_TITLE
  }, [])

  useEffect(() => {
    void services.projects.list().then((rows) => {
      setProjects([...rows])
      const cur = useAppStore.getState().currentProjectId
      if (cur && !rows.some((p) => p.id === cur)) {
        setCurrentProjectId(rows[0]?.id ?? null)
      }
    })
  }, [location.pathname, setCurrentProjectId])

  const selectedKey = useMemo(() => {
    const hit = navItems.find((n) => location.pathname.startsWith(n.key))
    return hit?.key ?? '/overview'
  }, [location.pathname, navItems])

  const onLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <Layout className="app-shell" style={{ minHeight: '100vh' }}>
      <Header className="app-topbar">
        <div className="app-topbar-left">
          <Tooltip title={collapsed ? '展开导航' : '收起导航'}>
            <button
              type="button"
              className="app-icon-btn"
              aria-label="切换导航"
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          </Tooltip>
          <BrandMark gradId="brandGradHeader" />
          <Select
            className="app-project-select"
            placeholder="当前案件"
            value={currentProjectId ?? undefined}
            onChange={setCurrentProjectId}
            options={projects.map((p) => ({ value: p.id, label: p.name }))}
            popupMatchSelectWidth={false}
          />
          <span className="app-clock">{clock}</span>
        </div>

        <div className="app-topbar-center" aria-hidden={false}>
          <div className="app-title-frame">
            <div className="app-title-box" />
            <h1 className="app-system-title">{SYSTEM_TITLE}</h1>
            <span className="app-title-accent" />
          </div>
        </div>

        <div className="app-topbar-right">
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
                {
                  key: 'logout',
                  label: '退出登录',
                  onClick: () => void onLogout(),
                },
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
      </Header>

      <Layout className="app-shell-body">
        <Sider
          className="app-sider"
          collapsible
          collapsed={collapsed}
          trigger={null}
          width={224}
          collapsedWidth={64}
        >
          <div className="app-sider-brand">
            <BrandMark size={collapsed ? 24 : 28} gradId="brandGradSider" />
            {!collapsed ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                警情工作台
              </Typography.Text>
            ) : null}
          </div>
          <Menu
            className="app-nav-menu"
            theme="dark"
            mode="inline"
            selectedKeys={[selectedKey]}
            items={navItems.map((item) => ({
              key: item.key,
              icon: NAV_ICONS[item.key],
              label: <Link to={item.key}>{item.label}</Link>,
            }))}
          />
        </Sider>
        <Content className="page-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
