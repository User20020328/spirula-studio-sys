import { Layout } from 'antd'
import { Outlet } from 'react-router-dom'

const { Content } = Layout

/** 报告编辑 / 绘图全屏工作区：不叠独立标题栏，由页面自带工具栏 */
export function ReportEditorLayout() {
  return (
    <Layout style={{ height: '100vh', background: 'var(--bg-page)', overflow: 'hidden' }}>
      <Content style={{ height: '100%', minHeight: 0, overflow: 'hidden' }}>
        <Outlet />
      </Content>
    </Layout>
  )
}
