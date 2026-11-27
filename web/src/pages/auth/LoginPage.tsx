import { Alert, Button, Checkbox, Form, Input, Tag, Typography } from 'antd'
import { ExperimentOutlined, EyeInvisibleOutlined, EyeOutlined } from '@ant-design/icons'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authErrorMessage, useAuthStore } from '@/store/useAuthStore'
import { getApiMode } from '@/services'

export default function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isMock = getApiMode() === 'mock'

  const onFinish = async (values: { username: string; password: string; remember?: boolean }) => {
    if (loading) return
    setError(null)
    setLoading(true)
    try {
      const target = await login({
        username: values.username,
        password: values.password,
        rememberMe: values.remember,
      })
      navigate(target, { replace: true })
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card panel-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'linear-gradient(135deg,#3185FF,#36D6E7)',
            }}
          />
          <div>
            <Typography.Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
              Spirula Studio
            </Typography.Title>
            <Typography.Text type="secondary">现场三维与报告工作台</Typography.Text>
          </div>
        </div>

        {isMock ? (
          <Alert
            type="warning"
            showIcon
            icon={<ExperimentOutlined />}
            style={{ marginBottom: 16 }}
            message={
              <span>
                <Tag color="geekblue">本地演示认证</Tag>
                账号仅在浏览器 Mock 中生效，不具备真实安全性。
              </span>
            }
            description={
              <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                <li>
                  管理员：<Typography.Text code>admin</Typography.Text> / <Typography.Text code>Admin@2026</Typography.Text>
                </li>
                <li>
                  普通用户：<Typography.Text code>analyst</Typography.Text> / <Typography.Text code>Analyst@2026</Typography.Text>（仅项目 A、B）
                </li>
              </ul>
            }
          />
        ) : null}

        {error ? <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} /> : null}

        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="username" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
            <Input autoComplete="username" size="large" placeholder="用户名" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password
              size="large"
              autoComplete="current-password"
              placeholder="密码"
              iconRender={(visible) => (visible ? <EyeOutlined /> : <EyeInvisibleOutlined />)}
            />
          </Form.Item>
          <Form.Item name="remember" valuePropName="checked" initialValue={false}>
            <Checkbox>记住登录状态</Checkbox>
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={loading} disabled={loading}>
            登录
          </Button>
        </Form>

        <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0, fontSize: 12 }}>
          登录即表示您同意在授权范围内使用本平台处理项目数据。遇到问题请联系系统管理员。
        </Typography.Paragraph>
      </div>
      <Typography.Text type="secondary" style={{ marginTop: 16, fontSize: 12 }}>
        <Link to="/login">Spirula Studio Web</Link>
      </Typography.Text>
    </div>
  )
}