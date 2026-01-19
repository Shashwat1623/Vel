import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Edit2, Trash2, CheckCircle, XCircle, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { agentTypesApi } from '@/services/api'

interface AgentType {
    id: string
    code: string
    name: string
    description?: string
    isActive: boolean
    createdAt: string
    updatedAt: string
}

interface FormData {
    code: string
    name: string
    description: string
}

export default function AgentTypesPage() {
    const queryClient = useQueryClient()
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingType, setEditingType] = useState<AgentType | null>(null)
    const [formData, setFormData] = useState<FormData>({
        code: '',
        name: '',
        description: '',
    })

    const { data, isLoading } = useQuery({
        queryKey: ['agent-types'],
        queryFn: () => agentTypesApi.list(),
    })

    const agentTypes: AgentType[] = data?.data || []

    const createMutation = useMutation({
        mutationFn: (data: FormData) => agentTypesApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['agent-types'] })
            toast.success('Agent type created')
            closeModal()
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || 'Failed to create agent type')
        },
    })

    const updateMutation = useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<FormData & { isActive: boolean }> }) =>
            agentTypesApi.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['agent-types'] })
            toast.success('Agent type updated')
            closeModal()
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || 'Failed to update agent type')
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => agentTypesApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['agent-types'] })
            toast.success('Agent type deleted')
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.message || 'Failed to delete agent type')
        },
    })

    const openCreateModal = () => {
        setEditingType(null)
        setFormData({ code: '', name: '', description: '' })
        setIsModalOpen(true)
    }

    const openEditModal = (type: AgentType) => {
        setEditingType(type)
        setFormData({
            code: type.code,
            name: type.name,
            description: type.description || '',
        })
        setIsModalOpen(true)
    }

    const closeModal = () => {
        setIsModalOpen(false)
        setEditingType(null)
        setFormData({ code: '', name: '', description: '' })
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (editingType) {
            updateMutation.mutate({ id: editingType.id, data: formData })
        } else {
            createMutation.mutate(formData)
        }
    }

    const handleToggleActive = (type: AgentType) => {
        updateMutation.mutate({
            id: type.id,
            data: { isActive: !type.isActive },
        })
    }

    const handleDelete = (type: AgentType) => {
        if (confirm(`Are you sure you want to delete "${type.name}"?`)) {
            deleteMutation.mutate(type.id)
        }
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold">Agent Types</h1>
                    <p className="text-slate-500 mt-1">Manage available agent types for organizations</p>
                </div>
                <button onClick={openCreateModal} className="btn btn-primary">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Agent Type
                </button>
            </div>

            {isLoading ? (
                <div className="card flex justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
                </div>
            ) : agentTypes.length === 0 ? (
                <div className="card text-center py-12">
                    <h3 className="text-lg font-medium mb-2">No agent types defined</h3>
                    <p className="text-slate-500 mb-4">Create your first agent type to get started</p>
                    <button onClick={openCreateModal} className="btn btn-primary">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Agent Type
                    </button>
                </div>
            ) : (
                <div className="card overflow-hidden p-0">
                    <table className="w-full">
                        <thead className="bg-slate-50 dark:bg-slate-800">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Code</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Name</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Description</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                            {agentTypes.map((type) => (
                                <tr key={type.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <code className="text-sm font-mono bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                                            {type.code}
                                        </code>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap font-medium">{type.name}</td>
                                    <td className="px-6 py-4 text-slate-500 text-sm">{type.description || '-'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <button
                                            onClick={() => handleToggleActive(type)}
                                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium transition-colors ${type.isActive
                                                    ? 'bg-green-100 text-green-800 hover:bg-green-200 dark:bg-green-900/50 dark:text-green-300'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                                                }`}
                                        >
                                            {type.isActive ? (
                                                <>
                                                    <CheckCircle className="w-3 h-3 mr-1" /> Active
                                                </>
                                            ) : (
                                                <>
                                                    <XCircle className="w-3 h-3 mr-1" /> Inactive
                                                </>
                                            )}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right">
                                        <button
                                            onClick={() => openEditModal(type)}
                                            className="text-primary-600 hover:text-primary-700 p-1 mr-2"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(type)}
                                            className="text-red-500 hover:text-red-600 p-1"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl w-full max-w-md shadow-xl border border-slate-200 dark:border-slate-800">
                        <h2 className="text-xl font-bold mb-4">
                            {editingType ? 'Edit Agent Type' : 'Create Agent Type'}
                        </h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Code *</label>
                                <input
                                    type="text"
                                    value={formData.code}
                                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/[^A-Z_]/g, '') })}
                                    placeholder="CUSTOM_TYPE"
                                    className="input w-full"
                                    required
                                    disabled={!!editingType}
                                />
                                <p className="text-xs text-slate-500 mt-1">Uppercase letters and underscores only</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Name *</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Custom Agent Type"
                                    className="input w-full"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Description</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="What does this agent type do?"
                                    className="input w-full"
                                    rows={3}
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-4">
                                <button type="button" onClick={closeModal} className="btn btn-secondary">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createMutation.isPending || updateMutation.isPending}
                                    className="btn btn-primary"
                                >
                                    {(createMutation.isPending || updateMutation.isPending) && (
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    )}
                                    {editingType ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
