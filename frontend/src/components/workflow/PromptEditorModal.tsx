import { useState, useEffect } from 'react'
import { X, Save, MessageSquare, Info } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { Dialog, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import clsx from 'clsx'

interface PromptEditorModalProps {
    isOpen: boolean
    onClose: () => void
    onSave: (value: string) => void
    title: string
    initialValue: string
    description?: string
    placeholders?: string[]
}

export function PromptEditorModal({
    isOpen,
    onClose,
    onSave,
    title,
    initialValue,
    description,
    placeholders = [],
}: PromptEditorModalProps) {
    const [value, setValue] = useState(initialValue)
    const [activeTab, setActiveTab] = useState<'write' | 'preview'>('write')

    // Update local value if initialValue changes while open
    useEffect(() => {
        if (isOpen) {
            setValue(initialValue)
        }
    }, [isOpen, initialValue])

    const handleSave = () => {
        onSave(value)
        onClose()
    }

    const insertPlaceholder = (placeholder: string) => {
        const formatted = `{${placeholder}}`
        setValue((prev) => prev + formatted)
    }

    return (
        <Transition show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity" />
                </Transition.Child>

                <div className="fixed inset-0 z-10 overflow-y-auto">
                    <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                            enterTo="opacity-100 translate-y-0 sm:scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 translate-y-0 sm:scale-100"
                            leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                        >
                            <Dialog.Panel className="relative transform overflow-hidden rounded-xl bg-white text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-5xl h-[85vh] flex flex-col">
                                {/* Header */}
                                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary-100 rounded-lg text-primary-600">
                                            <MessageSquare className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <Dialog.Title as="h3" className="text-lg font-semibold text-slate-900">
                                                {title}
                                            </Dialog.Title>
                                            {description && (
                                                <p className="text-sm text-slate-500">{description}</p>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={onClose}
                                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                {/* Editor Tabs (Mobile only or toggle) */}
                                <div className="flex sm:hidden border-b border-slate-100">
                                    <button
                                        onClick={() => setActiveTab('write')}
                                        className={clsx(
                                            'flex-1 py-2 text-sm font-medium border-b-2 transition-all',
                                            activeTab === 'write' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500'
                                        )}
                                    >
                                        Write
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('preview')}
                                        className={clsx(
                                            'flex-1 py-2 text-sm font-medium border-b-2 transition-all',
                                            activeTab === 'preview' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500'
                                        )}
                                    >
                                        Preview
                                    </button>
                                </div>

                                {/* Main Content Area */}
                                <div className="flex-1 flex overflow-hidden">
                                    {/* Left Side - Editor */}
                                    <div className={clsx(
                                        "flex-1 flex flex-col border-r border-slate-100",
                                        activeTab === 'preview' ? 'hidden sm:flex' : 'flex'
                                    )}>
                                        <div className="flex-1 relative">
                                            <textarea
                                                value={value}
                                                onChange={(e) => setValue(e.target.value)}
                                                className="absolute inset-0 w-full h-full p-6 text-slate-800 font-mono text-sm resize-none focus:outline-none bg-white"
                                                placeholder="Enter your system prompt here... Markdown supported."
                                                spellCheck={false}
                                            />
                                        </div>

                                        {/* Placeholders Toolbar */}
                                        {placeholders.length > 0 && (
                                            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Info className="w-3.5 h-3.5 text-slate-400" />
                                                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Available Placeholders</span>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    {placeholders.map((p) => (
                                                        <button
                                                            key={p}
                                                            onClick={() => insertPlaceholder(p)}
                                                            className="px-2 py-1 bg-white border border-slate-200 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50 rounded text-xs font-mono text-slate-600 transition-all"
                                                        >
                                                            {`{{${p}}}`}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Right Side - Preview */}
                                    <div className={clsx(
                                        "flex-1 overflow-y-auto bg-slate-50/30",
                                        activeTab === 'write' ? 'hidden sm:block' : 'block'
                                    )}>
                                        <div className="p-6 prose prose-slate prose-sm max-w-none prose-pre:bg-slate-800 prose-pre:text-slate-100">
                                            <header className="mb-4 pb-2 border-b border-slate-100 hidden sm:block">
                                                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Live Preview</span>
                                            </header>
                                            {value ? (
                                                <ReactMarkdown>{value}</ReactMarkdown>
                                            ) : (
                                                <p className="text-slate-400 italic">No content to preview</p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
                                    <div className="text-xs text-slate-500">
                                        Character count: {value.length} | Lines: {value.split('\n').length}
                                    </div>
                                    <div className="flex gap-3">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:shadow-sm transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSave}
                                            className="px-6 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 shadow-md shadow-primary-200 hover:shadow-lg hover:shadow-primary-300 transition-all flex items-center gap-2"
                                        >
                                            <Save className="w-4 h-4" />
                                            Save Prompt
                                        </button>
                                    </div>
                                </div>
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    )
}
