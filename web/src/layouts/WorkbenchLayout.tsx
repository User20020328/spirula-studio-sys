import { Layout } from 'antd'
import { Outlet } from 'react-router-dom'

const { Content } = Layout

export function WorkbenchLayout() {
  return (
    <Layout style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      <Content style={{ padding: 0, height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Outlet />
      </Content>
    </Layout>
  )
}