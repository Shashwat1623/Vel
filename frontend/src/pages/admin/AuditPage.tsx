import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Filter } from 'lucide-react'
import { format } from 'date-fns'
import { clsx } from 'clsx'
import { auditApi, organizationsApi, agentsApi, usersApi } from '@/services/api'
import { useAuthStore } from '@/store/auth'

export default function AuditPage() {
  const { user } = useAuthStore()
  const isSuperAdmin = user?.role === 'super_admin'
  const [orgs, setOrgs] = useState([])
  const [agents, setAgents] = useState([])
  const [adminUsers, setAdminUsers] = useState([])
  const [filters, setFilters] = useState({
    action: '',
    agentId: '',
    userId: '',
    startDate: '',
    endDate: '',
    organizationId: '',
    page: 1,
  })

  useEffect(() => {
    if (isSuperAdmin) {
      fetchOrgs()
    }
    fetchAgents()
    fetchUsers()
  }, [isSuperAdmin, filters.organizationId])

  const fetchAgents = async () => {
    try {
      const params: any = { limit: 100 }
      if (filters.organizationId) params.organizationId = filters.organizationId

      const res = await agentsApi.list(params)
      setAgents(res.data.data)
    } catch (error) {
      console.error('Failed to load agents', error)
      setAgents([])
    }
  }

  const fetchOrgs = async () => {
    try {
      const res = await organizationsApi.list()
      setOrgs(res.data)
    } catch (error) {
      console.error('Failed to load organizations', error)
    }
  }

  const fetchUsers = async () => {
    try {
      const params: any = {}
      if (filters.organizationId) params.organizationId = filters.organizationId
      const res = await usersApi.list(params.organizationId)
      const userData = Array.isArray(res.data) ? res.data : (res.data?.data || [])
      setAdminUsers(userData)
    } catch (error) {
      console.error('Failed to load users', error)
      setAdminUsers([])
    }
  }

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['audit-logs', filters],
    queryFn: () => {
      const cleanFilters: any = { ...filters }
      Object.keys(cleanFilters).forEach(key => {
        if (!cleanFilters[key]) delete cleanFilters[key]
      })
      return auditApi.getLogs(cleanFilters)
    },
  })

  const logs = logsData?.data?.data || []

  const getActionColor = (action: string) => {
    if (action.includes('created')) return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
    if (action.includes('deleted')) return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300'
    if (action.includes('updated')) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300'
    if (action.includes('failed')) return 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
    return 'bg-slate-100 text-slate-800'
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Audit Logs</h1>
          <p className="text-slate-500 mt-1">View system activity</p>
        </div>
      </div>

      {/* Tab Header (Single Tab) */}
      <div className="border-b mb-6">
        <div className="flex space-x-8">
          <button
            className="pb-3 px-1 text-sm font-medium border-b-2 border-primary text-primary transition-colors flex items-center"
          >
            <FileText className="w-4 h-4 mr-2" />
            Activity Logs
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex items-center space-x-4 flex-wrap gap-y-4">
          <Filter className="w-5 h-5 text-slate-400" />

          {isSuperAdmin && (
            <select
              value={filters.organizationId}
              onChange={(e) => setFilters({ ...filters, organizationId: e.target.value, page: 1 })}
              className="input w-auto min-w-[200px]"
            >
              <option value="">All Organizations</option>
              <option value="null">System (Super Admin)</option>
              {orgs.map((org: any) => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
          )}

          <select
            value={filters.agentId}
            onChange={(e) => setFilters({ ...filters, agentId: e.target.value, page: 1 })}
            className="input w-auto min-w-[200px]"
          >
            <option value="">All Agents</option>
            {agents.map((agent: any) => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>

          <select
            value={filters.userId}
            onChange={(e) => setFilters({ ...filters, userId: e.target.value, page: 1 })}
            className="input w-auto min-w-[200px]"
          >
            <option value="">All Users</option>
            {adminUsers.map((u: any) => (
              <option key={u.id} value={u.id}>
                {u.firstName || u.lastName ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : u.email}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value, page: 1 })}
            className="input w-auto"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value, page: 1 })}
            className="input w-auto"
          />

          <select
            value={filters.action}
            onChange={(e) => setFilters({ ...filters, action: e.target.value, page: 1 })}
            className="input w-auto"
          >
            <option value="">All actions</option>
            <option value="agent_created">Agent Created</option>
            <option value="agent_updated">Agent Updated</option>
            <option value="agent_deleted">Agent Deleted</option>
            <option value="user_created">User Created</option>
            <option value="user_updated">User Updated</option>
            <option value="user_deleted">User Deleted</option>
            <option value="login_success">Login Success</option>
            <option value="login_failed">Login Failed</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="card">
        {logsLoading ? (
          <div className="animate-pulse space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800 rounded-lg" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            No audit logs found
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4 font-medium">Timestamp</th>
                <th className="text-left py-3 px-4 font-medium">Action</th>
                <th className="text-left py-3 px-4 font-medium">User</th>
                <th className="text-left py-3 px-4 font-medium">Resource</th>
                <th className="text-left py-3 px-4 font-medium">Status</th>
                <th className="text-left py-3 px-4 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log: any) => (
                <tr key={log.id} className="border-b last:border-b-0">
                  <td className="py-3 px-4 text-sm text-slate-500">
                    {format(new Date(log.createdAt), 'MMM d, yyyy HH:mm:ss')}
                  </td>
                  <td className="py-3 px-4">
                    <span className={clsx(
                      'px-2 py-0.5 text-xs font-medium rounded-full',
                      getActionColor(log.action)
                    )}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm whitespace-nowrap">
                    {log.userName ? (
                      <div>
                        <p className="font-medium text-slate-700">{log.userName}</p>
                        <p className="text-xs text-slate-500">{log.userEmail}</p>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">System</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-sm">
                    {log.resourceType && (
                      <span className="text-slate-500">
                        {log.resourceType}
                        {log.resourceId && `: ${log.resourceId.substring(0, 8)}...`}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {log.isSuccess ? (
                      <span className="text-green-600">Success</span>
                    ) : (
                      <span className="text-red-600">Failed</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-500">
                    {log.details && Object.keys(log.details).length > 0 && (
                      <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                        {JSON.stringify(log.details).substring(0, 50)}...
                      </code>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-6 border-t pt-4">
        <p className="text-sm text-slate-500">
          {(() => {
            const data = logsData?.data;
            const limit = data?.limit || 10;
            const total = data?.total || 0;
            const startIndex = (filters.page - 1) * limit + 1;
            const endIndex = Math.min(filters.page * limit, total);
            return (
              <>
                Showing <span className="font-medium">{startIndex}</span> to <span className="font-medium">{endIndex}</span> of <span className="font-medium">{total}</span> results
              </>
            );
          })()}
        </p>
        <div className="flex space-x-2">
          <button
            onClick={() => setFilters({ ...filters, page: Math.max(1, filters.page - 1) })}
            disabled={filters.page === 1}
            className="btn btn-secondary disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1 text-sm"
          >
            Previous
          </button>
          <button
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            className="btn btn-secondary disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1 text-sm"
            disabled={(() => {
              const data = logsData?.data;
              const total = data?.total || 0;
              const limit = data?.limit || 10;
              const totalPages = Math.ceil(total / limit);
              return filters.page >= totalPages || total === 0;
            })()}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
