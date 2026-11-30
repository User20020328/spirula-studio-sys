import { App } from 'antd'
import { useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { CASE_COPY } from '@/domain/caseCopy'

/**
 * 原「现场资料」独立汇总页已废除。
 * 有 projectId 时进入案件详情资料区；否则引导至案件管理。
 * 下游 /datasets/new、/datasets/:id 仍保留。
 */
export default function DatasetsPage() {
  const { message } = App.useApp()
  const [searchParams] = useSearchParams()
  const projectId = searchParams.get('projectId')

  useEffect(() => {
    if (!projectId) message.info(CASE_COPY.selectCaseHint)
  }, [projectId, message])

  if (projectId) {
    return <Navigate to={`/projects/${projectId}?tab=assets`} replace />
  }
  return <Navigate to="/projects" replace />
}
