import React, { useEffect, useState } from 'react';
import { UserProfile } from '../types';
import { AIService } from '../services/aiService';
import { EnhancedVectorStoreManager } from './EnhancedVectorStoreManager';
import { userVectorStoreManager } from '../services/userVectorStoreManager';

interface AIEnginePanelProps {
  user: UserProfile;
  setUser: (user: UserProfile) => void;
}

export const AIEnginePanel: React.FC<AIEnginePanelProps> = ({ user, setUser }) => {
  const [localPrefs, setLocalPrefs] = useState(() => ({ ...user.preferences }));
  const [statusMap, setStatusMap] = useState<Record<string, string>>({});

  useEffect(() => setLocalPrefs({ ...user.preferences }), [user.preferences]);

  const providers = [
    { 
      id: 'ollama', 
      label: 'Ollama', 
      icon: (
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>
        </svg>
      ), 
      defaultEndpoint: process.env.OLLAMA_ENDPOINT || 'http://localhost:11434', 
      type: 'local', 
      desc: 'Local Ollama instance with GPU acceleration',
    },
    { 
      id: 'llmstudio', 
      label: 'LM Studio', 
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ), 
      defaultEndpoint: process.env.LM_STUDIO_ENDPOINT || 'http://localhost:1234', 
      type: 'local', 
      desc: 'Local LM Studio server for model inference',
    },
    { 
      id: 'llamacpp', 
      label: 'Llama.cpp', 
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ), 
      defaultEndpoint: process.env.LLAMA_CPP_ENDPOINT || 'http://localhost:8080', 
      type: 'local', 
      desc: 'Lightweight C++ runtime for LLM models',
    },
    { 
      id: 'openwebui', 
      label: 'OpenWebUI', 
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9v-9m0-9v9m0 9c-5 0-9-4-9-9s4-9 9-9" />
        </svg>
      ), 
      defaultEndpoint: process.env.OPENWEBUI_ENDPOINT || 'http://localhost:3005', 
      type: 'proxy', 
      desc: 'Web interface for AI model interactions',
    },
    { 
      id: 'gemini', 
      label: 'Google Gemini', 
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
      ), 
      defaultEndpoint: '', 
      type: 'external', 
      desc: 'Google\'s advanced multimodal AI model',
    }
  ];

  const updateLocalPrefField = (k: string, v: any) => setLocalPrefs(prev => ({ ...prev, [k]: v }));

  // Initialize API keys from environment variables if not already set
  useEffect(() => {
    if (!localPrefs.openWebUiApiKey && process.env.OPENWEBUI_API_KEY) {
      updateLocalPrefField('openWebUiApiKey', process.env.OPENWEBUI_API_KEY);
    }
    if (!localPrefs.geminiApiKey && process.env.GEMINI_API_KEY) {
      updateLocalPrefField('geminiApiKey', process.env.GEMINI_API_KEY);
    }
  }, []);

  const [modelsMap, setModelsMap] = useState<Record<string, any[]>>({});
  const [loadingModelsMap, setLoadingModelsMap] = useState<Record<string, boolean>>({});
  const [modelsErrorMap, setModelsErrorMap] = useState<Record<string, string | null>>({});

  const fetchModelsForProvider = async (providerId: string, endpoint?: string) => {
    setLoadingModelsMap(prev => ({ ...prev, [providerId]: true }));
    setModelsErrorMap(prev => ({ ...prev, [providerId]: null }));
    try {
      let models: any[] = [];
      if (providerId === 'ollama') {
        models = await AIService.fetchOllamaModels(endpoint || localPrefs.aiEndpoint);
      } else if (providerId === 'openwebui') {
        // Use the correct OpenWebUI models endpoint with session authentication
        const url = `/api/models`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        
        // First, try to get a session token by signing in
        try {
          const loginRes = await fetch('/api/openwebui/api/v1/auths/signin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: 'kmail@kmail.at',
              password: 'admin123'
            })
          });
          
          if (loginRes.ok) {
            const loginData = await loginRes.json();
            if (loginData.token) {
              headers['Authorization'] = `Bearer ${loginData.token}`;
            }
          } else {
            const errorData = await loginRes.json().catch(() => ({}));
            throw new Error(`Authentication failed: ${errorData.detail || loginRes.statusText}`);
          }
        } catch (loginError: any) {
          console.warn('Failed to get OpenWebUI session token:', loginError);
          throw new Error(`OpenWebUI authentication failed: ${loginError.message}`);
        }
        
        const res = await fetch(url, { method: 'GET', headers });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(`${res.status}: ${errorData.detail || res.statusText}`);
        }
        const data = await res.json();
        
        // Handle different response structures
        if (Array.isArray(data)) {
          models = data;
        } else if (data && data.data && Array.isArray(data.data)) {
          models = data.data;
        } else if (data && data.models && Array.isArray(data.models)) {
          models = data.models;
        } else {
          console.warn('Unexpected OpenWebUI models response structure:', data);
          models = [];
        }
      } else if (providerId === 'llmstudio') {
        const url = `${endpoint || localPrefs.aiEndpoint || 'http://localhost:1234'}/v1/models`;
        const res = await fetch(url, { method: 'GET' });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = await res.json();
        models = data.models || data || [];
      } else {
        models = [];
      }

      setModelsMap(prev => ({ ...prev, [providerId]: models }));
    } catch (err: any) {
      setModelsErrorMap(prev => ({ ...prev, [providerId]: err?.message || String(err) }));
      setModelsMap(prev => ({ ...prev, [providerId]: [] }));
    } finally {
      setLoadingModelsMap(prev => ({ ...prev, [providerId]: false }));
    }
  };

  const saveLocalPrefs = (prefs: any) => {
    try {
      localStorage.setItem('userPreferences', JSON.stringify(prefs));
      const req = indexedDB.open('NexusKnowledgeDB', 5);
      req.onsuccess = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (db.objectStoreNames.contains('sourceConfigs')) {
          const tx = db.transaction(['sourceConfigs'], 'readwrite');
          const store = tx.objectStore('sourceConfigs');
          store.put({ sourceType: 'user_preferences', authToken: JSON.stringify(prefs) });
        }
      };
    } catch (e) {
      console.warn('Failed to persist prefs', e);
    }
    setUser({ ...user, preferences: { ...user.preferences, ...prefs } });
  };

  const testProvider = async (providerId: string, endpoint?: string, apiKey?: string) => {
    setStatusMap(prev => ({ ...prev, [providerId]: 'checking' }));
    try {
      if (!endpoint && providerId === 'gemini') {
        const geminiKey = apiKey || localPrefs.geminiApiKey || process.env.GEMINI_API_KEY;
        if (!geminiKey) throw new Error('API key required for Gemini');
        setStatusMap(prev => ({ ...prev, [providerId]: 'ok (key present)' }));
        return;
      }

      if (!endpoint) {
        setStatusMap(prev => ({ ...prev, [providerId]: 'no endpoint configured' }));
        return;
      }

      // Use proxy for Ollama to avoid CORS issues
      let candidates: string[];
      if (providerId === 'ollama') {
        candidates = ['/api/ollama/api/version', '/api/ollama/api/v1/models'];
      } else {
        candidates = [endpoint, endpoint.replace(/\/$/, '') + '/api/version', endpoint.replace(/\/$/, '') + '/api/v1/models'];
      }
      
      let lastError = '';
      
      for (const url of candidates) {
        try {
          console.log(`Testing ${providerId} at: ${url}`);
          const key = providerId === 'gemini' ? (apiKey || localPrefs.geminiApiKey || process.env.GEMINI_API_KEY) : apiKey;
          const res = await fetch(url, { method: 'GET', headers: key ? { 'x-api-key': key } : undefined });
          if (res.ok) { 
            setStatusMap(prev => ({ ...prev, [providerId]: 'online' }));
            return;
          }
          lastError = `HTTP ${res.status}`;
        } catch (error: any) {
          lastError = error.message || 'Network error';
          console.log(`Failed ${providerId} at ${url}:`, error);
        }
      }
      setStatusMap(prev => ({ ...prev, [providerId]: `failed: ${lastError}` }));
    } catch (err: any) {
      const errorMsg = String(err.message || err);
      console.error(`Test error for ${providerId}:`, errorMsg);
      setStatusMap(prev => ({ ...prev, [providerId]: errorMsg }));
    }
  };

  const selectProvider = (id: string, endpoint?: string) => {
    const p = providers.find(pp => pp.id === id);
    const ep = endpoint || p?.defaultEndpoint || '';
    const prefs = { ...localPrefs, aiProvider: id, aiEndpoint: ep };
    setLocalPrefs(prefs);
    saveLocalPrefs(prefs);
  };

  const handleSave = async () => {
    saveLocalPrefs(localPrefs);
    setStatusMap(prev => ({ ...prev, saved: 'ok' }));
  };

  const setDefaultModel = (modelName: string) => {
    const prefs = { ...localPrefs, aiModel: modelName };
    setLocalPrefs(prefs);
    saveLocalPrefs(prefs);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
      case 'ok (key present)':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'checking':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'failed':
      case 'no endpoint configured':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
      case 'ok (key present)':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'checking':
        return (
          <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        );
      case 'failed':
      case 'no endpoint configured':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Professional Header */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-4 mb-3">
                <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-xl">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <div>
                  <h1 className="text-5xl font-bold text-slate-900 tracking-tight">AI Engine</h1>
                  <p className="text-xl text-slate-600 font-medium mt-1">Enterprise AI Infrastructure Management</p>
                </div>
              </div>
              <div className="flex items-center gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span>System Active</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Real-time Monitoring</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Auto-discovery Enabled</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm text-slate-500 mb-1">System Status</div>
              <div className="inline-flex items-center px-4 py-2 bg-green-50 border border-green-200 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                <span className="text-green-800 font-medium">Operational</span>
              </div>
            </div>
          </div>
        </div>

        {/* Current Configuration Dashboard */}
        <div className="mb-8">
          <div className="bg-white rounded-3xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-slate-800 px-8 py-6">
              <h2 className="text-xl font-bold text-white mb-1">Active Configuration</h2>
              <p className="text-slate-300 text-sm">Current AI provider settings and status</p>
            </div>
            <div className="p-8">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-slate-900">Provider Details</h3>
                    {localPrefs.aiProvider && (
                      <div className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(statusMap[localPrefs.aiProvider])}`}>
                        <span className="mr-1">{getStatusIcon(statusMap[localPrefs.aiProvider])}</span>
                        {statusMap[localPrefs.aiProvider] || 'unknown'}
                      </div>
                    )}
                  </div>
                  
                  {localPrefs.aiProvider ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                        <div className="w-14 h-14 rounded-xl bg-slate-800 flex items-center justify-center text-white text-2xl">
                          {providers.find(p => p.id === localPrefs.aiProvider)?.icon}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-bold text-slate-900 text-lg">
                            {providers.find(p => p.id === localPrefs.aiProvider)?.label}
                          </h4>
                          <p className="text-slate-600">
                            {providers.find(p => p.id === localPrefs.aiProvider)?.desc}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
                            <span className="flex items-center gap-1">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                              </svg>
                              {providers.find(p => p.id === localPrefs.aiProvider)?.type}
                            </span>
                            <span className="flex items-center gap-1">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9v-9m0-9v9m0 9c-5 0-9-4-9-9s4-9 9-9" />
                              </svg>
                              {localPrefs.aiEndpoint || 'No endpoint'}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {localPrefs.aiModel && (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h5 className="font-semibold text-slate-900">Active Model</h5>
                                {user?.preferences?.aiModel === localPrefs.aiModel && (
                                  <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full font-medium flex items-center gap-1">
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                    </svg>
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-800 font-mono text-sm">{localPrefs.aiModel}</p>
                              {user?.preferences?.aiModel === localPrefs.aiModel && (
                                <p className="text-xs text-slate-500 mt-1">This model is used for search operations</p>
                              )}
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                      </div>
                      <h4 className="text-lg font-semibold text-slate-900 mb-2">No Provider Selected</h4>
                      <p className="text-slate-600">Choose an AI provider from the options below to get started</p>
                    </div>
                  )}
                </div>
                
                <div className="lg:col-span-1">
                  <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-6">
                    <h4 className="font-semibold text-slate-900 mb-4">Quick Actions</h4>
                    <div className="space-y-3">
                      {localPrefs.aiProvider && (
                        <button
                          onClick={handleSave}
                          className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl font-medium hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg"
                        >
                          <span className="flex items-center justify-center gap-2">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
                            </svg>
                            Save Configuration
                          </span>
                        </button>
                      )}
                      
                      <button
                        onClick={() => {
                          providers.forEach(p => {
                            if (p.defaultEndpoint) {
                              testProvider(p.id, p.defaultEndpoint);
                            }
                          });
                        }}
                        className="w-full px-4 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-50 transition-colors duration-200"
                      >
                        <span className="flex items-center justify-center gap-2">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          Test All Connections
                        </span>
                      </button>
                    </div>
                    
                    <div className="mt-6 pt-6 border-t border-slate-200">
                      <h5 className="font-medium text-slate-900 mb-3">System Overview</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Available Providers</span>
                          <span className="font-medium text-slate-900">{providers.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Online Services</span>
                          <span className="font-medium text-green-600">
                            {Object.values(statusMap).filter(s => s === 'online').length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Last Updated</span>
                          <span className="font-medium text-slate-900">Just now</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Provider Grid */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-slate-900">AI Providers</h2>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Click to configure and test</span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {providers.map(p => (
              <div
                key={p.id}
                className={`group transition-all duration-300 ${
                  localPrefs.aiProvider === p.id 
                    ? 'scale-105' 
                    : 'hover:scale-102'
                }`}
              >
                <div className={`bg-white rounded-2xl border-2 transition-all duration-300 overflow-hidden shadow-lg hover:shadow-xl ${
                  localPrefs.aiProvider === p.id 
                    ? 'border-blue-500 ring-4 ring-blue-100' 
                    : 'border-slate-200 hover:border-slate-300'
                }`}>
                  {/* Professional Header */}
                  <div className="h-1 bg-slate-200" />
                  
                  <div className="p-6">
                    {/* Provider Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center text-white text-xl shadow-lg">
                          {p.icon}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-lg">{p.label}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              p.type === 'local' ? 'bg-green-100 text-green-700' :
                              p.type === 'proxy' ? 'bg-blue-100 text-blue-700' :
                              'bg-purple-100 text-purple-700'
                            }`}>
                              {p.type}
                            </span>
                            <div className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(statusMap[p.id])}`}>
                              <span className="mr-1">{getStatusIcon(statusMap[p.id])}</span>
                              {statusMap[p.id] || 'unknown'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="text-slate-600 text-sm mb-6 leading-relaxed">{p.desc}</p>

                    {/* Configuration Section */}
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Endpoint Configuration</label>
                        <input
                          type="text"
                          value={localPrefs.aiProvider === p.id ? (localPrefs.aiEndpoint || p.defaultEndpoint) : (p.defaultEndpoint || '')}
                          onChange={(e) => { 
                            if (localPrefs.aiProvider === p.id) {
                              updateLocalPrefField('aiEndpoint', e.target.value);
                            }
                          }}
                          placeholder={p.defaultEndpoint || 'e.g. http://localhost:11434'}
                          className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                          disabled={localPrefs.aiProvider !== p.id}
                        />
                      </div>

                      {p.id === 'gemini' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">API Authentication</label>
                          <input
                            type="password"
                            value={localPrefs.geminiApiKey || process.env.GEMINI_API_KEY || ''}
                            onChange={(e) => updateLocalPrefField('geminiApiKey', e.target.value)}
                            placeholder={process.env.GEMINI_API_KEY ? "Using environment variable" : "Enter Gemini API key"}
                            className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono"
                          />
                          {process.env.GEMINI_API_KEY && (
                            <p className="text-xs text-slate-500 mt-1">API key loaded from environment variable</p>
                          )}
                        </div>
                      )}

                      {/* Models Section */}
                      {localPrefs.aiProvider === p.id && (
                        <div className="border-t border-slate-200 pt-4">
                          <div className="flex items-center justify-between mb-3">
                            <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Model Management</label>
                            <button
                              onClick={() => fetchModelsForProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                              className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-600 transition-colors font-medium flex items-center gap-2"
                            >
                              {loadingModelsMap[p.id] ? (
                                <>
                                  <svg className="w-3 h-3 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                  </svg>
                                  Fetching
                                </>
                              ) : (
                                <>
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                  </svg>
                                  Fetch Models
                                </>
                              )}
                            </button>
                          </div>
                          
                          {modelsErrorMap[p.id] && (
                            <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                              <div className="flex items-start gap-2">
                                <svg className="w-4 h-4 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="text-xs text-red-700">{modelsErrorMap[p.id]}</p>
                              </div>
                            </div>
                          )}
                          
                          {modelsMap[p.id] && modelsMap[p.id].length > 0 && (
                            <div className="space-y-3">
                              {/* Current Selection Display */}
                              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Current Model</label>
                                    <p className="text-sm font-medium text-slate-900 mt-1">
                                      {localPrefs.aiModel || 'No model selected'}
                                    </p>
                                  </div>
                                  {localPrefs.aiModel && (
                                    <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                                      Active
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Model Selection Dropdown */}
                              <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Select Model</label>
                                <select
                                  value={localPrefs.aiModel || ''}
                                  onChange={(e) => updateLocalPrefField('aiModel', e.target.value)}
                                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                                >
                                  <option value="">Choose a model...</option>
                                  {modelsMap[p.id].map((m: any) => {
                                    const name = typeof m === 'string' ? m : (m.name || m.id || m.model || JSON.stringify(m));
                                    const isDefault = user?.preferences?.aiModel === name;
                                    return (
                                      <option key={name} value={name}>
                                        {name} {isDefault ? '⭐' : ''}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>

                              {/* Action Buttons */}
                              <div className="flex gap-2">
                                {localPrefs.aiModel && user?.role === 'Admin' && (
                                  <button
                                    onClick={() => setDefaultModel(localPrefs.aiModel || '')}
                                    className="flex-1 px-3 py-2 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600 transition-colors font-medium flex items-center justify-center gap-2"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    Set as Default
                                  </button>
                                )}
                                
                                {localPrefs.aiModel && (
                                  <button
                                    onClick={() => handleSave()}
                                    className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors font-medium flex items-center justify-center gap-2"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
                                    </svg>
                                    Save Selection
                                  </button>
                                )}
                              </div>

                              {/* Default Model Indicator */}
                              {user?.preferences?.aiModel && (
                                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                                  <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                    </svg>
                                    <div>
                                      <p className="text-xs font-semibold text-yellow-800">Default Search Model</p>
                                      <p className="text-xs text-yellow-700">{user.preferences.aiModel}</p>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 mt-6">
                      {localPrefs.aiProvider !== p.id ? (
                        <button
                          onClick={() => selectProvider(p.id)}
                          className="flex-1 px-4 py-3 bg-slate-700 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors duration-200 shadow-lg"
                        >
                          <span className="flex items-center justify-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            Select Provider
                          </span>
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={async () => { 
                              await testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint, localPrefs.openWebUiApiKey); 
                            }}
                            className="flex-1 px-4 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-50 transition-colors duration-200"
                          >
                            <span className="flex items-center justify-center gap-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                              </svg>
                              Test Connection
                            </span>
                          </button>
                          <button
                            onClick={handleSave}
                            className="flex-1 px-4 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl font-medium hover:from-green-700 hover:to-green-800 transition-all duration-200 shadow-lg"
                          >
                            <span className="flex items-center justify-center gap-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
                              </svg>
                              Save
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Vector Store Manager Integration */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-slate-900">Vector Stores</h2>
            <div className="text-sm text-slate-500">Manage DuckDB, Quadrant, Neo4j and other stores</div>
          </div>
          <EnhancedVectorStoreManager
            currentStore={userVectorStoreManager.getVectorStores().find(s => s.isActive)}
            onStoreSelect={(store) => {
              console.log('Selected store from AI Engine page:', store.name);
            }}
          />
        </div>
      </div>
    </div>
  );
};
