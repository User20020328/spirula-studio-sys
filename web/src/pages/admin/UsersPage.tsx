import { App, Button, Form, Input, Modal, Select, Space, Switch, Table, Tag } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/common/PageHeader'
import { roleLabel } from '@/domain/permissions'
import { useAuthUser } from '@/hooks/usePermission'
import { services } from '@/services'
import { AuthError } from '@/services/errors'
import type { Project } from '@/services/types'
import type { UserCreateInput, UserRecord, UserRole } from '@/services/types/auth'

export default function UsersPage() {
  const { message } = App.useApp()
  const actor = useAuthUser()
  const [rows, setRows] = useState<UserRecord[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRole | undefined>()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<UserRecord | null>(null)
  const [form] = Form.useForm()

  const load = useCallback(() => {
    void services.users.list().then(setRows)
  }, [])

  useEffect(() => {
    load()
    void services.projects.list().then(setProjects)
  }, [load])

  const filtered = useMemo(() => {
    return rows.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)
    })
  }, [rows, search, roleFilter])

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({ role: 'user', enabled: true, projectIds: [] })
    setModalOpen(true)
  }

  const openEdit = (row: UserRecord) => {
    setEditing(row)
    form.setFieldsValue({
      displayName: row.displayName,
      role: row.role,
      enabled: row.enabled,
      projectIds: row.projectIds,
    })
    setModalOpen(true)
  }

  const onSubmit = async () => {
    const values = await form.validateFields()
    try {
      if (editing) {
        await services.users.update(editing.id, {
          displayName: values.displayName,
          role: values.role,
          enabled: values.enabled,
          projectIds: values.projectIds,
        })
        message.success('用户已更新（本地 Mock，非真实账户系统）')
      } else {
        const input: UserCreateInput = {
          username: values.username,
          displayName: values.displayName,
          role: values.role,
          password: values.password,
          projectIds: values.projectIds,
          enabled: values.enabled,
        }
        await services.users.create(input)
        message.success('用户已创建（本地 Mock）')
      }
      setModalOpen(false)
      load()
    } catch (err) {
      message.error(err instanceof AuthError || err instanceof Error ? err.message : '操作失败')
    }
  }

  const toggleEnabled = (row: UserRecord, enabled: boolean) => {
    Modal.confirm({
      title: enabled ? '启用用户？' : '停用用户？',
      content: enabled ? `将恢复「${row.displayName}」的登录权限。` : `停用后该用户将无法登录。`,
      okType: enabled ? 'primary' : 'danger',
      onOk: async () => {
        try {
          await services.users.setEnabled(row.id, enabled)
          message.success('已更新')
          load()
        } catch (err) {
          message.error(err instanceof Error ? err.message : '操作失败')
        }
      },
    })
  }

  const enabledAdmins = rows.filter((u) => u.role === 'admin' && u.enabled).length
  const isSelf = (id: string) => id === actor?.id

  return (
    <div>
      <PageHeader
        title="用户管理"
        description="管理登录账号、角色与项目授权。当前为本地演示数据，变更不会写入真实账户系统。"
        extra={<Button type="primary" onClick={openCreate}>新建用户</Button>}
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search placeholder="搜索用户名或显示名" allowClear onSearch={setSearch} style={{ width: 280 }} />
        <Select
          allowClear
          placeholder="角色"
          style={{ width: 140 }}
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: 'admin', label: '管理员' },
            { value: 'user', label: '普通用户' },
          ]}
        />
      </Space>
      <Table
        rowKey="id"
        dataSource={filtered}
        columns={[
          { title: '显示名称', dataIndex: 'displayName' },
          { title: '登录名', dataIndex: 'username' },
          {
            title: '角色',
            render: (_, r) => <Tag color={r.role === 'admin' ? 'blue' : 'default'}>{roleLabel(r.role)}</Tag>,
          },
          {
            title: '项目授权',
            render: (_, r) =>
              r.role === 'admin' ? '全部' : r.projectIds.map((id) => projects.find((p) => p.id === id)?.name ?? id).join('、') || '—',
          },
          {
            title: '状态',
            render: (_, r) => (
              <Switch
                checked={r.enabled}
                disabled={isSelf(r.id) || (r.role === 'admin' && r.enabled && enabledAdmins <= 1)}
                onChange={(v) => toggleEnabled(r, v)}
                checkedChildren="启用"
                unCheckedChildren="停用"
              />
            ),
          },
          {
            title: '操作',
            render: (_, r) => (
              <Button type="link" onClick={() => openEdit(r)}>
                编辑
              </Button>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? '编辑用户' : '新建用户'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void onSubmit()}
        destroyOnClose
        width={520}
      >
        <Form form={form} layout="vertical">
          {!editing ? (
            <>
              <Form.Item name="username" label="登录名" rules={[{ required: true, message: '请输入登录名' }]}>
                <Input />
              </Form.Item>
              <Form.Item name="password" label="初始密码" rules={[{ required: true, min: 8, message: '至少 8 位' }]}>
                <Input.Password placeholder="不会在列表中显示" />
              </Form.Item>
            </>
          ) : null}
          <Form.Item name="displayName" label="显示名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select
              disabled={!!editing && isSelf(editing.id)}
              options={[
                { value: 'admin', label: '管理员', disabled: !!editing && editing.role === 'admin' && editing.enabled && enabledAdmins <= 1 },
                { value: 'user', label: '普通用户' },
              ]}
            />
          </Form.Item>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch disabled={!!editing && isSelf(editing.id)} />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(p, c) => p.role !== c.role}>
            {() =>
              form.getFieldValue('role') === 'user' ? (
                <Form.Item name="projectIds" label="可访问项目">
                  <Select mode="multiple" options={projects.map((p) => ({ value: p.id, label: p.name }))} />
                </Form.Item>
              ) : null
            }
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}