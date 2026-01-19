import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Search,
  FileText,
  File,
  Trash2,
  RefreshCw,
  ChevronRight,
  Upload,
  Link as LinkIcon,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  BookOpen,
  X
} from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import { knowledgeApi } from '@/services/api'

interface Document {
  id: string
  documentGroupId: string
  title: string
  name: string
  originalFilename?: string
  fileType: string
  fileSizeBytes?: number
  sourceType: 'file_upload' | 'url_import'
  sourceUrl?: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  chunkCount: number
  errorMessage?: string
  tags: string[]
  description?: string
  version: number
  isLatest: boolean
  createdAt: string
  processedAt?: string
}

const fileTypeIcons: Record<string, typeof FileText> = {
  pdf: FileText,
  docx: FileText,
  txt: File,
  md: File,
  html: File,
}

const statusConfig = {
  pending: { icon: Clock, color: 'text-yellow-500 bg-yellow-50', label: 'Pending', animate: false },
  processing: { icon: Loader2, color: 'text-blue-500 bg-blue-50', label: 'Processing', animate: true },
  completed: { icon: CheckCircle, color: 'text-green-500 bg-green-50', label: 'Completed', animate: false },
  failed: { icon: XCircle, color: 'text-red-500 bg-red-50', label: 'Failed', animate: false },
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return 'N/A'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function KnowledgePage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showUrlModal, setShowUrlModal] = useState(false)
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['knowledge-documents', search, statusFilter],
    queryFn: () => knowledgeApi.list({
      search: search || undefined,
      status: statusFilter || undefined,
      latestOnly: true,
    }),
    refetchInterval: 5000, // Poll for status updates
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => knowledgeApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
      toast.success('Document deleted')
    },
    onError: () => {
      toast.error('Failed to delete document')
    },
  })

  const reprocessMutation = useMutation({
    mutationFn: (id: string) => knowledgeApi.reprocess(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
      toast.success('Reprocessing started')
    },
    onError: () => {
      toast.error('Failed to reprocess document')
    },
  })

  const documents: Document[] = data?.data?.data || []

  const handleDelete = (doc: Document) => {
    if (confirm(`Are you sure you want to delete "${doc.title}"?`)) {
      deleteMutation.mutate(doc.id)
    }
  }

  const handleReprocess = (doc: Document) => {
    if (confirm(`Reprocess "${doc.title}"? This will regenerate all chunks and embeddings.`)) {
      reprocessMutation.mutate(doc.id)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-emerald-500" />
            Knowledge Base
          </h1>
          <p className="text-slate-500 mt-1">
            Upload documents for RAG-based context retrieval in workflows
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUrlModal(true)}
            className="btn btn-secondary"
          >
            <LinkIcon className="w-4 h-4 mr-2" />
            Import URL
          </button>
          <button
            onClick={() => setShowUploadModal(true)}
            className="btn btn-primary"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Document
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex items-center space-x-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input w-40"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Documents List */}
      {isLoading ? (
        <div className="card p-8 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-slate-400" />
          <p className="text-slate-500 mt-2">Loading documents...</p>
        </div>
      ) : documents.length === 0 ? (
        <div className="card p-12 text-center">
          <BookOpen className="w-12 h-12 mx-auto text-slate-300 mb-4" />
          <h3 className="text-lg font-medium text-slate-700">No documents yet</h3>
          <p className="text-slate-500 mt-1">
            Upload your first document to get started with RAG
          </p>
          <button
            onClick={() => setShowUploadModal(true)}
            className="btn btn-primary mt-4"
          >
            <Upload className="w-4 h-4 mr-2" />
            Upload Document
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => {
            const status = statusConfig[doc.status]
            const StatusIcon = status.icon
            const FileIcon = fileTypeIcons[doc.fileType] || File

            return (
              <div
                key={doc.id}
                className="card hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setSelectedDoc(doc)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-slate-100 rounded-lg">
                      <FileIcon className="w-6 h-6 text-slate-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-slate-900">{doc.title}</h3>
                        {doc.version > 1 && (
                          <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                            v{doc.version}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-sm text-slate-500 mt-1">
                        <span className="uppercase">{doc.fileType}</span>
                        <span>{formatFileSize(doc.fileSizeBytes)}</span>
                        {doc.status === 'completed' && (
                          <span>{doc.chunkCount} chunks</span>
                        )}
                        <span>{format(new Date(doc.createdAt), 'MMM d, yyyy')}</span>
                      </div>
                      {doc.tags && doc.tags.length > 0 && (
                        <div className="flex items-center gap-1 mt-2">
                          {doc.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-xs bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className={clsx('flex items-center gap-1 px-2 py-1 rounded text-sm', status.color)}>
                      <StatusIcon className={clsx('w-4 h-4', status.animate && 'animate-spin')} />
                      <span>{status.label}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      {doc.status === 'failed' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleReprocess(doc); }}
                          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Reprocess"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(doc); }}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ChevronRight className="w-5 h-5 text-slate-300" />
                    </div>
                  </div>
                </div>

                {doc.status === 'failed' && doc.errorMessage && (
                  <div className="mt-3 p-2 bg-red-50 text-red-700 text-sm rounded">
                    {doc.errorMessage}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadModal
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => {
            setShowUploadModal(false)
            queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
          }}
        />
      )}

      {/* URL Import Modal */}
      {showUrlModal && (
        <UrlImportModal
          onClose={() => setShowUrlModal(false)}
          onSuccess={() => {
            setShowUrlModal(false)
            queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
          }}
        />
      )}

      {/* Document Detail Panel */}
      {selectedDoc && (
        <DocumentDetailPanel
          document={selectedDoc}
          onClose={() => setSelectedDoc(null)}
        />
      )}
    </div>
  )
}

// Upload Modal Component
function UploadModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async () => {
    if (!file || !title) {
      toast.error('Please select a file and enter a title')
      return
    }

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('title', title)
      if (description) formData.append('description', description)
      if (tags) formData.append('tags', JSON.stringify(tags.split(',').map(t => t.trim()).filter(Boolean)))

      await knowledgeApi.upload(formData)
      toast.success('Document uploaded successfully')
      onSuccess()
    } catch {
      toast.error('Failed to upload document')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">Upload Document</h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* File Drop Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={clsx(
              'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
              file ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300 hover:border-slate-400'
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.html"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) {
                  setFile(f)
                  if (!title) setTitle(f.name.replace(/\.[^/.]+$/, ''))
                }
              }}
              className="hidden"
            />
            {file ? (
              <div>
                <FileText className="w-12 h-12 mx-auto text-emerald-500 mb-2" />
                <p className="font-medium text-slate-900">{file.name}</p>
                <p className="text-sm text-slate-500">{formatFileSize(file.size)}</p>
              </div>
            ) : (
              <div>
                <Upload className="w-12 h-12 mx-auto text-slate-400 mb-2" />
                <p className="text-slate-600">Click to upload or drag and drop</p>
                <p className="text-sm text-slate-400 mt-1">PDF, DOCX, TXT, MD, HTML (max 50MB)</p>
              </div>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title for identification"
              className="input w-full"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the document contents"
              className="input w-full"
              rows={2}
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tags
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Comma-separated tags (e.g., product, manual)"
              className="input w-full"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t bg-slate-50">
          <button onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={isUploading || !file || !title}
            className="btn btn-primary"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// URL Import Modal Component
function UrlImportModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [isImporting, setIsImporting] = useState(false)

  const handleImport = async () => {
    if (!url || !title) {
      toast.error('Please enter URL and title')
      return
    }

    setIsImporting(true)
    try {
      await knowledgeApi.importUrl({
        url,
        title,
        description: description || undefined,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : undefined,
      })
      toast.success('URL import started')
      onSuccess()
    } catch {
      toast.error('Failed to import URL')
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">Import from URL</h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* URL */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL <span className="text-red-500">*</span>
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/document.pdf"
              className="input w-full"
            />
            <p className="text-xs text-slate-500 mt-1">
              Supports PDF, DOCX, TXT, MD files and web pages
            </p>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title for identification"
              className="input w-full"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description"
              className="input w-full"
              rows={2}
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tags
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Comma-separated tags"
              className="input w-full"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t bg-slate-50">
          <button onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={isImporting || !url || !title}
            className="btn btn-primary"
          >
            {isImporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <LinkIcon className="w-4 h-4 mr-2" />
                Import
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// Document Detail Panel Component
function DocumentDetailPanel({ document, onClose }: { document: Document; onClose: () => void }) {
  const { data: chunksData } = useQuery({
    queryKey: ['knowledge-chunks', document.id],
    queryFn: () => knowledgeApi.getChunks(document.id, { limit: 10 }),
    enabled: document.status === 'completed',
  })

  const chunks = chunksData?.data?.data || []
  const status = statusConfig[document.status]
  const StatusIcon = status.icon

  return (
    <div className="fixed inset-y-0 right-0 w-[500px] bg-white shadow-xl z-40 flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b">
        <h2 className="text-lg font-semibold">{document.title}</h2>
        <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {/* Status */}
        <div className={clsx('flex items-center gap-2 px-3 py-2 rounded-lg mb-4', status.color)}>
          <StatusIcon className={clsx('w-5 h-5', status.animate && 'animate-spin')} />
          <span className="font-medium">{status.label}</span>
          {document.status === 'completed' && (
            <span className="text-sm">- {document.chunkCount} chunks</span>
          )}
        </div>

        {document.status === 'failed' && document.errorMessage && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg mb-4">
            <strong>Error:</strong> {document.errorMessage}
          </div>
        )}

        {/* Details */}
        <div className="space-y-3 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">File Type</span>
            <span className="font-medium uppercase">{document.fileType}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Size</span>
            <span className="font-medium">{formatFileSize(document.fileSizeBytes)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Source</span>
            <span className="font-medium capitalize">{document.sourceType.replace('_', ' ')}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Version</span>
            <span className="font-medium">v{document.version}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Uploaded</span>
            <span className="font-medium">
              {format(new Date(document.createdAt), 'MMM d, yyyy h:mm a')}
            </span>
          </div>
          {document.processedAt && (
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Processed</span>
              <span className="font-medium">
                {format(new Date(document.processedAt), 'MMM d, yyyy h:mm a')}
              </span>
            </div>
          )}
        </div>

        {document.description && (
          <div className="mb-6">
            <h4 className="text-sm font-medium text-slate-700 mb-2">Description</h4>
            <p className="text-sm text-slate-600">{document.description}</p>
          </div>
        )}

        {document.tags && document.tags.length > 0 && (
          <div className="mb-6">
            <h4 className="text-sm font-medium text-slate-700 mb-2">Tags</h4>
            <div className="flex flex-wrap gap-1">
              {document.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-xs bg-emerald-50 text-emerald-600 px-2 py-1 rounded"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Chunks Preview */}
        {document.status === 'completed' && chunks.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-slate-700 mb-3">
              Chunks Preview ({document.chunkCount} total)
            </h4>
            <div className="space-y-3">
              {chunks.map((chunk: any) => (
                <div key={chunk.id} className="p-3 bg-slate-50 rounded-lg">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span>Chunk #{chunk.chunkIndex + 1}</span>
                    {chunk.pageNumber && <span>Page {chunk.pageNumber}</span>}
                  </div>
                  <p className="text-sm text-slate-700 line-clamp-4">
                    {chunk.chunkText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
