import { Spin } from 'antd'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { ReportEditorLayout } from '@/layouts/ReportEditorLayout'
import { WorkbenchLayout } from '@/layouts/WorkbenchLayout'
import { GuestOnly, RequireAuth, RequirePermission } from '@/routes/guards'

const QuickSurveyPage = lazy(() => import('@/pages/overview/QuickSurveyPage'))
const ProjectsPage = lazy(() => import('@/pages/projects/ProjectsPage'))
const ProjectDetailPage = lazy(() => import('@/pages/projects/ProjectDetailPage'))
const DatasetsPage = lazy(() => import('@/pages/datasets/DatasetsPage'))
const DatasetNewPage = lazy(() => import('@/pages/datasets/DatasetNewPage'))
const DatasetDetailPage = lazy(() => import('@/pages/datasets/DatasetDetailPage'))
const TrainingPage = lazy(() => import('@/pages/training/TrainingPage'))
const TrainingNewPage = lazy(() => import('@/pages/training/TrainingNewPage'))
const TrainingDetailPage = lazy(() => import('@/pages/training/TrainingDetailPage'))
const ModelsPage = lazy(() => import('@/pages/models/ModelsPage'))
const ModelWorkbenchPage = lazy(() => import('@/pages/models/ModelWorkbenchPage'))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage'))
const ReportNewPage = lazy(() => import('@/pages/reports/ReportNewPage'))
const ReportEditPage = lazy(() => import('@/pages/reports/ReportEditPage'))
const ReportPreviewPage = lazy(() => import('@/pages/reports/ReportPreviewPage'))
const ReportDrawingGate = lazy(() => import('@/pages/reports/ReportDrawingGate'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const ForbiddenPage = lazy(() => import('@/pages/auth/ForbiddenPage'))
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'))
const UsersPage = lazy(() => import('@/pages/admin/UsersPage'))

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Spin style={{ display: 'block', margin: '80px auto' }} />}>{children}</Suspense>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Lazy><LoginPage /></Lazy>} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/403" element={<Lazy><ForbiddenPage /></Lazy>} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/quick-survey" replace />} />
          <Route path="/overview" element={<Navigate to="/quick-survey" replace />} />
          <Route path="/quick-survey" element={<Lazy><QuickSurveyPage /></Lazy>} />
          <Route path="/projects" element={<Lazy><ProjectsPage /></Lazy>} />
          <Route path="/projects/:projectId" element={<Lazy><ProjectDetailPage /></Lazy>} />
          <Route path="/datasets" element={<Lazy><DatasetsPage /></Lazy>} />
          <Route path="/datasets/new" element={<Lazy><DatasetNewPage /></Lazy>} />
          <Route path="/datasets/:datasetId" element={<Lazy><DatasetDetailPage /></Lazy>} />
          <Route path="/training" element={<Lazy><TrainingPage /></Lazy>} />
          <Route path="/training/new" element={<Lazy><TrainingNewPage /></Lazy>} />
          <Route path="/training/:taskId" element={<Lazy><TrainingDetailPage /></Lazy>} />
          <Route path="/models" element={<Lazy><ModelsPage /></Lazy>} />
          <Route path="/reports" element={<Lazy><ReportsPage /></Lazy>} />
          <Route path="/reports/new" element={<Lazy><ReportNewPage /></Lazy>} />
          <Route path="/settings" element={<Lazy><SettingsPage /></Lazy>} />
          <Route path="/profile" element={<Lazy><ProfilePage /></Lazy>} />
          <Route element={<RequirePermission permission="admin.users" />}>
            <Route path="/admin/users" element={<Lazy><UsersPage /></Lazy>} />
          </Route>
        </Route>

        <Route element={<WorkbenchLayout />}>
          <Route path="/models/:modelId/workbench" element={<Lazy><ModelWorkbenchPage /></Lazy>} />
        </Route>
        <Route element={<ReportEditorLayout />}>
          <Route path="/reports/:reportId" element={<Lazy><ReportPreviewPage /></Lazy>} />
          <Route path="/reports/:reportId/edit" element={<Lazy><ReportEditPage /></Lazy>} />
          <Route path="/reports/:reportId/drawing" element={<Lazy><ReportDrawingGate /></Lazy>} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}