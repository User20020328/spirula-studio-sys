import { Badge, Dropdown, Layout, Menu, Select, Space, Tag, Tooltip, Typography } from 'antd'

import {

  Box,

  ChevronLeft,

  ChevronRight,

  Database,

  FileText,

  LayoutDashboard,

  Settings,

  Shapes,

  Bell,

  Users,

} from 'lucide-react'

import { useEffect, useMemo, useState } from 'react'

import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { roleLabel } from '@/domain/permissions'

import { useAuthUser, useNavItems } from '@/hooks/usePermission'

import { useAppStore } from '@/store/useAppStore'

import { useAuthStore } from '@/store/useAuthStore'

import { useNotificationStore } from '@/store/useNotificationStore'

import { services } from '@/services'

import type { Project } from '@/services/types'



const { Header, Sider, Content } = Layout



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

      <Sider

        collapsible

        collapsed={collapsed}

        trigger={null}

        width={224}

        style={{ background: 'var(--bg-nav)', borderRight: '1px solid var(--border-subtle)' }}

      >

        <div style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 8 }}>

          <div

            style={{

              width: 32,

              height: 32,

              borderRadius: 8,

              background: 'linear-gradient(135deg,#3185FF,#36D6E7)',

            }}

          />

          {!collapsed && (

            <Typography.Text strong style={{ color: 'var(--text-primary)' }}>

              Spirula Studio

            </Typography.Text>

          )}

        </div>

        <Menu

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

      <Layout>

        <Header

          style={{

            height: 60,

            padding: '0 20px',

            background: 'var(--bg-nav)',

            borderBottom: '1px solid var(--border-subtle)',

            display: 'flex',

            alignItems: 'center',

            justifyContent: 'space-between',

          }}

        >

          <Space>

            <Tooltip title={collapsed ? '展开导航' : '收起导航'}>

              <button

                type="button"

                aria-label="切换导航"

                onClick={() => setCollapsed((c) => !c)}

                style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}

              >

                {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}

              </button>

            </Tooltip>

            <Select

              style={{ width: 260 }}

              placeholder="当前项目"

              value={currentProjectId ?? undefined}

              onChange={setCurrentProjectId}

              options={projects.map((p) => ({ value: p.id, label: p.name }))}

            />

          </Space>

          <Space size="middle">

            <Dropdown

              menu={{

                items: items.length

                  ? items.map((n) => ({

                      key: n.id,

                      label: (

                        <div onClick={() => { markRead(n.id); navigate(n.href) }}>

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

                <button type="button" aria-label="任务通知" style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>

                  <Bell size={18} />

                </button>

              </Badge>

            </Dropdown>

            <Dropdown

              menu={{

                items: [

                  {

                    key: 'profile',

                    label: <Link to="/profile">个人资料</Link>,

                  },

                  { type: 'divider' },

                  {

                    key: 'logout',

                    label: '退出登录',

                    onClick: () => void onLogout(),

                  },

                ],

              }}

            >

              <Space style={{ cursor: 'pointer' }}>

                <Typography.Text>{user?.displayName ?? '用户'}</Typography.Text>

                {user ? <Tag color={user.role === 'admin' ? 'geekblue' : 'default'}>{roleLabel(user.role)}</Tag> : null}

              </Space>

            </Dropdown>

          </Space>

        </Header>

        <Content className="page-content">

          <Outlet />

        </Content>

      </Layout>

    </Layout>

  )

}
