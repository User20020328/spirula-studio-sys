import { Button, Result } from 'antd'
import { useNavigate } from 'react-router-dom'

export default function ForbiddenPage() {
  const navigate = useNavigate()
  return (
    <div style={{ padding: 48 }}>
      <Result
        status="403"
        title="无访问权限"
        subTitle="您当前的角色无法打开此页面。如有需要，请联系管理员分配项目或权限。"
        extra={[
          <Button type="primary" key="home" onClick={() => navigate('/quick-survey')}>
            返回工作概览
          </Button>,
          <Button key="back" onClick={() => navigate(-1)}>
            返回上一页
          </Button>,
        ]}
      />
    </div>
  )
}