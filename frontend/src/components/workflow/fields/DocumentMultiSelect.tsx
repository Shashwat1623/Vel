import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Check, Loader2, FileText, X } from 'lucide-react'
import clsx from 'clsx'
import { knowledgeApi } from '@/services/api'

interface DocumentMultiSelectProps {
  label: string
  value: string[]
  onChange: (ids: string[]) => void
  description?: string
}

export default function DocumentMultiSelect({
  label,
  value = [],
  onChange,
  description,
}: DocumentMultiSelectProps) {
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const { data: documents, isLoading, error } = useQuery({
    queryKey: ['knowledge-dropdown'],
    queryFn: async () => {
      const response = await knowledgeApi.listForDropdown()
      return response.data
    },
  })

  // Filter documents by search query
  const filteredDocuments = useMemo(() => {
    if (!documents) return []
    if (!search) return documents
    const searchLower = search.toLowerCase()
    return documents.filter(doc =>
      doc.title.toLowerCase().includes(searchLower)
    )
  }, [documents, search])

  // Get selected document titles for display
  const selectedDocs = useMemo(() => {
    if (!documents) return []
    return documents.filter(doc => value.includes(doc.id))
  }, [documents, value])

  const toggleDocument = (docId: string) => {
    if (value.includes(docId)) {
      onChange(value.filter(id => id !== docId))
    } else {
      onChange([...value, docId])
    }
  }

  const selectAll = () => {
    if (filteredDocuments) {
      onChange(filteredDocuments.map(doc => doc.id))
    }
  }

  const clearAll = () => {
    onChange([])
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        {label}
      </label>

      {description && (
        <p className="text-xs text-slate-500">{description}</p>
      )}

      {/* Selected items display */}
      {selectedDocs.length > 0 && (
        <div className="flex flex-wrap gap-1 p-2 bg-slate-50 rounded-lg border">
          {selectedDocs.map(doc => (
            <span
              key={doc.id}
              className="inline-flex items-center gap-1 px-2 py-1 bg-primary-100 text-primary-700 text-xs rounded-full"
            >
              <FileText className="w-3 h-3" />
              <span className="max-w-[120px] truncate">{doc.title}</span>
              <button
                onClick={() => toggleDocument(doc.id)}
                className="hover:bg-primary-200 rounded-full p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdown trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 text-left text-sm border rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        {value.length === 0 ? (
          <span className="text-slate-400">Select documents...</span>
        ) : (
          <span className="text-slate-700">{value.length} document(s) selected</span>
        )}
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="border rounded-lg shadow-lg bg-white overflow-hidden">
          {/* Search input */}
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border rounded focus:outline-none focus:ring-1 focus:ring-primary-500"
                autoFocus
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 p-2 border-b bg-slate-50">
            <button
              type="button"
              onClick={selectAll}
              className="text-xs text-primary-600 hover:text-primary-700"
            >
              Select All
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={clearAll}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Clear All
            </button>
          </div>

          {/* Document list */}
          <div className="max-h-48 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : error ? (
              <div className="p-4 text-sm text-red-500 text-center">
                Failed to load documents
              </div>
            ) : filteredDocuments.length === 0 ? (
              <div className="p-4 text-sm text-slate-400 text-center">
                {search ? 'No documents match your search' : 'No documents available'}
              </div>
            ) : (
              filteredDocuments.map(doc => {
                const isSelected = value.includes(doc.id)
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDocument(doc.id)}
                    className={clsx(
                      'w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50',
                      isSelected && 'bg-primary-50'
                    )}
                  >
                    <div className={clsx(
                      'w-4 h-4 rounded border flex items-center justify-center',
                      isSelected
                        ? 'bg-primary-600 border-primary-600'
                        : 'border-slate-300'
                    )}>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <FileText className="w-4 h-4 text-slate-400" />
                    <span className="truncate">{doc.title}</span>
                  </button>
                )
              })
            )}
          </div>

          {/* Close button */}
          <div className="p-2 border-t bg-slate-50">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
