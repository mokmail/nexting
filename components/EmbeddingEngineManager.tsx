import React, { useState, useEffect } from 'react';
import { 
  Brain, 
  Save, 
  Trash2, 
  Edit, 
  Plus, 
  TestTube, 
  CheckCircle, 
  XCircle,
  Upload,
  Download,
  RefreshCw,
  Settings,
  Zap
} from 'lucide-react';
import { EmbeddingEngineManager, EmbeddingEngineConfig } from '../services/embeddingEngineManager';
import { OllamaEmbeddingService } from '../services/ollamaEmbeddingService';

interface EmbeddingEngineManagerProps {
  onEngineSelect?: (engine: EmbeddingEngineConfig) => void;
  selectedEngineId?: string;
}

export const EmbeddingEngineManagerComponent: React.FC<EmbeddingEngineManagerProps> = ({
  onEngineSelect,
  selectedEngineId
}) => {
  const [engines, setEngines] = useState<EmbeddingEngineConfig[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingEngine, setEditingEngine] = useState<EmbeddingEngineConfig | null>(null);
  const [testingEngineId, setTestingEngineId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, any>>({});

  // Form states
  const [engineName, setEngineName] = useState('');
  const [engineDescription, setEngineDescription] = useState('');
  const [provider, setProvider] = useState('openai');
  const [model, setModel] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [dimensions, setDimensions] = useState(768);
  const [apiKey, setApiKey] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Loading states
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);

  const embeddingEngineManager = EmbeddingEngineManager.getInstance();

  useEffect(() => {
    loadEngines();
  }, []);

  useEffect(() => {
    if (provider) {
      fetchModelsForProvider(provider);
    }
  }, [provider]);

  const loadEngines = () => {
    setEngines(embeddingEngineManager.getEngines());
  };

  const fetchModelsForProvider = async (providerName: string) => {
    setIsLoadingModels(true);
    try {
      if (providerName === 'ollama' || providerName === 'openwebui') {
        const baseUrl = providerName === 'ollama' ? 'http://localhost:11434' : 'http://localhost:3005';
        const models = await OllamaEmbeddingService.getAvailableModels(baseUrl);
        setAvailableModels(models);
      } else if (providerName === 'openai') {
        setAvailableModels(['text-embedding-ada-002', 'text-embedding-3-small', 'text-embedding-3-large']);
      } else if (providerName === 'anthropic') {
        setAvailableModels(['claude-embedding']);
      } else if (providerName === 'gemini') {
        setAvailableModels(['text-embedding-004', 'multimodalembedding']);
      } else {
        setAvailableModels(['default-embedding-model']);
      }
    } catch (error) {
      console.error('Failed to fetch models:', error);
      setAvailableModels(['default-embedding-model']);
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleProviderChange = (newProvider: string) => {
    setProvider(newProvider);
    
    // Set default endpoint based on provider
    if (newProvider === 'ollama') {
      setEndpoint('http://localhost:11434');
      setModel('nomic-embed-text:latest');
      setDimensions(768);
    } else if (newProvider === 'openwebui') {
      setEndpoint('http://localhost:3005');
      setModel('nomic-embed-text:latest');
      setDimensions(768);
    } else if (newProvider === 'openai') {
      setEndpoint('https://api.openai.com/v1');
      setModel('text-embedding-ada-002');
      setDimensions(1536);
    } else if (newProvider === 'anthropic') {
      setEndpoint('https://api.anthropic.com');
      setModel('claude-embedding');
      setDimensions(1024);
    } else if (newProvider === 'gemini') {
      setEndpoint('https://generativelanguage.googleapis.com');
      setModel('text-embedding-004');
      setDimensions(768);
    }
  };

  const handleModelChange = (newModel: string) => {
    setModel(newModel);
    
    // Auto-update dimensions based on model
    if (newModel.includes('ada-002') || newModel.includes('text-embedding-3')) {
      setDimensions(1536);
    } else if (newModel.includes('nomic')) {
      setDimensions(768);
    } else if (newModel.includes('minilm')) {
      setDimensions(384);
    } else if (newModel.includes('claude')) {
      setDimensions(1024);
    } else if (newModel.includes('bge-large')) {
      setDimensions(1024);
    }
  };

  const resetForm = () => {
    setEngineName('');
    setEngineDescription('');
    setProvider('openai');
    setModel('');
    setEndpoint('');
    setDimensions(768);
    setApiKey('');
    setIsActive(true);
  };

  const handleCreateEngine = () => {
    if (!engineName.trim()) return;

    const newEngine = embeddingEngineManager.createEngine({
      name: engineName.trim(),
      description: engineDescription.trim(),
      provider,
      model,
      endpoint: endpoint.trim() || undefined,
      dimensions,
      apiKey: apiKey.trim() || undefined,
      isActive
    });

    loadEngines();
    setShowCreateModal(false);
    resetForm();
  };

  const handleUpdateEngine = () => {
    if (!editingEngine || !engineName.trim()) return;

    embeddingEngineManager.updateEngine(editingEngine.id, {
      name: engineName.trim(),
      description: engineDescription.trim(),
      provider,
      model,
      endpoint: endpoint.trim() || undefined,
      dimensions,
      apiKey: apiKey.trim() || undefined,
      isActive
    });

    loadEngines();
    setShowEditModal(false);
    setEditingEngine(null);
    resetForm();
  };

  const handleDeleteEngine = (id: string) => {
    if (confirm('Are you sure you want to delete this embedding engine?')) {
      embeddingEngineManager.deleteEngine(id);
      loadEngines();
    }
  };

  const handleToggleActive = (id: string) => {
    embeddingEngineManager.toggleEngineActive(id);
    loadEngines();
  };

  const handleTestEngine = async (engine: EmbeddingEngineConfig) => {
    setTestingEngineId(engine.id);
    
    try {
      let result;
      
      if (engine.provider === 'ollama' || engine.provider === 'openwebui') {
        const service = new OllamaEmbeddingService({
          model: engine.model,
          baseUrl: engine.endpoint || 'http://localhost:11434'
        });

        const connectionTest = await service.testConnection();
        if (!connectionTest.success) {
          throw new Error(connectionTest.message);
        }

        const testText = "This is a test to verify embedding engine functionality.";
        const embedding = await service.embedText(testText);

        result = {
          success: true,
          message: 'Test completed successfully',
          details: {
            dimensions: embedding.length,
            provider: engine.provider,
            model: engine.model,
            endpoint: engine.endpoint,
            processingTime: Date.now()
          }
        };
      } else {
        // Mock test for other providers
        await new Promise(resolve => setTimeout(resolve, 1000));
        result = {
          success: true,
          message: 'Test completed successfully (mock)',
          details: {
            dimensions: engine.dimensions,
            provider: engine.provider,
            model: engine.model,
            endpoint: engine.endpoint,
            processingTime: 1000
          }
        };
      }

      // Save test result
      embeddingEngineManager.addTestResult(engine.id, {
        ...result,
        timestamp: Date.now()
      });

      setTestResults(prev => ({
        ...prev,
        [engine.id]: result
      }));

    } catch (error) {
      const errorResult = {
        success: false,
        message: `Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };

      setTestResults(prev => ({
        ...prev,
        [engine.id]: errorResult
      }));

      embeddingEngineManager.addTestResult(engine.id, {
        ...errorResult,
        timestamp: Date.now()
      });
    } finally {
      setTestingEngineId(null);
    }
  };

  const handleEditEngine = (engine: EmbeddingEngineConfig) => {
    setEditingEngine(engine);
    setEngineName(engine.name);
    setEngineDescription(engine.description || '');
    setProvider(engine.provider);
    setModel(engine.model);
    setEndpoint(engine.endpoint || '');
    setDimensions(engine.dimensions);
    setApiKey(engine.apiKey || '');
    setIsActive(engine.isActive);
    setShowEditModal(true);
  };

  const handleExportEngines = () => {
    const data = embeddingEngineManager.exportEngines();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'embedding-engines.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportEngines = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const result = embeddingEngineManager.importEngines(e.target?.result as string);
        if (result.success > 0) {
          alert(`Successfully imported ${result.success} engines`);
          loadEngines();
        }
        if (result.errors.length > 0) {
          alert(`Errors: ${result.errors.join(', ')}`);
        }
      } catch (error) {
        alert('Failed to import engines');
      }
    };
    reader.readAsText(file);
  };

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case 'openai': return '🤖';
      case 'ollama': return '🦙';
      case 'openwebui': return '🌐';
      case 'anthropic': return '🧠';
      case 'gemini': return '💎';
      default: return '⚙️';
    }
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Brain className="w-6 h-6 text-blue-600" />
          Embedding Engines
        </h2>
        <div className="flex gap-2">
          <button
            onClick={handleExportEngines}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <label className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer">
            <Upload className="w-4 h-4" />
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleImportEngines}
              className="hidden"
            />
          </label>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Engine
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {engines.map((engine) => (
          <div
            key={engine.id}
            className={`p-4 border rounded-lg transition-all ${
              selectedEngineId === engine.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-200 hover:border-slate-300'
            } ${!engine.isActive ? 'opacity-60' : ''}`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-2xl">{getProviderIcon(engine.provider)}</span>
                  <div>
                    <h3 className="font-semibold text-slate-900">{engine.name}</h3>
                    <p className="text-sm text-slate-600">{engine.description}</p>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                    {engine.provider}
                  </span>
                  <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                    {engine.model}
                  </span>
                  <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                    {engine.dimensions}D
                  </span>
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    engine.isActive
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {engine.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {/* Test Results */}
                {testResults[engine.id] && (
                  <div className={`p-3 rounded-lg border mb-3 ${
                    testResults[engine.id].success
                      ? 'bg-green-50 border-green-200'
                      : 'bg-red-50 border-red-200'
                  }`}>
                    <div className="flex items-center gap-2">
                      {testResults[engine.id].success ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600" />
                      )}
                      <span className="text-sm font-medium">{testResults[engine.id].message}</span>
                    </div>
                  </div>
                )}

                {/* Recent Test Results from Engine */}
                {engine.testResults && engine.testResults.length > 0 && (
                  <div className="text-xs text-slate-500">
                    Last test: {new Date(engine.testResults[engine.testResults.length - 1].timestamp).toLocaleString()}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onEngineSelect?.(engine)}
                  className="px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 transition-colors"
                >
                  Select
                </button>
                <button
                  onClick={() => handleTestEngine(engine)}
                  disabled={testingEngineId === engine.id}
                  className="px-3 py-1 bg-green-500 text-white text-sm rounded hover:bg-green-600 disabled:bg-slate-300 transition-colors flex items-center gap-1"
                >
                  {testingEngineId === engine.id ? (
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <TestTube className="w-3 h-3" />
                  )}
                  Test
                </button>
                <button
                  onClick={() => handleEditEngine(engine)}
                  className="px-3 py-1 bg-slate-500 text-white text-sm rounded hover:bg-slate-600 transition-colors"
                >
                  <Edit className="w-3 h-3" />
                </button>
                <button
                  onClick={() => handleToggleActive(engine.id)}
                  className={`px-3 py-1 text-sm rounded transition-colors ${
                    engine.isActive
                      ? 'bg-orange-500 text-white hover:bg-orange-600'
                      : 'bg-emerald-500 text-white hover:bg-emerald-600'
                  }`}
                >
                  {engine.isActive ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => handleDeleteEngine(engine.id)}
                  className="px-3 py-1 bg-red-500 text-white text-sm rounded hover:bg-red-600 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Modal */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-6 rounded-t-2xl">
              <h2 className="text-2xl font-bold">
                {showCreateModal ? 'Create Embedding Engine' : 'Edit Embedding Engine'}
              </h2>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Name *</label>
                <input
                  type="text"
                  value={engineName}
                  onChange={(e) => setEngineName(e.target.value)}
                  placeholder="My Embedding Engine"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
                <textarea
                  value={engineDescription}
                  onChange={(e) => setEngineDescription(e.target.value)}
                  placeholder="Optional description"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows={3}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Provider</label>
                  <select
                    value={provider}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="openai">OpenAI</option>
                    <option value="ollama">Ollama (Local)</option>
                    <option value="openwebui">OpenWebUI</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="gemini">Google Gemini</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Model</label>
                  <select
                    value={model}
                    onChange={(e) => handleModelChange(e.target.value)}
                    disabled={isLoadingModels}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {isLoadingModels ? (
                      <option disabled>Loading models...</option>
                    ) : availableModels.length > 0 ? (
                      availableModels.map((modelName) => (
                        <option key={modelName} value={modelName}>
                          {modelName}
                        </option>
                      ))
                    ) : (
                      <option disabled>No models available</option>
                    )}
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Endpoint</label>
                  <input
                    type="text"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="API endpoint URL"
                    disabled={provider === 'openai' || provider === 'anthropic'}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Dimensions</label>
                  <input
                    type="number"
                    value={dimensions}
                    onChange={(e) => setDimensions(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">API Key (Optional)</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="API key for authentication"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="mr-2"
                />
                <label htmlFor="isActive" className="text-sm text-slate-700">
                  Active (available for use)
                </label>
              </div>
            </div>
            
            <div className="flex gap-3 p-6 border-t border-slate-200">
              <button
                onClick={showCreateModal ? handleCreateEngine : handleUpdateEngine}
                disabled={!engineName.trim()}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                {showCreateModal ? 'Create Engine' : 'Update Engine'}
              </button>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setShowEditModal(false);
                  setEditingEngine(null);
                  resetForm();
                }}
                className="flex-1 px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
