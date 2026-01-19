import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Building2, Pencil, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { organizationsApi, agentTypesApi } from '@/services/api'

export default function OrganizationsPage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const [orgs, setOrgs] = useState([])
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingOrg, setEditingOrg] = useState<any>(null)
    const { register, handleSubmit, reset, setValue } = useForm()

    const [activeAgentTypes, setActiveAgentTypes] = useState<any[]>([])
    const [selectedAgentTypes, setSelectedAgentTypes] = useState<string[]>([])

    useEffect(() => {
        fetchOrgs()
        fetchAgentTypes()
    }, [])

    useEffect(() => {
        if (editingOrg) {
            setValue('name', editingOrg.name)
            setValue('slug', editingOrg.slug)
            setSelectedAgentTypes(editingOrg.allowedAgentTypes || [])
        } else {
            reset()
            setSelectedAgentTypes([])
        }
    }, [editingOrg, setValue, reset])

    const fetchAgentTypes = async () => {
        try {
            const res = await agentTypesApi.listActive()
            setActiveAgentTypes(res.data)
        } catch (e) {
            console.error(e)
        }
    }

    const fetchOrgs = async () => {
        try {
            const res = await organizationsApi.list()
            setOrgs(res.data)
        } catch (error) {
            toast.error('Failed to load organizations')
        }
    }

    const onSubmit = async (data: any) => {
        try {
            const payload = { ...data, allowedAgentTypes: selectedAgentTypes }
            if (editingOrg) {
                await organizationsApi.update(editingOrg.id, payload)
                // Also call the specific endpoint if separate (SA-002), but typically update handles it if the DTO allows.
                // Assuming organizationsApi.update handles generic update DTO which includes allowedAgentTypes now (we verified DTO).
                // But wait, the UpdateDto extends CreateDto which HAS it.
                // However, the specific endpoint setAllowedAgentTypes exists. 
                // Let's call the specific endpoint too just to be safe if the main update ignores it, OR just use the specific one.
                // To be robust:
                await organizationsApi.setAgentTypes(editingOrg.id, selectedAgentTypes)
                toast.success('Organization updated')
                queryClient.invalidateQueries({ queryKey: ['organizations'] })
                queryClient.invalidateQueries({ queryKey: ['organization', editingOrg.id] })
                queryClient.invalidateQueries({ queryKey: ['current-organization'] })
            } else {
                await organizationsApi.create(payload)
                // For create, if the create endpoint doesn't support it (service logs say it takes CreateDto), it should work.
                // But if logic is separated, might need second call. 
                // Service.create takes DTO. DTO has fields. Service does table insert with DTO.
                // Organization Schema has allowedAgentTypes. Insert values(dto) should work.
                toast.success('Organization created')
            }
            setIsModalOpen(false)
            setEditingOrg(null)
            reset()
            fetchOrgs()
        } catch (error: any) {
            const message = error.response?.data?.message || (editingOrg ? 'Failed to update organization' : 'Failed to create organization')
            toast.error(message)
        }
    }

    const handleEdit = (org: any) => {
        setEditingOrg(org)
        setIsModalOpen(true)
    }

    const handleManageUsers = (org: any) => {
        navigate(`/admin/organizations/${org.id}/users`)
    }

    const handleCloseModal = () => {
        setIsModalOpen(false)
        setEditingOrg(null)
        reset()
    }

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Organizations</h1>
                    <p className="text-slate-500">Manage tenant organizations</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="btn btn-primary flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    New Organization
                </button>
            </div>

            <div className="card overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-medium">
                        <tr>
                            <th className="px-4 py-3">Name</th>
                            <th className="px-4 py-3">Slug</th>
                            <th className="px-4 py-3">Created At</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {orgs.map((org: any) => (
                            <tr key={org.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td className="px-4 py-3 font-medium text-slate-900 dark:text-white flex items-center gap-2">
                                    <Building2 className="w-4 h-4 text-slate-400" />
                                    {org.name}
                                </td>
                                <td className="px-4 py-3 text-slate-500">{org.slug}</td>
                                <td className="px-4 py-3 text-slate-500">{new Date(org.createdAt).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-right">
                                    <button
                                        onClick={() => handleManageUsers(org)}
                                        className="text-slate-400 hover:text-primary-600 mr-2"
                                        title="Manage users"
                                    >
                                        <Users className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => handleEdit(org)}
                                        className="text-slate-400 hover:text-primary-600 mr-2"
                                        title="Edit organization"
                                    >
                                        <Pencil className="w-4 h-4" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Edit Organization Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-lg w-full max-w-md">
                        <h2 className="text-xl font-bold mb-4 text-slate-900 dark:text-white">
                            {editingOrg ? 'Edit Organization' : 'New Organization'}
                        </h2>
                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1 dark:text-slate-300">Name</label>
                                <input {...register('name', { required: true })} className="input" placeholder="Acme Inc." />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1 dark:text-slate-300">Slug</label>
                                <input {...register('slug', { required: true })} className="input" placeholder="acme" />
                            </div>

                            {/* Agent Types Selection */}
                            <div>
                                <label className="block text-sm font-medium mb-2 dark:text-slate-300">Allowed Agent Types</label>
                                <div className="space-y-2 max-h-40 overflow-y-auto p-2 border rounded-md dark:border-slate-700">
                                    {activeAgentTypes.map((type: any) => (
                                        <label key={type.id} className="flex items-center space-x-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                value={type.id}
                                                checked={selectedAgentTypes.includes(type.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedAgentTypes([...selectedAgentTypes, type.id])
                                                    } else {
                                                        setSelectedAgentTypes(selectedAgentTypes.filter((id: string) => id !== type.id))
                                                    }
                                                }}
                                                className="rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800"
                                            />
                                            <span className="text-sm text-slate-700 dark:text-slate-300">{type.name}</span>
                                        </label>
                                    ))}
                                    {activeAgentTypes.length === 0 && (
                                        <p className="text-xs text-slate-500">No active agent types available.</p>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 mt-1">Select types allowed for this organization. Leave empty to allow all (or none, depending on policy).</p>
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <button type="button" onClick={handleCloseModal} className="btn btn-ghost">Cancel</button>
                                <button type="submit" className="btn btn-primary">
                                    {editingOrg ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
