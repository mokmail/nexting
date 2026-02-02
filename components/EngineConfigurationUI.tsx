import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Database, 
  Zap, 
  FileText, 
  Save, 
  RotateCcw, 
  CheckCircle, 
  XCircle,
  Info,
  AlertTriangle,
  Upload,
  Download,
  TestTube,
  Cpu,
  HardDrive,
  Brain,
  Link
} from 'lucide-react';

interface EngineConfigurationUIProps {
  onSave?: (config: any) => void;
  initialConfig?: any;
  aiProvider?: string;
  aiEndpoint?: string;
  aiModel?: string;
  activeProviders?: string[]; // New prop for active providers
}

interface AIProvider {
  id: string;
  name: string;
  embeddingModels: ModelInfo[];
  requiresAuth: boolean;
  baseUrl?: string;
}

interface ModelInfo {
  id: string;
  name: string;
  dimensions: number;
  maxTokens: number;
  description: string;
}

// Mock AI provider data - in production, this would come from the AI service
const AI_PROVIDERS: AIProvider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    embeddingModels: [
      {
        id: 'text-embedding-ada-002',
        name: 'text-embedding-ada-002',
        dimensions: 1536,
        maxTokens: 8191,
        description: 'General purpose embedding model'
      },
      {
        id: 'text-embedding-3-small',
        name: 'text-embedding-3-small',
        dimensions: 1536,
        maxTokens: 8191,
        description: 'Smaller, faster embedding model'
      },
      {
        id: 'text-embedding-3-large',
        name: 'text-embedding-3-large',
        dimensions: 3072,
        maxTokens: 8191,
        description: 'Large, high-quality embedding model'
      }
    ],
    requiresAuth: true
  },
  {
    id: 'ollama',
    name: 'Ollama',
    embeddingModels: [
      {
        id: 'nomic-embed-text',
        name: 'nomic-embed-text',
        dimensions: 768,
        maxTokens: 2048,
        description: 'General purpose local embedding model'
      },
      {
        id: 'all-minilm',
        name: 'all-minilm',
        dimensions: 384,
        maxTokens: 512,
        description: 'Compact, fast embedding model'
      },
      {
        id: 'mxbai-embed-large',
        name: 'mxbai-embed-large',
        dimensions: 1024,
        maxTokens: 512,
        description: 'Large local embedding model'
      }
    ],
    requiresAuth: false,
    baseUrl: 'http://localhost:11434'
  },
  {
    id: 'openwebui',
    name: 'OpenWebUI',
    embeddingModels: [
      {
        id: 'text-embedding-ada-002',
        name: 'text-embedding-ada-002',
        dimensions: 1536,
        maxTokens: 8191,
        description: 'OpenAI embedding via OpenWebUI'
      },
      {
        id: 'nomic-embed-text',
        name: 'nomic-embed-text',
        dimensions: 768,
        maxTokens: 2048,
        description: 'Local embedding via OpenWebUI'
      }
    ],
    requiresAuth: false,
    baseUrl: 'http://localhost:3000'
  },
  {
    id: 'local',
    name: 'Local',
    embeddingModels: [
      {
        id: 'all-MiniLM-L6-v2',
        name: 'all-MiniLM-L6-v2',
        dimensions: 384,
        maxTokens: 512,
        description: 'Compact local embedding model'
      },
      {
        id: 'sentence-transformers/all-mpnet-base-v2',
        name: 'all-mpnet-base-v2',
        dimensions: 768,
        maxTokens: 514,
        description: 'High-quality local embedding model'
      }
    ],
    requiresAuth: false
  }
];

export const EngineConfigurationUI: React.FC<EngineConfigurationUIProps> = ({ 
  onSave, 
  initialConfig,
  aiProvider,
  aiEndpoint,
  aiModel,
  activeProviders = []
}) => {
  const [activeTab, setActiveTab] = useState<'loader' | 'embedding'>('embedding');
  const [loaderConfig, setLoaderConfig] = useState<any>(
    initialConfig?.loader || {}
  );
  const [embeddingConfig, setEmbeddingConfig] = useState<any>(
    initialConfig?.embedding || {}
  );
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>(aiProvider || 'local');
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);
  const [providerStatus, setProviderStatus] = useState<Record<string, 'connected' | 'disconnected' | 'testing'>>({});

  // Filter AI providers to only show activated ones
  const filteredProviders = AI_PROVIDERS.filter(provider => 
    activeProviders.includes(provider.id)
  );

  useEffect(() => {
    // Update provider when props change
    if (aiProvider && activeProviders.includes(aiProvider)) {
      setSelectedProvider(aiProvider);
    } else if (activeProviders.length > 0) {
      // If current provider is not active, select the first active one
      const firstActive = activeProviders[0];
      setSelectedProvider(firstActive);
    }
  }, [aiProvider, activeProviders]);

  useEffect(() => {
    // Update available models when provider changes
    const provider = AI_PROVIDERS.find(p => p.id === selectedProvider);
    if (provider && activeProviders.includes(selectedProvider)) {
      setAvailableModels(provider.embeddingModels);
      
      // Set default model if none selected
      if (!embeddingConfig.modelName && provider.embeddingModels.length > 0) {
        const defaultModel = provider.embeddingModels[0];
        setEmbeddingConfig(prev => ({
          ...prev,
          modelType: selectedProvider,
          modelName: defaultModel.id,
          dimensions: defaultModel.dimensions,
          maxTokens: defaultModel.maxTokens
        }));
      }
    } else {
      // Clear models if provider is not active
      setAvailableModels([]);
      setEmbeddingConfig(prev => ({
        ...prev,
        modelName: '',
        dimensions: 0,
        maxTokens: 0
      }));
    }
  }, [selectedProvider, activeProviders]);

  const handleProviderChange = (providerId: string) => {
    setSelectedProvider(providerId);
    const provider = AI_PROVIDERS.find(p => p.id === providerId);
    
    if (provider && provider.embeddingModels.length > 0) {
      const defaultModel = provider.embeddingModels[0];
      setEmbeddingConfig(prev => ({
        ...prev,
        modelType: providerId,
        modelName: defaultModel.id,
        dimensions: defaultModel.dimensions,
        maxTokens: defaultModel.maxTokens,
        baseUrl: provider.baseUrl
      }));
    }
  };

  const handleModelChange = (modelId: string) => {
    const model = availableModels.find(m => m.id === modelId);
    if (model) {
      setEmbeddingConfig(prev => ({
        ...prev,
        modelName: modelId,
        dimensions: model.dimensions,
        maxTokens: model.maxTokens
      }));
    }
  };

  const testProviderConnection = async (providerId: string) => {
    setProviderStatus(prev => ({ ...prev, [providerId]: 'testing' }));
    
    try {
      // Simulate connection test
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const provider = AI_PROVIDERS.find(p => p.id === providerId);
      if (provider) {
        setProviderStatus(prev => ({ ...prev, [providerId]: 'connected' }));
      }
    } catch (error) {
      setProviderStatus(prev => ({ ...prev, [providerId]: 'disconnected' }));
    }
  };

  const handleSave = () => {
    if (onSave) {
      onSave({ loader: loaderConfig, embedding: embeddingConfig });
    }
  };

  const handleTestLoader = async () => {
    setIsTesting(true);
    setTestResults([]);

    try {
      // Simulate loader testing
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setTestResults([{
        type: 'loader',
        success: true,
        message: `Document loader test completed successfully`,
        details: {
          chunks: 5,
          processingTime: 1250,
          supportedFormats: 12,
          maxFileSize: '50MB'
        }
      }]);

    } catch (error) {
      setTestResults([{
        type: 'loader',
        success: false,
        message: `Test failed: ${error.message}`,
        details: { error: error.message }
      }]);
    } finally {
      setIsTesting(false);
    }
  };

  const handleTestEmbedding = async () => {
    setIsTesting(true);
    setTestResults([]);

    try {
      // Simulate embedding testing
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setTestResults([{
        type: 'embedding',
        success: true,
        message: `Embedding engine test completed successfully`,
        details: {
          dimensions: 1536,
          processingTime: 850,
          modelType: embeddingConfig.modelType || 'local',
          modelName: embeddingConfig.modelName || 'default',
          cacheHit: false
        }
      }]);

    } catch (error) {
      setTestResults([{
        type: 'embedding',
        success: false,
        message: `Test failed: ${error.message}`,
        details: { error: error.message }
      }]);
    } finally {
      setIsTesting(false);
    }
  };

  const handleExportConfig = () => {
    const config = { loader: loaderConfig, embedding: embeddingConfig };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'engine-configuration.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportConfig = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const config = JSON.parse(e.target?.result as string);
        if (config.loader) {
          setLoaderConfig(config.loader);
        }
        if (config.embedding) {
          setEmbeddingConfig(config.embedding);
        }
      } catch (error) {
        alert('Failed to import configuration file');
      }
    };
    reader.readAsText(file);
  };

  const resetToDefaults = () => {
    setLoaderConfig({});
    setEmbeddingConfig({});
    setTestResults([]);
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-900">Engine Configuration</h2>
        <div className="flex gap-2">
          <button
            onClick={() => handleExportConfig()}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <label className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleImportConfig}
              className="hidden"
            />
          </label>
          <button
            onClick={resetToDefaults}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            <Save className="w-4 h-4" />
            Save Configuration
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 mb-6 bg-slate-100 p-1 rounded-lg">
        <button
          onClick={() => setActiveTab('loader')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'loader'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          Document Loader
        </button>
        <button
          onClick={() => setActiveTab('embedding')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'embedding'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Zap className="w-4 h-4" />
          Embedding Engine
        </button>
      </div>

      {/* Document Loader Configuration */}
      {activeTab === 'loader' && (
        <div className="space-y-6">
          <div className="bg-slate-50 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Document Loader Settings</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* File Processing Settings */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800 flex items-center gap-2">
                  <HardDrive className="w-4 h-4" />
                  File Processing
                </h4>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Max File Size (MB)
                  </label>
                  <input
                    type="number"
                    value={loaderConfig.maxFileSize ? loaderConfig.maxFileSize / (1024 * 1024) : 50}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      maxFileSize: parseInt(e.target.value) * 1024 * 1024
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Chunk Size (characters)
                  </label>
                  <input
                    type="number"
                    value={loaderConfig.chunkSize || 1000}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      chunkSize: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Chunk Overlap (characters)
                  </label>
                  <input
                    type="number"
                    value={loaderConfig.chunkOverlap || 200}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      chunkOverlap: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Content Extraction Settings */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800 flex items-center gap-2">
                  <Database className="w-4 h-4" />
                  Content Extraction
                </h4>
                
                <div className="space-y-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.extractMetadata}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        extractMetadata: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Extract Metadata</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.extractTables}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        extractTables: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Extract Tables</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.extractLinks}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        extractLinks: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Extract Links</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Processing Settings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800 flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  Processing
                </h4>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Max Concurrency
                  </label>
                  <input
                    type="number"
                    value={loaderConfig.maxConcurrency || 5}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      maxConcurrency: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Timeout (ms)
                  </label>
                  <input
                    type="number"
                    value={loaderConfig.timeoutMs || 30000}
                    onChange={(e) => setLoaderConfig(prev => ({
                      ...prev,
                      timeoutMs: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-slate-800">Quality</h4>
                
                <div className="space-y-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.normalizeText}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        normalizeText: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Normalize Text</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.filterEmptyChunks}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        filterEmptyChunks: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Filter Empty Chunks</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Test Button */}
          <div className="flex justify-center">
            <button
              onClick={handleTestLoader}
              disabled={isTesting}
              className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isTesting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Testing...
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4" />
                  Test Loader
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Embedding Engine Configuration */}
      {activeTab === 'embedding' && (
        <div className="space-y-6">
          <div className="bg-slate-50 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Brain className="w-5 h-5" />
              Embedding Engine Settings
            </h3>
            
            {/* AI Provider Selection */}
            <div className="mb-6 p-4 bg-white rounded-lg border border-slate-200">
              <h4 className="font-medium text-slate-800 mb-4 flex items-center gap-2">
                <Link className="w-4 h-4" />
                AI Provider Integration
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Select AI Provider
                  </label>
                  <select
                    value={selectedProvider}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {filteredProviders.length > 0 ? (
                      filteredProviders.map(provider => (
                        <option key={provider.id} value={provider.id}>
                          {provider.name}
                        </option>
                      ))
                    ) : (
                      <option value="">No active providers</option>
                    )}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Connection Status
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => testProviderConnection(selectedProvider)}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      {providerStatus[selectedProvider] === 'testing' ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Testing...
                        </>
                      ) : (
                        <>
                          <TestTube className="w-3 h-3" />
                          Test Connection
                        </>
                      )}
                    </button>
                    
                    <div className="flex items-center gap-2">
                      {providerStatus[selectedProvider] === 'connected' && (
                        <>
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          <span className="text-sm text-green-700">Connected</span>
                        </>
                      )}
                      {providerStatus[selectedProvider] === 'disconnected' && (
                        <>
                          <XCircle className="w-4 h-4 text-red-500" />
                          <span className="text-sm text-red-700">Disconnected</span>
                        </>
                      )}
                      {providerStatus[selectedProvider] === 'testing' && (
                        <>
                          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                          <span className="text-sm text-blue-700">Testing...</span>
                        </>
                      )}
                      {!providerStatus[selectedProvider] && (
                        <>
                          <div className="w-4 h-4 border-2 border-slate-300 rounded-full"></div>
                          <span className="text-sm text-slate-500">Not Tested</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Available Models */}
            {availableModels.length > 0 && (
              <div className="mb-6 p-4 bg-white rounded-lg border border-slate-200">
                <h4 className="font-medium text-slate-800 mb-4">
                  Available Embedding Models ({availableModels.length})
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {availableModels.map(model => (
                    <div
                      key={model.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        embeddingConfig.modelName === model.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                      onClick={() => handleModelChange(model.id)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h5 className="font-medium text-slate-900">{model.name}</h5>
                        {embeddingConfig.modelName === model.id && (
                          <CheckCircle className="w-4 h-4 text-blue-500" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mb-2">{model.description}</p>
                      <div className="flex gap-2 text-xs">
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          {model.dimensions}D
                        </span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          {model.maxTokens} tokens
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Model Configuration */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800 flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Model Configuration
                </h4>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Selected Model
                  </label>
                  <input
                    type="text"
                    value={embeddingConfig.modelName || ''}
                    readOnly
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Dimensions
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.dimensions || 1536}
                    readOnly
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Max Tokens
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.maxTokens || 8192}
                    readOnly
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-700"
                  />
                </div>

                {AI_PROVIDERS.find(p => p.id === selectedProvider)?.requiresAuth && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      API Key
                    </label>
                    <input
                      type="password"
                      value={embeddingConfig.apiKey || ''}
                      onChange={(e) => setEmbeddingConfig(prev => ({
                        ...prev,
                        apiKey: e.target.value
                      }))}
                      placeholder="Enter your API key"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                )}
              </div>

              {/* Processing Configuration */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800">Processing</h4>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Batch Size
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.batchSize || 100}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      batchSize: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Max Concurrency
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.maxConcurrency || 5}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      maxConcurrency: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Timeout (ms)
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.timeoutMs || 30000}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      timeoutMs: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div className="space-y-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={embeddingConfig.cacheEnabled}
                      onChange={(e) => setEmbeddingConfig(prev => ({
                        ...prev,
                        cacheEnabled: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Enable Cache</span>
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={embeddingConfig.normalizeEmbeddings}
                      onChange={(e) => setEmbeddingConfig(prev => ({
                        ...prev,
                        normalizeEmbeddings: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Normalize Embeddings</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Test Button */}
          <div className="flex justify-center">
            <button
              onClick={handleTestEmbedding}
              disabled={isTesting || providerStatus[selectedProvider] !== 'connected'}
              className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isTesting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Testing...
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4" />
                  Test Embedding
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Test Results */}
      {testResults.length > 0 && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Test Results</h3>
          <div className="space-y-3">
            {testResults.map((result, index) => (
              <div
                key={index}
                className={`p-4 rounded-lg border ${
                  result.success ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {result.success ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500" />
                    )}
                    <span className="font-medium text-slate-900 capitalize">
                      {result.type} Test
                    </span>
                  </div>
                  <span className={`text-sm px-2 py-1 rounded-full ${
                    result.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {result.success ? 'Success' : 'Failed'}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{result.message}</p>
                {result.details && (
                  <div className="mt-2 text-xs text-slate-600">
                    <pre className="bg-slate-100 p-2 rounded overflow-x-auto">
                      {JSON.stringify(result.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
