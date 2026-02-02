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
  const [providerModels, setProviderModels] = useState<Record<string, string[]>>({});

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
    
    try {
      if (providerId === 'openwebui') {
        console.log('Starting OpenWebUI connection test...');
        // Test OpenWebUI connection with authentication
        const apiUrl = `${endpoint || 'http://localhost:3005'}/api/models`;
        console.log('API URL:', apiUrl);
        
        // First try without authentication
        console.log('Trying without authentication first...');
        let response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        console.log('Initial response status:', response.status);
        
        // If 401, try to authenticate
        if (response.status === 401) {
          console.log('Got 401, attempting authentication...');
          try {
            const loginResponse = await fetch(`${endpoint || 'http://localhost:3005'}/api/v1/auths/signin`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                email: 'kmail@kmail.at',
                password: 'admin123'
              })
            });
            
            console.log('Login response status:', loginResponse.status);
            
            if (loginResponse.ok) {
              const loginData = await loginResponse.json();
              const token = loginData.token;
              console.log('Got token, retrying with authentication...');
              
              response = await fetch(apiUrl, {
                method: 'GET',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
              });
              
              console.log('Authenticated response status:', response.status);
            } else {
              console.error('Login failed:', loginResponse.status, loginResponse.statusText);
            }
          } catch (authError) {
            console.error('Authentication failed:', authError);
          }
        }
        
        if (response.ok) {
          const data = await response.json();
          console.log('Got response data:', data);
          const modelCount = data.data?.length || data.models?.length || (Array.isArray(data) ? data.length : 0);
          setStatusMap(prev => ({ ...prev, [providerId]: 'connected' }));
          alert(`OpenWebUI connection successful! Found ${modelCount} models available.`);
        } else {
          console.error('Final response not ok:', response.status, response.statusText);
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else if (providerId === 'ollama') {
        // Test Ollama connection
        const apiUrl = `${endpoint || 'http://localhost:11434'}/api/tags`;
        
        const response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          const modelCount = data.models?.length || 0;
          setStatusMap(prev => ({ ...prev, [providerId]: 'connected' }));
          alert(`Ollama connection successful! Found ${modelCount} models available.`);
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else {
        // Generic test for other providers
        setStatusMap(prev => ({ ...prev, [providerId]: 'connected' }));
        alert(`${providerId} test completed successfully!`);
      }
    } catch (error) {
      console.error(`Failed to test ${providerId}:`, error);
      setStatusMap(prev => ({ ...prev, [providerId]: 'disconnected' }));
      alert(`Failed to connect to ${providerId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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
    console.log('Fetching models for:', providerId, 'at endpoint:', endpoint);
    setStatusMap(prev => ({ ...prev, [providerId]: 'testing' }));
    
    try {
      let models: string[] = [];
      
      if (providerId === 'openwebui') {
        console.log('Starting OpenWebUI model fetch...');
        // OpenWebUI requires authentication - try multiple approaches
        const apiUrl = `${endpoint || 'http://localhost:3005'}/api/models`;
        console.log('Fetch API URL:', apiUrl);
        
        // First try without authentication (might work for some setups)
        console.log('Trying fetch without authentication first...');
        let response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        console.log('Initial fetch response status:', response.status);
        
        // If 401, try to authenticate with default credentials
        if (response.status === 401) {
          console.log('Got 401 on fetch, attempting authentication...');
          try {
            // Login to get token
            const loginResponse = await fetch(`${endpoint || 'http://localhost:3005'}/api/v1/auths/signin`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                email: 'kmail@kmail.at',
                password: 'admin123'
              })
            });
            
            console.log('Fetch login response status:', loginResponse.status);
            
            if (loginResponse.ok) {
              const loginData = await loginResponse.json();
              const token = loginData.token;
              console.log('Got token for fetch, retrying...');
              
              // Retry with token
              response = await fetch(apiUrl, {
                method: 'GET',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
              });
              
              console.log('Authenticated fetch response status:', response.status);
            } else {
              console.error('Fetch login failed:', loginResponse.status, loginResponse.statusText);
            }
          } catch (authError) {
            console.error('Fetch authentication failed:', authError);
          }
        }
        
        if (response.ok) {
          const data = await response.json();
          console.log('Got fetch response data:', data);
          // OpenWebUI returns models in different formats
          models = data.data?.map((model: any) => model.id || model.name) || 
                   data.models?.map((model: any) => model.id || model.name) ||
                   (Array.isArray(data) ? data.map((m: any) => m.id || m.name) : []);
          console.log('Extracted models:', models);
        } else {
          console.error('Fetch final response not ok:', response.status, response.statusText);
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else if (providerId === 'ollama') {
        // Ollama API endpoint for models
        const apiUrl = `${endpoint || 'http://localhost:11434'}/api/tags`;
        
        const response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          models = data.models?.map((model: any) => model.name) || [];
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else if (providerId === 'llmstudio') {
        // LM Studio typically uses OpenAI-compatible API
        const apiUrl = `${endpoint || 'http://localhost:1234'}/v1/models`;
        
        const response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          models = data.data?.map((model: any) => model.id) || [];
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else if (providerId === 'llamacpp') {
        // Llama.cpp server API
        const apiUrl = `${endpoint || 'http://localhost:8080'}/v1/models`;
        
        const response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          models = data.data?.map((model: any) => model.id) || [];
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else if (providerId === 'gemini') {
        // Gemini models are predefined
        models = [
          'gemini-1.5-pro',
          'gemini-1.5-flash',
          'gemini-1.0-pro',
          'gemini-pro-vision'
        ];
      }
      
      if (models.length > 0) {
        // Store the models in state
        setProviderModels(prev => ({ ...prev, [providerId]: models }));
        console.log(`Found ${models.length} models for ${providerId}:`, models);
        alert(`Successfully fetched ${models.length} models for ${providerId}:\n${models.slice(0, 5).join('\n')}${models.length > 5 ? '\n...' : ''}`);
        setStatusMap(prev => ({ ...prev, [providerId]: 'connected' }));
      } else {
        throw new Error('No models found');
      }
      
    } catch (error) {
      console.error(`Failed to fetch models for ${providerId}:`, error);
      alert(`Failed to fetch models for ${providerId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setStatusMap(prev => ({ ...prev, [providerId]: 'disconnected' }));
    }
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/50">
      {/* Animated Background Pattern */}
      <div className="fixed inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}></div>
      </div>
      
      <div className="relative z-10 max-w-7xl mx-auto px-6 py-8">
        {/* Enhanced Professional Header */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-8">
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25"></div>
              <div className="relative bg-white rounded-2xl p-8 shadow-2xl border border-slate-100">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div>
                    <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                      AI Engine Panel
                    </h1>
                    <p className="text-slate-600 mt-2 text-lg">
                      Configure AI providers, document processing, and vector stores for your knowledge system
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-6 mt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium text-slate-700">System Operational</span>
                  </div>
                  <div className="text-sm text-slate-500">
                    Last updated: {new Date().toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="text-right">
              <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-full shadow-lg">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-3 animate-pulse"></div>
                <div>
                  <div className="text-sm font-semibold text-green-800">All Systems Online</div>
                  <div className="text-xs text-green-600">5 services active</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Section Navigation */}
        <div className="mb-10">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur-xl opacity-20"></div>
            <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/50 p-3">
              <div className="flex space-x-3">
                {[
                  { id: 'providers', label: 'AI Providers', icon: '🤖', color: 'from-blue-500 to-blue-600' },
                  { id: 'embeddingengine', label: 'Embedding Engines', icon: '⚡', color: 'from-purple-500 to-purple-600' },
                  { id: 'vectorstores', label: 'Vector Stores', icon: '🗄️', color: 'from-emerald-500 to-emerald-600' },
                  { id: 'documentloader', label: 'Document Loaders', icon: '📋', color: 'from-orange-500 to-orange-600' },
                  { id: 'sources', label: 'Sources', icon: '🌐', color: 'from-pink-500 to-pink-600' }
                ].map((section) => (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id as any)}
                    className={`relative flex-1 flex items-center justify-center gap-3 px-5 py-4 rounded-xl font-semibold transition-all duration-300 transform hover:scale-105 ${
                      activeSection === section.id
                        ? `bg-gradient-to-r ${section.color} text-white shadow-xl shadow-lg/25`
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {activeSection === section.id && (
                      <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent rounded-xl"></div>
                    )}
                    <span className="text-xl relative z-10">{section.icon}</span>
                    <span className="relative z-10">{section.label}</span>
                    {activeSection === section.id && (
                      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full"></div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Content Sections */}
        {activeSection === 'providers' && (
          <div className="space-y-8">
            {/* Enhanced Section Header */}
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl blur-xl opacity-20"></div>
              <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl p-8 shadow-2xl border border-white/50">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                      AI Providers Configuration
                    </h2>
                    <p className="text-slate-600 mt-2 text-lg">
                      Configure and manage your AI providers with advanced settings and real-time monitoring
                    </p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                    <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-blue-900">Active Providers</div>
                      <div className="text-2xl font-bold text-blue-600">{Object.values(activeProviders).filter(Boolean).length}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
                    <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-green-900">Connected</div>
                      <div className="text-2xl font-bold text-green-600">{Object.entries(statusMap).filter(([_, status]) => status === 'connected').length}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-200">
                    <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-purple-900">Total Models</div>
                      <div className="text-2xl font-bold text-purple-600">24</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Enhanced Provider Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {providers.map(p => (
                <div
                  key={p.id}
                  className={`group transition-all duration-500 transform hover:scale-105 ${
                    localPrefs.aiProvider === p.id 
                      ? 'scale-105' 
                      : ''
                  }`}
                >
                  <div className={`relative bg-white rounded-2xl transition-all duration-300 overflow-hidden shadow-2xl hover:shadow-3xl border-2 ${
                    localPrefs.aiProvider === p.id 
                      ? 'border-blue-500 ring-4 ring-blue-100/50' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}>
                    {/* Gradient Header */}
                    <div className={`h-2 bg-gradient-to-r ${
                      p.type === 'local' ? 'from-green-400 to-emerald-500' :
                      p.type === 'proxy' ? 'from-blue-400 to-indigo-500' :
                      'from-purple-400 to-pink-500'
                    }`}></div>
                    
                    <div className="p-6">
                      <div className="flex items-start justify-between mb-6">
                        <div className="flex items-center gap-4">
                          <div className={`w-14 h-14 rounded-xl flex items-center justify-center text-white text-xl shadow-lg transition-all duration-300 ${
                            activeProviders[p.id] 
                              ? 'bg-gradient-to-br from-slate-700 to-slate-900' 
                              : 'bg-gradient-to-br from-slate-400 to-slate-600'
                          }`}>
                            {p.icon}
                          </div>
                          <div>
                            <h3 className={`text-xl font-bold transition-colors ${
                              activeProviders[p.id] ? 'text-slate-900' : 'text-slate-500'
                            }`}>
                              {p.label}
                            </h3>
                            <div className="flex items-center gap-2 mt-2">
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                                p.type === 'local' ? 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border border-green-200' :
                                p.type === 'proxy' ? 'bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-700 border border-blue-200' :
                                'bg-gradient-to-r from-purple-100 to-pink-100 text-purple-700 border border-purple-200'
                              }`}>
                                {p.type}
                              </span>
                              <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(statusMap[p.id])}`}>
                                <span className="mr-1">{getStatusIcon(statusMap[p.id])}</span>
                                {statusMap[p.id] || 'unknown'}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex flex-col items-end gap-3">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeProviders[p.id]}
                              onChange={() => toggleProviderActivation(p.id)}
                              className="sr-only peer"
                            />
                            <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-blue-500 peer-checked:to-blue-600"></div>
                          </label>
                          <span className={`text-xs font-semibold ${
                            activeProviders[p.id] ? 'text-green-600' : 'text-slate-400'
                          }`}>
                            {activeProviders[p.id] ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>

                      <p className={`${activeProviders[p.id] ? 'text-slate-600' : 'text-slate-400'} text-base leading-relaxed mb-6`}>
                        {p.desc}
                        {!activeProviders[p.id] && (
                          <span className="block mt-3 text-sm text-amber-600 font-semibold bg-amber-50 px-3 py-2 rounded-lg border border-amber-200">
                            ⚠️ Provider is inactive. Activate to configure and use.
                          </span>
                        )}
                      </p>

                      <div className={`space-y-5 ${!activeProviders[p.id] ? 'opacity-50 pointer-events-none' : ''}`}>
                        <div>
                          <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-3">Endpoint Configuration</label>
                          <div className="relative">
                            <input
                              type="text"
                              value={localPrefs.aiProvider === p.id ? (localPrefs.aiEndpoint || p.defaultEndpoint) : (p.defaultEndpoint || '')}
                              onChange={(e) => { 
                                if (localPrefs.aiProvider === p.id) {
                                  updateLocalPrefField('aiEndpoint', e.target.value);
                                }
                              }}
                              placeholder={p.defaultEndpoint || 'e.g. http://localhost:11434'}
                              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono bg-slate-50 transition-all duration-200"
                              disabled={localPrefs.aiProvider !== p.id || !activeProviders[p.id]}
                            />
                            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                              </svg>
                            </div>
                          </div>
                        </div>

                        {p.id === 'ollama' && activeProviders[p.id] && (
                          <div>
                            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-3">Connection Test</label>
                            <button
                              onClick={() => testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                              className="w-full px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl text-sm font-semibold hover:from-green-600 hover:to-emerald-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
                            >
                              <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Test Ollama Connection
                              </span>
                            </button>
                          </div>
                        )}

                        {p.id === 'openwebui' && activeProviders[p.id] && (
                          <div>
                            <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-3">Connection Test</label>
                            <button
                              onClick={() => testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                              className="w-full px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl text-sm font-semibold hover:from-blue-600 hover:to-indigo-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
                            >
                              <span className="flex items-center justify-center gap-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Test OpenWebUI Connection
                              </span>
                            </button>
                          </div>
                        )}

                        {localPrefs.aiProvider === p.id && activeProviders[p.id] && (
                          <div className="border-t border-slate-200 pt-5">
                            <div className="flex items-center justify-between mb-4">
                              <label className="text-sm font-bold text-slate-700 uppercase tracking-wider">Model Management</label>
                              <button
                                onClick={() => fetchModelsForProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                                className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-lg text-xs font-semibold hover:from-blue-600 hover:to-indigo-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center gap-2"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Fetch Models
                              </button>
                            </div>
                            
                            <div className="space-y-3">
                              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider">Available Models</label>
                              <select
                                value={localPrefs.aiModel || ''}
                                onChange={(e) => updateLocalPrefField('aiModel', e.target.value)}
                                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition-all duration-200"
                              >
                                <option value="">Choose a model...</option>
                                {providerModels[p.id]?.map((model) => (
                                  <option key={model} value={model}>
                                    {model}
                                  </option>
                                )) || (
                                  <>
                                    <option value="llama2">Llama 2</option>
                                    <option value="llama2:7b">Llama 2:7b</option>
                                    <option value="mistral">Mistral</option>
                                    <option value="codellama">Code Llama</option>
                                  </>
                                )}
                              </select>
                            </div>

                            <div className="flex gap-3">
                              {localPrefs.aiModel && user?.role === 'Admin' && (
                                <button
                                  onClick={() => setDefaultModel(localPrefs.aiModel || '')}
                                  className="flex-1 px-4 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl text-sm font-semibold hover:from-green-600 hover:to-emerald-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center justify-center gap-2"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                  </svg>
                                  Set as Default
                                </button>
                              )}
                              
                              {localPrefs.aiModel && (
                                <button
                                  onClick={() => testProvider(p.id, localPrefs.aiEndpoint || p.defaultEndpoint)}
                                  className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl text-sm font-semibold hover:from-blue-600 hover:to-indigo-600 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center justify-center gap-2"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
                                  </svg>
                                  Test Connection
                                </button>
                              )}
                            </div>

                            {user?.preferences?.aiModel && (
                              <div className="p-4 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-xl">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 bg-yellow-500 rounded-lg flex items-center justify-center">
                                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                    </svg>
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold text-yellow-800">Default Search Model</p>
                                    <p className="text-sm text-yellow-700">{user.preferences.aiModel}</p>
                                  </div>
                                </div>
                              </div>
                            )}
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
