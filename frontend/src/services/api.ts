import axios from 'axios';
import { useAuthStore } from '@/store/auth';

const API_URL = import.meta.env.VITE_API_URL || '';
const AI_RUNTIME_URL = import.meta.env.VITE_AI_RUNTIME_URL || '';

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json'
  }
});

export const aiRuntimeApi = axios.create({
  baseURL: AI_RUNTIME_URL, // Runtime routes are at root or /api depending on setup. Checked routes.py, it uses @router, often included with prefix.
  // routes.py has @router.post("/query/execute") and is likely included in main.py.
  // Typically main.py includes it with /api prefix or directly.
  // Let's assume root based on previous context or common patterns, but wait, routes.py usually needs a prefix.
  // checking main.py would contain the mount.
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  // Only use embed token if we are on the embed route to avoid clobbering admin session in parent window
  const isEmbedRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/embed');
  const embedToken = isEmbedRoute ? sessionStorage.getItem('embed_token') : null;
  const token = embedToken || useAuthStore.getState().accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

aiRuntimeApi.interceptors.request.use((config) => {
  // Only use embed token if we are on the embed route to avoid clobbering admin session in parent window
  const isEmbedRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/embed');
  const embedToken = isEmbedRoute ? sessionStorage.getItem('embed_token') : null;
  const token = embedToken || useAuthStore.getState().accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = useAuthStore.getState().refreshToken;

      if (refreshToken) {
        try {
          const response = await axios.post(`${API_URL}/api/auth/refresh`, {
            refreshToken
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data;
          useAuthStore.getState().setTokens(accessToken, newRefreshToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        } catch {
          useAuthStore.getState().logout();
        }
      } else {
        useAuthStore.getState().logout();
      }
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  login: (email: string) => api.post('/auth/login', { email }),

  verify: (token: string) => api.post('/auth/verify', { token }),

  exchangeApiKey: (apiKey: string, agentId: string, parentOrigin: string) =>
    api.post('/auth/exchange-api-key', { apiKey, agentId, parentOrigin }),

  logout: () => api.post('/auth/logout'),

  me: () => api.get('/auth/me')
};

export const usersApi = {
  invite: (data: { email: string; role: string; firstName?: string; lastName?: string; organizationId?: string }) =>
    api.post('/users/invite', data),
  list: (organizationId?: string) => api.get('/users', { params: organizationId ? { organizationId } : {} }),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
  getUserAgentAccess: (userId: string) => api.get(`/users/${userId}/agent-access`),
  setUserAgentAccess: (userId: string, agentIds: string[]) => api.put(`/users/${userId}/agent-access`, { agentIds }),
  updateProfile: (userId: string, data: any) => api.patch(`/users/${userId}/profile`, data),
  getProfile: () => api.get('/users/profile')
};

export const organizationsApi = {
  list: () => api.get('/organizations'),
  create: (data: any) => api.post('/organizations', data),
  update: (id: string, data: any) => api.patch(`/organizations/${id}`, data), // backend uses PATCH in Controller? Check step 2053. Yes Patch.
  delete: (id: string) => api.delete(`/organizations/${id}`)
};

export const agentsApi = {
  list: (params?: { search?: string; isActive?: boolean; page?: number; limit?: number }) =>
    api.get('/agents', { params }),

  get: (id: string) => api.get(`/agents/${id}`),

  create: (data: any) => api.post('/agents', data),

  update: (id: string, data: any) => api.put(`/agents/${id}`, data),

  delete: (id: string) => api.delete(`/agents/${id}`),

  getConfig: (id: string) => api.get(`/agents/${id}/config`),

  getEnrichedMetadata: (id: string) => api.get(`/agents/${id}/enriched-metadata`),

  testConnection: (id: string) => api.post(`/agents/${id}/external-db/test`)
};

export const agentApiKeysApi = {
  list: (agentId: string) => api.get(`/agents/${agentId}/api-keys`),

  create: (agentId: string, name: string) => api.post(`/agents/${agentId}/api-keys`, { name }),

  revoke: (agentId: string, keyId: string) => api.delete(`/agents/${agentId}/api-keys/${keyId}`),

  reveal: (agentId: string, keyId: string) => api.get(`/agents/${agentId}/api-keys/${keyId}/reveal`),

  updateAllowedOrigins(agentId: string, keyId: string, origins: string[]) {
    return api.patch(`/agents/${agentId}/api-keys/${keyId}/allowed-origins`, {
      origins
    });
  }
};

export const schemaApi = {
  get: (agentId: string) => api.get(`/agents/${agentId}/schema`),

  refresh: (agentId: string) => api.post(`/agents/${agentId}/schema/refresh`),

  updateTable: (
    agentId: string,
    tableId: string,
    data: {
      adminDescription?: string;
      semanticHints?: string;
      customPrompt?: string;
      isVisible?: boolean;
      isQueryable?: boolean;
    }
  ) => api.put(`/agents/${agentId}/schema/tables/${tableId}`, data),

  updateColumn: (
    agentId: string,
    columnId: string,
    data: {
      adminDescription?: string;
      semanticHints?: string;
      customPrompt?: string;
      isVisible?: boolean;
      isQueryable?: boolean;
      isSensitive?: boolean;
      sensitivityOverride?: string | null;
      maskingStrategyOverride?: string | null;
    }
  ) => api.put(`/agents/${agentId}/schema/columns/${columnId}`, data)
};

export const embeddingsApi = {
  get: (agentId: string) => api.get(`/agents/${agentId}/embeddings`),

  generate: (agentId: string) => api.post(`/agents/${agentId}/embeddings/generate`),

  search: (agentId: string, query: string, limit?: number) =>
    api.get(`/agents/${agentId}/embeddings/search`, {
      params: { query, limit }
    })
};

// Sensitivity Rules
export const getAgentSensitivityRules = (agentId: string) => api.get(`/agents/${agentId}/sensitivity`);

export const createAgentSensitivityRule = (agentId: string, data: any) =>
  api.post(`/agents/${agentId}/sensitivity`, data);

export const updateAgentSensitivityRule = (agentId: string, ruleId: string, data: any) =>
  api.put(`/agents/${agentId}/sensitivity/${ruleId}`, data);

export const deleteAgentSensitivityRule = (agentId: string, ruleId: string) =>
  api.delete(`/agents/${agentId}/sensitivity/${ruleId}`);

export const sensitivityApi = {
  getGlobal: () => api.get('/sensitivity/global'),

  createGlobal: (data: any) => api.post('/sensitivity/global', data),

  updateGlobal: (id: string, data: any) => api.put(`/sensitivity/global/${id}`, data),

  deleteGlobal: (id: string) => api.delete(`/sensitivity/global/${id}`),

  getAgent: (agentId: string) => api.get(`/agents/${agentId}/sensitivity`),

  createAgent: (agentId: string, data: any) => api.post(`/agents/${agentId}/sensitivity`, data),

  updateAgent: (agentId: string, ruleId: string, data: any) =>
    api.put(`/agents/${agentId}/sensitivity/${ruleId}`, data),

  deleteAgent: (agentId: string, ruleId: string) => api.delete(`/agents/${agentId}/sensitivity/${ruleId}`)
};

export const auditApi = {
  getLogs: (params?: any) => api.get('/audit/logs', { params }),

  getQueries: (params: any) => api.get('/audit/queries', { params }),
  getQueryDetails: (id: string) => api.get(`/audit/queries/${id}`)
};

// Workflow API
export const workflowsApi = {
  // Workflow CRUD
  list: (agentId: string) => api.get(`/agents/${agentId}/workflows`),

  get: (agentId: string, workflowId: string) => api.get(`/agents/${agentId}/workflows/${workflowId}`),

  create: (agentId: string, data: { name: string; description?: string; config?: Record<string, any> }) =>
    api.post(`/agents/${agentId}/workflows`, data),

  update: (
    agentId: string,
    workflowId: string,
    data: { name?: string; description?: string; config?: Record<string, any> }
  ) => api.patch(`/agents/${agentId}/workflows/${workflowId}`, data),

  delete: (agentId: string, workflowId: string) => api.delete(`/agents/${agentId}/workflows/${workflowId}`),

  // Workflow Status Management
  publish: (agentId: string, workflowId: string) => api.post(`/agents/${agentId}/workflows/${workflowId}/publish`),

  unpublish: (agentId: string, workflowId: string) => api.post(`/agents/${agentId}/workflows/${workflowId}/unpublish`),

  archive: (agentId: string, workflowId: string) => api.post(`/agents/${agentId}/workflows/${workflowId}/archive`),

  duplicate: (agentId: string, workflowId: string, newName?: string) =>
    api.post(`/agents/${agentId}/workflows/${workflowId}/duplicate`, {
      name: newName
    }),

  // Graph Operations
  getGraph: (agentId: string, workflowId: string) => api.get(`/agents/${agentId}/workflows/${workflowId}/graph`),

  saveGraph: (
    agentId: string,
    workflowId: string,
    data: {
      nodes: Array<{
        id?: string;
        nodeType: string;
        name?: string;
        config?: Record<string, any>;
        positionX: number;
        positionY: number;
        isEnabled?: boolean;
        connectorId?: string | null;
      }>;
      edges: Array<{
        id?: string;
        sourceNodeId: string;
        targetNodeId: string;
        sourcePort?: string;
        targetPort?: string;
        condition?: string;
        priority?: number;
      }>;
      deletedNodeIds?: string[];
      deletedEdgeIds?: string[];
      entryNodeKey?: string;
    }
  ) => api.put(`/agents/${agentId}/workflows/${workflowId}/graph`, data),

  // Validation
  validate: (agentId: string, workflowId: string) => api.post(`/agents/${agentId}/workflows/${workflowId}/validate`),

  // Node Operations
  createNode: (
    agentId: string,
    workflowId: string,
    data: {
      nodeType: string;
      name?: string;
      config?: Record<string, any>;
      positionX: number;
      positionY: number;
      connectorId?: string;
    }
  ) => api.post(`/agents/${agentId}/workflows/${workflowId}/nodes`, data),

  updateNode: (
    agentId: string,
    workflowId: string,
    nodeId: string,
    data: {
      name?: string;
      config?: Record<string, any>;
      positionX?: number;
      positionY?: number;
      isEnabled?: boolean;
      connectorId?: string | null;
    }
  ) => api.patch(`/agents/${agentId}/workflows/${workflowId}/nodes/${nodeId}`, data),

  deleteNode: (agentId: string, workflowId: string, nodeId: string) =>
    api.delete(`/agents/${agentId}/workflows/${workflowId}/nodes/${nodeId}`),

  // Edge Operations
  createEdge: (
    agentId: string,
    workflowId: string,
    data: {
      sourceNodeId: string;
      targetNodeId: string;
      sourcePort?: string;
      targetPort?: string;
      condition?: string;
      priority?: number;
    }
  ) => api.post(`/agents/${agentId}/workflows/${workflowId}/edges`, data),

  deleteEdge: (agentId: string, workflowId: string, edgeId: string) =>
    api.delete(`/agents/${agentId}/workflows/${workflowId}/edges/${edgeId}`),

  // Execution History
  getExecutions: (agentId: string, workflowId: string, params?: { limit?: number; offset?: number }) =>
    api.get(`/agents/${agentId}/workflows/${workflowId}/executions`, {
      params
    }),

  getExecutionDetail: (agentId: string, workflowId: string, executionId: string) =>
    api.get(`/agents/${agentId}/workflows/${workflowId}/executions/${executionId}`)
};

// Node Types API
export const nodeTypesApi = {
  list: () => api.get('/node-types'),

  getMvp: () => api.get('/node-types/mvp'),

  getByCategory: () => api.get('/node-types/categories'),

  get: (nodeType: string) => api.get(`/node-types/${nodeType}`)
};

// Connectors API
export const connectorsApi = {
  list: (agentId: string) => api.get(`/agents/${agentId}/connectors`),

  get: (agentId: string, connectorId: string) => api.get(`/agents/${agentId}/connectors/${connectorId}`),

  create: (
    agentId: string,
    data: {
      name: string;
      type: string;
      config: Record<string, any>;
      credentials?: Record<string, any>;
    }
  ) => api.post(`/agents/${agentId}/connectors`, data),

  update: (
    agentId: string,
    connectorId: string,
    data: {
      name?: string;
      config?: Record<string, any>;
      credentials?: Record<string, any>;
      isActive?: boolean;
    }
  ) => api.patch(`/agents/${agentId}/connectors/${connectorId}`, data),

  delete: (agentId: string, connectorId: string) => api.delete(`/agents/${agentId}/connectors/${connectorId}`),

  test: (agentId: string, connectorId: string, credentials?: Record<string, any>) =>
    api.post(`/agents/${agentId}/connectors/${connectorId}/test`, {
      credentials
    })
};

// Workflow Execution API (via AI Runtime)
export const workflowExecutionApi = {
  hasWorkflow: (agentId: string) => aiRuntimeApi.get(`/api/workflows/${agentId}/has-workflow`),

  execute: (
    agentId: string,
    data: {
      user_message: string;
      session_id: string;
      thread_id?: string;
      context_data?: Record<string, any>;
    }
  ) => {
    // Return EventSource URL for SSE streaming
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
      }
    });
    return `${import.meta.env.VITE_AI_RUNTIME_URL}/api/workflows/${agentId}/execute`;
  },

  executeSimple: (
    agentId: string,
    data: {
      user_message: string;
      session_id: string;
      thread_id?: string;
      context_data?: Record<string, any>;
    }
  ) => aiRuntimeApi.post(`/api/workflows/${agentId}/execute-simple`, data),

  resume: (
    agentId: string,
    data: {
      execution_id: string;
      user_input: Record<string, any>;
    }
  ) => aiRuntimeApi.post(`/api/workflows/${agentId}/resume`, data),

  test: (
    agentId: string,
    _data: {
      workflow_id: string;
      test_message: string;
      test_context?: Record<string, any>;
    }
  ) => `${import.meta.env.VITE_AI_RUNTIME_URL}/api/workflows/${agentId}/test`,

  getExecutions: (agentId: string, workflowId: string, params?: { limit?: number; offset?: number }) =>
    aiRuntimeApi.get(`/api/workflows/${agentId}/executions`, {
      params: { workflow_id: workflowId, ...params }
    }),

  getExecutionDetail: (agentId: string, executionId: string) =>
    aiRuntimeApi.get(`/api/workflows/${agentId}/executions/${executionId}`)
};

// Knowledge Base API
export const knowledgeApi = {
  list: (params?: {
    search?: string;
    status?: string;
    fileType?: string;
    latestOnly?: boolean;
    page?: number;
    limit?: number;
  }) => api.get('/knowledge/documents', { params }),

  listForDropdown: () => api.get<{ id: string; title: string }[]>('/knowledge/dropdown'),

  get: (id: string) => api.get(`/knowledge/documents/${id}`),

  upload: (formData: FormData) =>
    api.post('/knowledge/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),

  importUrl: (data: {
    url: string;
    title: string;
    name?: string;
    description?: string;
    tags?: string[];
    chunkSize?: number;
    chunkOverlap?: number;
  }) => api.post('/knowledge/documents/import-url', data),

  uploadNewVersion: (groupId: string, formData: FormData) =>
    api.post(`/knowledge/documents/${groupId}/versions`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),

  update: (
    id: string,
    data: {
      title?: string;
      name?: string;
      description?: string;
      tags?: string[];
    }
  ) => api.put(`/knowledge/documents/${id}`, data),

  delete: (id: string) => api.delete(`/knowledge/documents/${id}`),

  getVersions: (id: string) => api.get(`/knowledge/documents/${id}/versions`),

  getChunks: (id: string, params?: { page?: number; limit?: number }) =>
    api.get(`/knowledge/documents/${id}/chunks`, { params }),

  getStatus: (id: string) => api.get(`/knowledge/documents/${id}/status`),

  reprocess: (id: string) => api.post(`/knowledge/documents/${id}/reprocess`),

  search: (data: {
    query: string;
    topK?: number;
    similarityThreshold?: number;
    documentIds?: string[];
    latestOnly?: boolean;
  }) => api.post('/knowledge/search', data)
};

// Export API
export const exportApi = {
  // Create a new export job
  create: (agentId: string, data: { workflowId?: string; validateStrict?: boolean }) =>
    api.post(`/agents/${agentId}/export`, data),

  // List export jobs for an agent
  list: (agentId: string, params?: { page?: number; limit?: number }) =>
    api.get(`/agents/${agentId}/exports`, { params }),

  // Get export job status
  getStatus: (jobId: string) => api.get(`/export/jobs/${jobId}/status`),

  // Get download URL (returns the URL string for direct download)
  getDownloadUrl: (jobId: string) => `${API_URL}/api/export/jobs/${jobId}/download`,

  // Cancel an export job
  cancel: (jobId: string) => api.post(`/export/jobs/${jobId}/cancel`),

  // Retry a failed export job
  retry: (jobId: string) => api.post(`/export/jobs/${jobId}/retry`),

  // Download export file as blob
  download: (jobId: string) => api.get(`/export/jobs/${jobId}/download`, { responseType: 'blob' })
};
