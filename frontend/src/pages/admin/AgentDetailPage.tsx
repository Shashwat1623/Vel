import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  Loader2,
  Save,
  Bot,
  Settings,
  Key,
  Sliders,
  CheckCircle,
  XCircle
} from 'lucide-react'
import toast from 'react-hot-toast'
import { agentsApi, agentTypesApi, organizationsApi } from '@/services/api'
import { ApiKeysManagement } from '@/components/agent/ApiKeysManagement'
import { useAuthStore } from '@/store/auth'


interface AgentForm {
  name: string
  description: string
  tags: string
  agentTypeId: string // New field
  type: string // Kept for backward compat or derived from agentTypeId
  published: boolean
  config: string
  llmProvider: 'openai' | 'anthropic'
  llmModel: string
  llmTemperature: number
}

const LLM_MODELS = {
  openai: [
    'gpt-4o',
    'gpt-4o-mini',
    'gpt-4-turbo',
    'gpt-4-turbo-preview',
    'gpt-4',
    'gpt-3.5-turbo'
  ],
  anthropic: [
    'claude-3-5-sonnet-20241022',
    'claude-3-5-haiku-20241022',
    'claude-3-opus-20240229',
    'claude-3-sonnet-20240229'
  ]
}



export default function AgentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isNew = id === 'new'
  const [activeTab, setActiveTab] = useState<'general' | 'configuration' | 'llm' | 'api_keys'>('general')

  const { user } = useAuthStore() // Get current user (and their org info)

  const { data: agentTypesData } = useQuery({
    queryKey: ['agent-types-active'],
    queryFn: () => agentTypesApi.listActive(),
  })

  // Filter types based on org
  // If user is super_admin, show all.
  // If user.organization.allowedAgentTypes is present and non-empty, filter.
  // Else show all (or defaults).
  const allActiveTypes = agentTypesData?.data || []

  // Fetch current organization to get permitted agent types
  const { data: currentOrg } = useQuery({
    queryKey: ['organization', user?.organizationId],
    queryFn: () => organizationsApi.get(user?.organizationId!),
    enabled: !!user?.organizationId, // Enable for all users with an org ID
  })

  const allowedTypes = currentOrg?.data?.allowedAgentTypes || []

  // Debugging logs
  console.log('User Role:', user?.role)
  console.log('Org ID:', user?.organizationId)
  console.log('Allowed Types:', allowedTypes)
  console.log('All Active Types:', allActiveTypes)

  const filteredAgentTypes = allActiveTypes.filter((t: any) => {
    // If no specific types are allowed (empty list), allow all.
    // This also handles the case where user has no organization (e.g. global super admin).
    if (!allowedTypes || allowedTypes.length === 0) return true

    // Otherwise, check if the type is in the allowed list
    return allowedTypes.includes(t.id)
  })

  // Fetch agent data if editing
  const { data: agent, isLoading } = useQuery({
    queryKey: ['agent', id],
    queryFn: () => agentsApi.get(id!),
    enabled: !isNew && !!id,
  })

  const agentData = agent?.data

  const { register, handleSubmit, formState: { errors }, reset, watch, setValue } = useForm<AgentForm>({
    defaultValues: {
      name: '',
      description: '',
      tags: '',
      agentTypeId: '',
      type: 'INTAKE',
      published: false,
      config: '{}',
      llmProvider: 'openai',
      llmModel: 'gpt-4-turbo-preview',
      llmTemperature: 0,
    },
  })

  // Update form values when agent data is loaded
  useEffect(() => {
    if (agentData) {
      reset({
        name: agentData.name || '',
        description: agentData.description || '',
        tags: agentData.tags?.join(', ') || '',
        agentTypeId: agentData.agentTypeId || '',
        type: agentData.type || 'INTAKE', // Still keeping for legacy display if needed
        published: agentData.published || false,
        config: JSON.stringify(agentData.config || {}, null, 2),
        llmProvider: agentData.llmProvider || 'openai',
        llmModel: agentData.llmModel || 'gpt-4-turbo-preview',
        llmTemperature: agentData.llmTemperature || 0,
      })
    }
  }, [agentData, reset])

  const saveMutation = useMutation({
    mutationFn: (data: any) => isNew
      ? agentsApi.create(data)
      : agentsApi.update(id!, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['agents'] })
      queryClient.invalidateQueries({ queryKey: ['agent', id] })
      toast.success(isNew ? 'Agent created' : 'Agent updated')
      if (isNew) {
        navigate(`/admin/agents/${response.data.id}`)
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to save agent')
    },
  })

  const onSubmit = (data: AgentForm) => {
    try {
      // Parse JSON config
      const configObj = JSON.parse(data.config)

      const payload = {
        ...data,
        tags: data.tags ? data.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        config: configObj,
      }

      saveMutation.mutate(payload)
    } catch (e) {
      toast.error('Invalid JSON configuration')
    }
  }

  const llmProvider = watch('llmProvider')

  if (!isNew && isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6">
        <div>
          <button
            onClick={() => navigate('/admin/agents')}
            className="text-blue-600 hover:text-blue-700 mb-2"
          >
            ← Back to Agents
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{isNew ? 'Create Agent' : 'Edit Agent'}</h1>
            {!isNew && (
              agentData?.published ? (
                <span className="flex items-center gap-1 text-sm font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
                  <CheckCircle className="w-3 h-3" /> Published
                </span>
              ) : (
                <span className="flex items-center gap-1 text-sm font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
                  <XCircle className="w-3 h-3" /> Draft
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b mb-6 overflow-x-auto">
        <div className="flex gap-6 min-w-max">
          {[
            { id: 'general', label: 'General', icon: Bot },
            { id: 'configuration', label: 'Configuration', icon: Settings },
            { id: 'llm', label: 'LLM Settings', icon: Sliders },
            { id: 'api_keys', label: 'API Keys', icon: Key },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === tab.id
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        {(
          <div className="card">
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-1">Agent Type *</label>
                  {filteredAgentTypes.length === 0 ? (
                    <div className="text-sm text-slate-500 mb-2">
                      No active agent types found. <a href="/admin/agent-types" className="text-primary-600 underline">Create one first.</a>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {filteredAgentTypes.map((t: any) => (
                        <label key={t.id} className={`
                                relative flex flex-col p-4 cursor-pointer rounded-lg border-2 transition-all
                                ${watch('agentTypeId') === t.id ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20' : 'border-slate-200 hover:border-slate-300'}
                            `}>
                          <input
                            type="radio"
                            value={t.id}
                            {...register('agentTypeId', {
                              required: 'Agent Type is required',
                              onChange: () => {
                                // Optionally sync specific type logic if needed, 
                                // for now just setting the ID is enough. 
                                // Also set legacy 'type' code for compatibility?
                                setValue('type', t.code)
                              }
                            })}
                            className="sr-only"
                          />
                          <span className="font-semibold text-slate-900 dark:text-white mb-1">{t.name}</span>
                          <span className="text-xs text-slate-500">{t.description || t.code}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {errors.agentTypeId && <p className="text-sm text-red-500 mt-1">{errors.agentTypeId.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Name *</label>
                  <input
                    {...register('name', { required: 'Name is required' })}
                    className="input"
                    placeholder="My Agent"
                  />
                  {errors.name && (
                    <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    {...register('description')}
                    className="input min-h-[100px]"
                    placeholder="Describe what this agent does..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Tags</label>
                  <input
                    {...register('tags')}
                    className="input"
                    placeholder="support, hr, internal (comma separated)"
                  />
                </div>

                <div className="flex items-center gap-4 pt-4 border-t">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register('published')}
                      className="rounded border-slate-300 w-4 h-4 text-primary-600"
                    />
                    <div>
                      <span className="block text-sm font-medium">Published</span>
                      <span className="block text-xs text-slate-500">Visible to users in the platform</span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'configuration' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-1">Agent Configuration (JSON)</label>
                  <p className="text-xs text-slate-500 mb-2">Define agent-specific parameters and settings.</p>
                  <textarea
                    {...register('config')}
                    className="input font-mono text-sm min-h-[400px]"
                    placeholder="{}"
                  />
                </div>
              </div>
            )}

            {activeTab === 'llm' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">LLM Provider</label>
                    <select {...register('llmProvider')} className="input">
                      <option value="openai">OpenAI</option>
                      <option value="anthropic">Anthropic</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Model</label>
                    <select {...register('llmModel')} className="input">
                      {(LLM_MODELS[llmProvider] || []).map((model: string) => (
                        <option key={model} value={model}>{model}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Temperature (0-1)
                    </label>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        {...register('llmTemperature', { valueAsNumber: true })}
                        className="flex-1"
                      />
                      <span className="w-12 text-center font-mono">
                        {watch('llmTemperature')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      0 = More deterministic, 1 = More creative
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'api_keys' && !isNew && (
              <div className="space-y-8 p-6">
                <ApiKeysManagement agentId={id!} />
              </div>
            )}

            {activeTab === 'api_keys' && isNew && (
              <div className="p-8 text-center bg-slate-50 rounded-lg">
                <p className="text-slate-500">Please save the agent first to manage API keys.</p>
              </div>
            )}
          </div>
        )}

        {(
          <div className="flex justify-end space-x-4 mt-6">
            <button
              type="button"
              onClick={() => navigate('/admin/agents')}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="btn btn-primary"
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {isNew ? 'Create Agent' : 'Save Changes'}
            </button>
          </div>
        )}
      </form>


    </div>
  )
}
