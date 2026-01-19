import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth'
import Layout from '@/components/layout/Layout'
import LoginPage from '@/pages/LoginPage'

import AgentsPage from '@/pages/admin/AgentsPage'
import AgentDetailPage from '@/pages/admin/AgentDetailPage'

// Imports removed
import VerifyPage from '@/pages/VerifyPage'
import OrganizationsPage from '@/pages/admin/OrganizationsPage'
import OrganizationUsersPage from '@/pages/admin/OrganizationUsersPage'
import UsersPage from '@/pages/admin/UsersPage'
import AuditPage from '@/pages/admin/AuditPage'
import DashboardPage from '@/pages/admin/DashboardPage'

import KnowledgePage from '@/pages/admin/KnowledgePage'
import AgentTypesPage from '@/pages/admin/AgentTypesPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function RootRedirect() {
  return <Navigate to="/admin/dashboard" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/verify" element={<VerifyPage />} />

      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<RootRedirect />} />

        {/* Admin Routes */}
        <Route path="admin" element={<AdminRoute><AgentsPage /></AdminRoute>} />
        <Route path="admin/dashboard" element={<AdminRoute><DashboardPage /></AdminRoute>} />
        <Route path="admin/agents" element={<AdminRoute><AgentsPage /></AdminRoute>} />
        <Route path="admin/agents/:id" element={<AdminRoute><AgentDetailPage /></AdminRoute>} />

        <Route path="admin/audit" element={<ProtectedRoute><AuditPage /></ProtectedRoute>} />
        <Route path="admin/organizations" element={<AdminRoute><OrganizationsPage /></AdminRoute>} />
        <Route path="admin/organizations/:id/users" element={<AdminRoute><OrganizationUsersPage /></AdminRoute>} />
        <Route path="admin/users" element={<AdminRoute><UsersPage /></AdminRoute>} />
        <Route path="admin/knowledge" element={<AdminRoute><KnowledgePage /></AdminRoute>} />
        <Route path="admin/agent-types" element={<AdminRoute><AgentTypesPage /></AdminRoute>} />
      </Route >
    </Routes >
  )
}
