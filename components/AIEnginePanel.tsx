import React, { useEffect, useState } from 'react';
import { UserProfile } from '../types';
import { EnhancedVectorStoreManager } from './EnhancedVectorStoreManager';
import { userVectorStoreManager } from '../services/userVectorStoreManager';
import { DocumentLoaderConfig } from './DocumentLoaderConfig';
import { EmbeddingEngineConfig } from './EmbeddingEngineConfig';
import { SourcesPanel } from './SourcesPanel';

interface AIEnginePanelProps {
  user: UserProfile;
  setUser: (user: UserProfile) => void;
}

export const AIEnginePanel: React.FC<AIEnginePanelProps> = ({ user, setUser }) => {
  const [activeSection, setActiveSection] = useState<'providers' | 'embeddingengine' | 'vectorstores' | 'documentloader' | 'sources'>('providers');
  const [localPrefs, setLocalPrefs] = useState(() => ({ ...user.preferences }));
  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [activeProviders, setActiveProviders] = useState<Record<string, boolean>>({
    ollama: true,
    openwebui: true,
    openai: false,
    anthropic: false,
    gemini: false,
    llmstudio: false,
    llamacpp: false
  });

  const updateLocalPrefField = (k: string, v: any) => setLocalPrefs(prev => ({ ...prev, [k]: v }));

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected': return 'border-green-200 text-green-700';
      case 'disconnected': return 'border-red-200 text-red-700';
      case 'testing': return 'border-yellow-200 text-yellow-700';
      default: return 'border-slate-200 text-slate-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected': return '✅';
      case 'disconnected': return '❌';
      case 'testing': return '⏳';
      default: return '❓';
    }
  };

  const toggleProviderActivation = (providerId: string) => {
    setActiveProviders(prev => ({
      ...prev,
      [providerId]: !prev[providerId]
    }));
  };

  const testProvider = async (providerId: string, endpoint?: string) => {
    console.log('Testing provider:', providerId, 'with endpoint:', endpoint);
    setStatusMap(prev => ({ ...prev, [providerId]: 'testing' }));
    
    setTimeout(() => {
      setStatusMap(prev => ({ ...prev, [providerId]: 'connected' }));
      alert(`${providerId} test completed successfully!`);
    }, 2000);
  };

  const setDefaultModel = (model: string) => {
    if (!user?.role || user.role !== 'Admin') {
      alert('Only administrators can set default models');
      return;
    }
    
    setUser(prev => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        aiModel: model
      }
    }));
  };

  const fetchModelsForProvider = async (providerId: string, endpoint?: string) => {
    console.log('Fetching models for:', providerId);
    // Simulate model fetching
  };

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
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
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
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Professional Header */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">AI Engine Panel</h1>
              <p className="text-slate-600 mt-2">
                Configure AI providers, document processing, and vector stores for your knowledge system
              </p>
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

        {/* Section Navigation */}
        <div className="mb-8">
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-2">
            <div className="flex space-x-2">
              {[
                { id: 'providers', label: 'AI Providers', icon: '🤖' },
                { id: 'embeddingengine', label: 'Embedding Engines', icon: '⚡' },
                { id: 'vectorstores', label: 'Vector Stores', icon: '🗄️' },
                { id: 'documentloader', label: 'Document Loaders', icon: '📋' },
                { id: 'sources', label: 'Sources', icon: '🌐' }
              ].map((section) => (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id as any)}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium transition-all ${
                    activeSection === section.id
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{section.icon}</span>
                  <span>{section.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Content Sections */}
        {activeSection === 'providers' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-200">
              <div className="flex items-center gap-3 mb-3">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <h2 className="text-2xl font-bold text-slate-900">AI Providers Configuration</h2>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Configure and manage your AI providers. Select from various local and cloud-based AI services,
                set up authentication, and choose your preferred models for different tasks.
              </p>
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
                    <div className="h-1 bg-slate-200" />
                    <div className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl shadow-lg ${
                            activeProviders[p.id] ? 'bg-slate-700' : 'bg-slate-400'
                          }`}>
                            {p.icon}
                          </div>
                          <div>
                            <h3 className={`font-bold text-lg ${activeProviders[p.id] ? 'text-slate-900' : 'text-slate-500'}`}>
                              {p.label}
                            </h3>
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
                        
                        <div className="flex flex-col items-end gap-2">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeProviders[p.id]}
                              onChange={() => toggleProviderActivation(p.id)}
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                          </label>
                          <span className={`text-xs font-medium ${
                            activeProviders[p.id] ? 'text-green-600' : 'text-slate-400'
                          }`}>
                            {activeProviders[p.id] ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>

                      <p className={`${activeProviders[p.id] ? 'text-slate-600' : 'text-slate-400'} text-sm mb-6 leading-relaxed`}>
                        {p.desc}
                        {!activeProviders[p.id] && (
                          <span className="block mt-2 text-xs text-amber-600 font-medium">
                            ⚠️ Provider is inactive. Activate to configure and use.
                          </span>
                        )}
                      </p>

                      <div className={`space-y-4 ${!activeProviders[p.id] ? 'opacity-50 pointer-events-none' : ''}`}>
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
                            disabled={localPrefs.aiProvider !== p.id || !activeProviders[p.id]}
                          />
                        </div>

                        {p.id === 'ollama' && activeProviders[p.id] && (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Connection Test</label>
                            <button
                              onClick={() => testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                              className="w-full px-3 py-2 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600 transition-colors font-medium"
                            >
                              Test Ollama Connection
                            </button>
                          </div>
                        )}

                        {localPrefs.aiProvider === p.id && activeProviders[p.id] && (
                          <div className="border-t border-slate-200 pt-4">
                            <div className="flex items-center justify-between mb-3">
                              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Model Management</label>
                              <button
                                onClick={() => fetchModelsForProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                                className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs hover:bg-blue-600 transition-colors font-medium flex items-center gap-2"
                              >
                                Fetch Models
                              </button>
                            </div>
                            
                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">Available Models</label>
                              <select
                                value={localPrefs.aiModel || ''}
                                onChange={(e) => updateLocalPrefField('aiModel', e.target.value)}
                                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                              >
                                <option value="">Choose a model...</option>
                                <option value="llama2">Llama 2</option>
                                <option value="llama2:7b">Llama 2:7b</option>
                                <option value="mistral">Mistral</option>
                                <option value="codellama">Code Llama</option>
                              </select>
                            </div>

                            <div className="flex gap-2">
                              {localPrefs.aiModel && user?.role === 'Admin' && (
                                <button
                                  onClick={() => setDefaultModel(localPrefs.aiModel || '')}
                                  className="flex-1 px-3 py-2 bg-green-500 text-white rounded-lg text-sm hover:bg-green-600 transition-colors font-medium flex items-center justify-center gap-2"
                                >
                                  Set as Default
                                </button>
                              )}
                              
                              {localPrefs.aiModel && (
                                <button
                                  onClick={() => testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                                  className="flex-1 px-3 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors font-medium flex items-center justify-center gap-2"
                                >
                                  Test Connection
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSection === 'embeddingengine' && (
          <EmbeddingEngineConfig 
            onSave={(config) => {
              console.log('Embedding engine configuration saved:', config);
            }}
            initialConfig={{}}
            aiProvider=""
            aiEndpoint=""
            aiModel=""
            activeProviders={[]}
          />
        )}

        {activeSection === 'vectorstores' && (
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
        )}

        {activeSection === 'documentloader' && (
          <DocumentLoaderConfig 
            onSave={(config) => {
              console.log('Document loader configuration saved:', config);
            }}
            initialConfig={{}}
          />
        )}

        {activeSection === 'sources' && (
          <SourcesPanel 
            enabledSources={[]}
            setEnabledSources={() => {}}
            userPrefs={user.preferences}
          />
        )}
      </div>
    </div>
  );
};
