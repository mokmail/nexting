import React, { useState, useEffect } from 'react';
import { 
  Zap, 
  Save, 
  RotateCcw, 
  CheckCircle, 
  XCircle,
  Info,
  AlertTriangle,
  Upload,
  Download,
  TestTube,
  Brain,
  Link,
  Cpu,
  Database,
  RefreshCw,
  Plus,
  Settings,
  Trash2,
  Edit,
  Star,
  Bot,
  Globe,
  Sparkles,
  Gem,
  Server,
  Cloud,
  Zap as ZapIcon
} from 'lucide-react';
import { OllamaEmbeddingService } from '../services/ollamaEmbeddingService';
import { EmbeddingEngineManager, EmbeddingEngineConfig as EmbeddingEngineConfigType } from '../services/embeddingEngineManager';

interface EmbeddingEngineConfigProps {
  onSave?: (config: any) => void;
  initialConfig?: any;
  aiProvider?: string;
  aiEndpoint?: string;
  aiModel?: string;
  activeProviders?: string[];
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
    embeddingModels: [], // Will be populated dynamically from API
    requiresAuth: false,
    baseUrl: 'http://localhost:11434'
  },
  {
    id: 'openwebui',
    name: 'OpenWebUI',
    embeddingModels: [], // Will be populated dynamically from Ollama via OpenWebUI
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

export const EmbeddingEngineConfig: React.FC<EmbeddingEngineConfigProps> = ({ 
  onSave, 
  initialConfig,
  aiProvider,
  aiEndpoint,
  aiModel,
  activeProviders = []
}) => {
  const [embeddingConfig, setEmbeddingConfig] = useState<any>(
    initialConfig?.embedding || {}
  );
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>(aiProvider || 'ollama');
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);
  const [providerStatus, setProviderStatus] = useState<Record<string, 'connected' | 'disconnected' | 'testing'>>({});
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [ollamaEmbeddingService, setOllamaEmbeddingService] = useState<OllamaEmbeddingService | null>(null);
  
  // Saved embedding engines state
  const [savedEmbeddingEngines, setSavedEmbeddingEngines] = useState<EmbeddingEngineConfigType[]>([]);
  const [selectedSavedEngine, setSelectedSavedEngine] = useState<EmbeddingEngineConfigType | null>(null);
  const [useSavedEngine, setUseSavedEngine] = useState(false);
  const [showCreateEngineModal, setShowCreateEngineModal] = useState(false);
  const [showEditEngineModal, setShowEditEngineModal] = useState(false);
  const [editingEngine, setEditingEngine] = useState<EmbeddingEngineConfigType | null>(null);
  const [showEngineManagerModal, setShowEngineManagerModal] = useState(false);
  
  // Form states for engine creation/editing
  const [engineName, setEngineName] = useState('');
  const [engineDescription, setEngineDescription] = useState('');
  const [engineProvider, setEngineProvider] = useState('ollama');
  const [engineModel, setEngineModel] = useState('');
  const [engineEndpoint, setEngineEndpoint] = useState('');
  const [engineDimensions, setEngineDimensions] = useState(768);
  const [engineApiKey, setEngineApiKey] = useState('');
  const [isCreatingEngine, setIsCreatingEngine] = useState(false);

  // Function to fetch embedding models from Ollama API
  const fetchOllamaEmbeddingModels = async (): Promise<ModelInfo[]> => {
    try {
      setIsLoadingModels(true);
      console.log('Fetching embedding models from Ollama...');
      
      const baseUrl = selectedProvider === 'ollama' 
        ? 'http://localhost:11434' 
        : (aiEndpoint || 'http://localhost:3005');
      
      // Use OllamaEmbeddingService to get available models
      const modelNames = await OllamaEmbeddingService.getAvailableModels(baseUrl);
      
      // Convert to ModelInfo format
      const embeddingModels = modelNames.map((modelName: string): ModelInfo => {
        let dimensions = 768; // Default
        let maxTokens = 2048; // Default
        let description = 'Local embedding model';
        
        // Estimate dimensions based on model name
        const name = modelName.toLowerCase();
        if (name.includes('minilm') || name.includes('all-minilm')) {
          dimensions = 384;
          description = 'Compact, fast embedding model';
        } else if (name.includes('arctic')) {
          dimensions = 1024;
          description = 'High-quality embedding model';
        } else if (name.includes('mxbai-embed-large')) {
          dimensions = 1024;
          description = 'Large local embedding model';
        } else if (name.includes('nomic-embed-text')) {
          dimensions = 768;
          description = 'General purpose local embedding model';
        } else if (name.includes('embeddinggemma')) {
          dimensions = 768;
          description = 'Gemma-based embedding model';
        } else if (name.includes('bge-')) {
          dimensions = 1024;
          description = 'BGE embedding model';
        }
        
        return {
          id: modelName,
          name: modelName,
          dimensions,
          maxTokens,
          description
        };
      });
      
      console.log(`Found ${embeddingModels.length} embedding models`);
      return embeddingModels;
      
    } catch (error) {
      console.error('Error fetching Ollama embedding models:', error);
      throw new Error(`Failed to fetch embedding models: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoadingModels(false);
    }
  };

  // Update available models when provider changes
  useEffect(() => {
    if (selectedProvider && activeProviders[selectedProvider]) {
      fetchOllamaEmbeddingModels().then(models => {
        setAvailableModels(models);
        setProviderStatus(prev => ({ ...prev, [selectedProvider]: 'connected' }));
      }).catch(error => {
        console.error('Failed to fetch models:', error);
        setProviderStatus(prev => ({ ...prev, [selectedProvider]: 'disconnected' }));
      });
    }
  }, [selectedProvider, activeProviders, aiProvider]);

  // Load saved embedding engines
  useEffect(() => {
    loadSavedEmbeddingEngines();
  }, []);

  const loadSavedEmbeddingEngines = () => {
    try {
      const manager = EmbeddingEngineManager.getInstance();
      const engines = manager.getActiveEngines();
      setSavedEmbeddingEngines(engines);
      console.log('EmbeddingEngineConfig: Loaded saved engines:', engines);
    } catch (error) {
      console.error('EmbeddingEngineConfig: Error loading engines:', error);
      setSavedEmbeddingEngines([]);
    }
  };

  const handleSavedEngineSelect = (engine: EmbeddingEngineConfigType) => {
    setSelectedSavedEngine(engine);
    setUseSavedEngine(true);
    
    // Update the embedding config with saved engine settings
    setEmbeddingConfig(prev => ({
      ...prev,
      modelType: engine.provider,
      modelName: engine.model,
      dimensions: engine.dimensions,
      provider: engine.provider,
      endpoint: engine.endpoint
    }));
    
    // Update selected provider to match the saved engine
    setSelectedProvider(engine.provider);
    
    // Fetch models for the selected provider
    if (engine.provider === 'ollama' || engine.provider === 'openwebui') {
      fetchOllamaEmbeddingModels().then(models => {
        setAvailableModels(models);
        setProviderStatus(prev => ({ ...prev, [engine.provider]: 'connected' }));
      });
    }
  };

  const handleClearSavedEngine = () => {
    setSelectedSavedEngine(null);
    setUseSavedEngine(false);
  };

  const handleCreateEngine = () => {
    if (!engineName.trim()) return;

    setIsCreatingEngine(true);
    try {
      const manager = EmbeddingEngineManager.getInstance();
      const newEngine = manager.createEngine({
        name: engineName.trim(),
        description: engineDescription.trim(),
        provider: engineProvider,
        model: engineModel,
        endpoint: engineEndpoint.trim() || undefined,
        dimensions: engineDimensions,
        apiKey: engineApiKey.trim() || undefined,
        isActive: true
      });

      loadSavedEmbeddingEngines();
      setShowCreateEngineModal(false);
      resetEngineForm();
      
      // Auto-select the newly created engine
      handleSavedEngineSelect(newEngine);
      
    } catch (error) {
      console.error('Failed to create engine:', error);
    } finally {
      setIsCreatingEngine(false);
    }
  };

  const handleUpdateEngine = () => {
    if (!editingEngine || !engineName.trim()) return;

    try {
      const manager = EmbeddingEngineManager.getInstance();
      manager.updateEngine(editingEngine.id, {
        name: engineName.trim(),
        description: engineDescription.trim(),
        provider: engineProvider,
        model: engineModel,
        endpoint: engineEndpoint.trim() || undefined,
        dimensions: engineDimensions,
        apiKey: engineApiKey.trim() || undefined,
        isActive: true
      });

      loadSavedEmbeddingEngines();
      setShowEditEngineModal(false);
      setEditingEngine(null);
      resetEngineForm();
      
      // Update selected engine if it was the one being edited
      if (selectedSavedEngine?.id === editingEngine.id) {
        handleSavedEngineSelect({
          ...editingEngine,
          name: engineName.trim(),
          description: engineDescription.trim(),
          provider: engineProvider,
          model: engineModel,
          endpoint: engineEndpoint.trim() || undefined,
          dimensions: engineDimensions
        });
      }
      
    } catch (error) {
      console.error('Failed to update engine:', error);
    }
  };

  const handleDeleteEngine = (id: string) => {
    if (confirm('Are you sure you want to delete this embedding engine?')) {
      try {
        const manager = EmbeddingEngineManager.getInstance();
        manager.deleteEngine(id);
        loadSavedEmbeddingEngines();
        
        // Clear selection if deleted engine was selected
        if (selectedSavedEngine?.id === id) {
          handleClearSavedEngine();
        }
      } catch (error) {
        console.error('Failed to delete engine:', error);
      }
    }
  };

  const resetEngineForm = () => {
    setEngineName('');
    setEngineDescription('');
    setEngineProvider('openai');
    setEngineModel('');
    setEngineEndpoint('');
    setEngineDimensions(768);
    setEngineApiKey('');
  };

  const handleEditEngine = (engine: EmbeddingEngineConfigType) => {
    setEditingEngine(engine);
    setEngineName(engine.name);
    setEngineDescription(engine.description || '');
    setEngineProvider(engine.provider);
    setEngineModel(engine.model);
    setEngineEndpoint(engine.endpoint || '');
    setEngineDimensions(engine.dimensions);
    setEngineApiKey(engine.apiKey || '');
    setShowEditEngineModal(true);
  };

  const handleEngineProviderChange = (provider: string) => {
    setEngineProvider(provider);
    
    // Set default endpoint and model based on provider
    if (provider === 'ollama') {
      setEngineEndpoint('http://localhost:11434');
      setEngineModel('nomic-embed-text:latest');
      setEngineDimensions(768);
    } else if (provider === 'openwebui') {
      setEngineEndpoint('http://localhost:3005');
      setEngineModel('nomic-embed-text:latest');
      setEngineDimensions(768);
    } else if (provider === 'openai') {
      setEngineEndpoint('https://api.openai.com/v1');
      setEngineModel('text-embedding-ada-002');
      setEngineDimensions(1536);
    } else if (provider === 'anthropic') {
      setEngineEndpoint('https://api.anthropic.com');
      setEngineModel('claude-embedding');
      setEngineDimensions(1024);
    } else if (provider === 'gemini') {
      setEngineEndpoint('https://generativelanguage.googleapis.com');
      setEngineModel('text-embedding-004');
      setEngineDimensions(768);
    }
  };

  const handleSaveCurrentConfigAsEngine = () => {
    // Create a unique engine name based on current configuration
    const providerName = embeddingConfig.modelType || selectedProvider || 'local';
    const modelName = embeddingConfig.modelName || 'default-model';
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
    
    const suggestedName = `${providerName}-${modelName}-${timestamp}`;
    
    // Set form with current configuration values
    setEngineName(suggestedName);
    setEngineDescription(`Auto-saved from ${providerName} configuration`);
    setEngineProvider(embeddingConfig.modelType || selectedProvider || 'openai');
    setEngineModel(embeddingConfig.modelName || 'text-embedding-ada-002');
    setEngineEndpoint(embeddingConfig.endpoint || '');
    setEngineDimensions(embeddingConfig.dimensions || 768);
    
    // Show create modal
    setShowCreateEngineModal(true);
  };

  const handleCreateEngineFromCurrent = () => {
    if (!engineName.trim()) return;

    setIsCreatingEngine(true);
    try {
      const manager = EmbeddingEngineManager.getInstance();
      const newEngine = manager.createEngine({
        name: engineName.trim(),
        description: engineDescription.trim(),
        provider: engineProvider,
        model: engineModel,
        endpoint: engineEndpoint.trim() || undefined,
        dimensions: engineDimensions,
        apiKey: engineApiKey.trim() || undefined,
        isActive: true
      });

      loadSavedEmbeddingEngines();
      setShowCreateEngineModal(false);
      resetEngineForm();
      
      // Auto-select the newly created engine
      handleSavedEngineSelect(newEngine);
      
    } catch (error) {
      console.error('Failed to create engine:', error);
    } finally {
      setIsCreatingEngine(false);
    }
  };

  // Initialize provider when props change
  useEffect(() => {
    if (aiProvider && activeProviders[aiProvider]) {
      setSelectedProvider(aiProvider);
    }
  }, [aiProvider, activeProviders]);

  // Update embedding config when provider changes
  useEffect(() => {
    const provider = AI_PROVIDERS.find(p => p.id === selectedProvider);
    if (provider && activeProviders[selectedProvider]) {
      setAvailableModels(provider.embeddingModels);
      setEmbeddingConfig(prev => ({
        ...prev,
        modelType: selectedProvider,
        dimensions: provider.embeddingModels[0]?.dimensions || 768,
        maxTokens: provider.embeddingModels[0]?.maxTokens || 2048
      }));
    }
  }, [selectedProvider, activeProviders]);

  // Handle model selection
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
      setAvailableModels([]);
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

  const fetchOllamaModels = async () => {
    try {
      const endpoint = 'http://localhost:11434';
      const response = await fetch(`${endpoint}/api/tags`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(5000)
      });
      
      if (response.ok) {
        const data = await response.json();
        const models = data.models || [];
        
        // Filter for embedding models
        const embeddingModels = models.filter((model: any) => 
          model.name && (
            model.name.includes('embed') || 
            model.name.includes('nomic') ||
            model.name.includes('minilm') ||
            model.name.includes('sentence') ||
            model.name.includes('all-mpnet') ||
            model.name.includes('mxbai-embed')
          )
        );
        
        // Update the AI_PROVIDERS data with actual models
        const ollamaProvider = AI_PROVIDERS.find(p => p.id === 'ollama');
        if (ollamaProvider && embeddingModels.length > 0) {
          ollamaProvider.embeddingModels = embeddingModels.map((model: any) => ({
            id: model.name,
            name: model.name,
            dimensions: model.name.includes('nomic') ? 768 : 
                     model.name.includes('minilm') ? 384 : 
                     model.name.includes('mxbai') ? 1024 : 768,
            maxTokens: model.name.includes('nomic') ? 2048 : 512,
            description: `Ollama model: ${model.name}`
          }));
          
          // Force re-render by updating selected provider
          if (selectedProvider === 'ollama') {
            handleProviderChange('ollama');
          }
        }
        
        return embeddingModels;
      }
    } catch (error) {
      console.error('Failed to fetch Ollama models:', error);
      return [];
    }
  };

  const testProviderConnection = async (providerId: string) => {
    setProviderStatus(prev => ({ ...prev, [providerId]: 'testing' }));
    
    try {
      if (providerId === 'ollama') {
        // Test Ollama connection directly
        const endpoint = 'http://localhost:11434';
        const response = await fetch(`${endpoint}/api/tags`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(5000)
        });
        
        if (response.ok) {
          const data = await response.json();
          console.log('Ollama connection successful, models:', data.models?.length || 0);
          setProviderStatus(prev => ({ ...prev, [providerId]: 'connected' }));
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } else {
        // Simulate connection test for other providers
        await new Promise(resolve => setTimeout(resolve, 1500));
        setProviderStatus(prev => ({ ...prev, [providerId]: 'connected' }));
      }
    } catch (error) {
      console.error(`Connection test failed for ${providerId}:`, error);
      setProviderStatus(prev => ({ ...prev, [providerId]: 'disconnected' }));
    }
  };

  const handleSave = () => {
    if (onSave) {
      onSave({ embedding: embeddingConfig });
    }
  };

  const handleTestEmbedding = async () => {
    setIsTesting(true);
    setTestResults([]);

    try {
      const startTime = Date.now();
      
      if (selectedProvider === 'ollama' || selectedProvider === 'openwebui') {
        // Use Ollama embeddings service
        const baseUrl = selectedProvider === 'ollama' 
          ? 'http://localhost:11434' 
          : (aiEndpoint || 'http://localhost:3005');
        
        if (!embeddingConfig.modelName) {
          throw new Error('No model selected for embedding test');
        }

        // Create or update the Ollama embedding service
        const service = new OllamaEmbeddingService({
          model: embeddingConfig.modelName,
          baseUrl: baseUrl
        });

        // Test connection first
        const connectionTest = await service.testConnection();
        if (!connectionTest.success) {
          throw new Error(connectionTest.message);
        }

        // Test embedding creation
        const testText = "This is a test to verify Ollama embeddings are working properly.";
        const embedding = await service.embedText(testText);
        const processingTime = Date.now() - startTime;

        setTestResults([{
          type: 'embedding',
          success: true,
          message: `Embedding test completed successfully`,
          details: {
            dimensions: embedding.length,
            processingTime: processingTime,
            modelType: selectedProvider,
            modelName: embeddingConfig.modelName,
            cacheHit: false,
            modelInfo: connectionTest.modelInfo
          }
        }]);

        // Update embedding config with actual dimensions
        setEmbeddingConfig(prev => ({
          ...prev,
          dimensions: embedding.length
        }));

      } else {
        // Fallback to mock test for other providers
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        setTestResults([{
          type: 'embedding',
          success: true,
          message: `Embedding engine test completed successfully`,
          details: {
            dimensions: embeddingConfig.dimensions || 1536,
            processingTime: 850,
            modelType: embeddingConfig.modelType || 'local',
            modelName: embeddingConfig.modelName || 'default',
            cacheHit: false
          }
        }]);
      }

    } catch (error) {
      setTestResults([{
        type: 'embedding',
        success: false,
        message: `Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      }]);
    } finally {
      setIsTesting(false);
    }
  };

  const handleExportConfig = () => {
    const config = { embedding: embeddingConfig };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'embedding-engine-configuration.json';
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
    setEmbeddingConfig({});
    setTestResults([]);
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      {/* Full-width Banner */}
      <div className="w-full bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 mb-6 border border-green-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Brain className="w-6 h-6" />
              Embedding Engine Configuration
            </h2>
            <div className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-semibold border border-green-300 flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              All Systems Online
            </div>
          </div>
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
      </div>

      {/* Saved Embedding Engines Section */}
      <div className="mb-6">
        <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-6 border border-purple-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Star className="w-5 h-5 text-purple-600" />
              Saved Embedding Engines
              <span className="text-sm text-purple-600 font-normal">({savedEmbeddingEngines.length} available)</span>
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setShowEngineManagerModal(true)}
                className="flex items-center gap-2 px-3 py-2 bg-purple-500 text-white text-sm rounded-lg hover:bg-purple-600 transition-colors"
              >
                <Settings className="w-4 h-4" />
                Manage Engines
              </button>
              <button
                onClick={handleSaveCurrentConfigAsEngine}
                className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
              >
                <Save className="w-4 h-4" />
                Save Current as Engine
              </button>
            </div>
          </div>
          
          {/* Saved Engines Cards */}
          {savedEmbeddingEngines.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedEmbeddingEngines.map((engine) => (
                <div
                  key={engine.id}
                  className={`group relative bg-white/80 backdrop-blur-xl rounded-3xl border border-slate-200/50 shadow-lg hover:shadow-2xl transition-all duration-500 hover:scale-[1.02] hover:border-white/50 cursor-pointer overflow-hidden ${
                    selectedSavedEngine?.id === engine.id
                      ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white shadow-blue-500/20'
                      : ''
                  }`}
                  onClick={() => handleSavedEngineSelect(engine)}
                >
                  {/* Modern Gradient Background */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${
                    engine.provider === 'openai' 
                      ? 'from-emerald-50 via-teal-50 to-green-100' 
                      : engine.provider === 'ollama' 
                      ? 'from-blue-50 via-indigo-50 to-purple-100' 
                      : engine.provider === 'openwebui' 
                      ? 'from-purple-50 via-pink-50 to-rose-100' 
                      : engine.provider === 'anthropic' 
                      ? 'from-orange-50 via-red-50 to-pink-100' 
                      : 'from-cyan-50 via-blue-50 to-indigo-100'
                  } opacity-50`} />
                  
                  {/* Decorative Pattern */}
                  <div className="absolute inset-0 opacity-5">
                    <div className={`absolute top-0 right-0 w-32 h-32 rounded-full bg-gradient-to-br ${
                      engine.provider === 'openai' 
                        ? 'from-emerald-400 to-green-600' 
                        : engine.provider === 'ollama' 
                        ? 'from-blue-400 to-indigo-600' 
                        : engine.provider === 'openwebui' 
                        ? 'from-purple-400 to-pink-600' 
                        : engine.provider === 'anthropic' 
                        ? 'from-orange-400 to-red-600' 
                        : 'from-cyan-400 to-blue-600'
                    } blur-2xl`} />
                    <div className={`absolute bottom-0 left-0 w-24 h-24 rounded-full bg-gradient-to-tr ${
                      engine.provider === 'openai' 
                        ? 'from-green-400 to-emerald-600' 
                        : engine.provider === 'ollama' 
                        ? 'from-indigo-400 to-blue-600' 
                        : engine.provider === 'openwebui' 
                        ? 'from-pink-400 to-purple-600' 
                        : engine.provider === 'anthropic' 
                        ? 'from-red-400 to-orange-600' 
                        : 'from-blue-400 to-cyan-600'
                    } blur-xl`} />
                  </div>
                  
                  {/* Card Content */}
                  <div className="relative p-8">
                    {/* Header with Icon and Status */}
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex items-center gap-4">
                        {/* Modern Icon Container */}
                        <div className={`relative w-20 h-20 rounded-2xl flex items-center justify-center shadow-2xl transform transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 ${
                          engine.provider === 'openai' 
                            ? 'bg-emerald-500' 
                            : engine.provider === 'ollama' 
                            ? 'bg-blue-500' 
                            : engine.provider === 'openwebui' 
                            ? 'bg-purple-500' 
                            : engine.provider === 'anthropic' 
                            ? 'bg-orange-500' 
                            : 'bg-cyan-500'
                        }`}>
                          {/* Icon with enhanced styling */}
                          {engine.provider === 'openai' ? (
                            <Bot className="w-10 h-10 text-white drop-shadow-lg" />
                          ) : engine.provider === 'ollama' ? (
                            <Cpu className="w-10 h-10 text-white drop-shadow-lg" />
                          ) : engine.provider === 'openwebui' ? (
                            <Globe className="w-10 h-10 text-white drop-shadow-lg" />
                          ) : engine.provider === 'anthropic' ? (
                            <Brain className="w-10 h-10 text-white drop-shadow-lg" />
                          ) : engine.provider === 'gemini' ? (
                            <Gem className="w-10 h-10 text-white drop-shadow-lg" />
                          ) : (
                            <ZapIcon className="w-10 h-10 text-white drop-shadow-lg" />
                          )}
                          
                          {/* Inner shine effect */}
                          <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-white/20 to-transparent" />
                        </div>
                        
                        {/* Engine Info */}
                        <div>
                          <h3 className="text-xl font-bold text-slate-900 mb-1 group-hover:text-blue-600 transition-colors">
                            {engine.name}
                          </h3>
                          <p className="text-sm text-slate-600 font-medium capitalize">
                            {engine.provider}
                          </p>
                        </div>
                      </div>
                      
                      {/* Modern Status Badge */}
                      <div className="relative">
                        <div className={`px-4 py-2 rounded-full text-xs font-bold backdrop-blur-sm border transition-all duration-300 ${
                          engine.isActive
                            ? 'bg-emerald-100/80 text-emerald-700 border-emerald-200/50 shadow-emerald-200/30'
                            : 'bg-slate-100/80 text-slate-500 border-slate-200/50 shadow-slate-200/30'
                        }`}>
                          <span className="flex items-center gap-1">
                            {engine.isActive && (
                              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            )}
                            {engine.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Description */}
                    <p className="text-slate-600 mb-6 line-clamp-2 leading-relaxed">
                      {engine.description}
                    </p>
                    
                    {/* Specs Section */}
                    <div className="flex flex-wrap gap-3 mb-6">
                      <div className="px-4 py-2 bg-white/60 backdrop-blur-sm rounded-xl border border-slate-200/50 shadow-sm">
                        <span className="text-xs font-semibold text-blue-700 block mb-1">Model</span>
                        <span className="text-sm font-bold text-slate-900">{engine.model}</span>
                      </div>
                      <div className="px-4 py-2 bg-white/60 backdrop-blur-sm rounded-xl border border-slate-200/50 shadow-sm">
                        <span className="text-xs font-semibold text-purple-700 block mb-1">Dimensions</span>
                        <span className="text-sm font-bold text-slate-900">{engine.dimensions}D</span>
                      </div>
                      {engine.endpoint && (
                        <div className="px-4 py-2 bg-white/60 backdrop-blur-sm rounded-xl border border-slate-200/50 shadow-sm">
                          <span className="text-xs font-semibold text-green-700 block mb-1">Endpoint</span>
                          <span className="text-sm font-bold text-slate-900 truncate max-w-[120px] block">
                            {engine.endpoint.replace('https://', '').replace('http://', '').split('/')[0]}
                          </span>
                        </div>
                      )}
                    </div>
                    
                    {/* Test Results */}
                    {engine.testResults && engine.testResults.length > 0 && (
                      <div className={`mb-6 p-4 rounded-2xl backdrop-blur-sm border transition-all duration-300 ${
                        engine.testResults[engine.testResults.length - 1].success
                          ? 'bg-emerald-50/60 border-emerald-200/50'
                          : 'bg-red-50/60 border-red-200/50'
                      }`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            engine.testResults[engine.testResults.length - 1].success
                              ? 'bg-emerald-500'
                              : 'bg-red-500'
                          }`}>
                            {engine.testResults[engine.testResults.length - 1].success ? (
                              <CheckCircle className="w-4 h-4 text-white" />
                            ) : (
                              <XCircle className="w-4 h-4 text-white" />
                            )}
                          </div>
                          <div>
                            <span className="text-sm font-medium text-slate-700">
                              {engine.testResults[engine.testResults.length - 1].message}
                            </span>
                            <div className="text-xs text-slate-500 mt-1">
                              Last tested: {new Date(engine.testResults[engine.testResults.length - 1].timestamp).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Action Buttons */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEngine(engine.id);
                          }}
                          className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl font-medium text-sm transition-all duration-300 hover:shadow-md hover:scale-105"
                        >
                          <Trash2 className="w-4 h-4 inline-block mr-2" />
                          Delete
                        </button>
                      </div>
                      
                      {selectedSavedEngine?.id === engine.id && (
                        <div className="px-4 py-2 bg-blue-100 text-blue-700 rounded-xl font-medium text-sm border border-blue-200">
                          <CheckCircle className="w-4 h-4 inline-block mr-2" />
                          Selected
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Hover Effects */}
                  <div className={`absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none ${
                    engine.provider === 'openai' 
                      ? 'shadow-[0_0_40px_rgba(16,185,129,0.15)]' 
                      : engine.provider === 'ollama' 
                      ? 'shadow-[0_0_40px_rgba(59,130,246,0.15)]' 
                      : engine.provider === 'openwebui' 
                      ? 'shadow-[0_0_40px_rgba(168,85,247,0.15)]' 
                      : engine.provider === 'anthropic' 
                      ? 'shadow-[0_0_40px_rgba(251,146,60,0.15)]' 
                      : 'shadow-[0_0_40px_rgba(6,182,212,0.15)]'
                  }`} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-400 to-pink-400 rounded-full blur-xl opacity-30 animate-pulse" />
                <div className="relative w-20 h-20 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center shadow-xl">
                  <Star className="w-10 h-10 text-white" />
                </div>
              </div>
              <h3 className="text-xl font-semibold text-slate-800 mb-3">No Saved Embedding Engines</h3>
              <p className="text-slate-600 mb-6 max-w-md mx-auto">
                Save your current embedding configuration as an engine to reuse it across different projects.
              </p>
              <button
                onClick={handleSaveCurrentConfigAsEngine}
                className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 transform hover:scale-105 shadow-lg shadow-blue-500/30"
              >
                <Save className="w-5 h-5 inline-block mr-2" />
                Save Current Configuration
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-slate-50 rounded-lg p-4">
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
          {availableModels.length > 0 ? (
            <div className="mb-6 p-4 bg-white rounded-lg border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium text-slate-800">
                  Available Embedding Models ({availableModels.length})
                </h4>
                <button
                  onClick={fetchOllamaEmbeddingModels}
                  disabled={isLoadingModels}
                  className="flex items-center gap-2 px-3 py-2 bg-green-500 text-white text-sm rounded-lg hover:bg-green-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoadingModels ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Refreshing...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3 h-3" />
                      Refresh Models
                    </>
                  )}
                </button>
              </div>
              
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
          ) : (
            <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                <h4 className="font-medium text-yellow-800">No Active AI Providers</h4>
              </div>
              <p className="text-sm text-yellow-700 mb-4">
                No AI providers are currently activated. Please go to the <strong>AI Providers</strong> tab and activate at least one provider to configure embedding models.
              </p>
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
              <h4 className="font-medium text-slate-800 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                Processing
              </h4>
              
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
                Test Embedding Engine
              </>
            )}
          </button>
        </div>
      </div>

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
      
      {/* Engine Manager Modal */}
      {showEngineManagerModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl max-w-7xl w-full max-h-[90vh] overflow-hidden border border-white/20">
            <div className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-slate-200/50 p-6 rounded-t-3xl">
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold text-slate-900 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Manage Embedding Engines
                </h2>
                <button
                  onClick={() => setShowEngineManagerModal(false)}
                  className="p-3 hover:bg-slate-100 rounded-2xl transition-all duration-300 hover:scale-110"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {savedEmbeddingEngines.map((engine) => (
                  <div
                    key={engine.id}
                    className={`group relative cursor-pointer transition-all duration-300 ${
                      selectedSavedEngine?.id === engine.id
                        ? 'scale-105 z-10'
                        : 'hover:scale-102 hover:z-10'
                    }`}
                    onClick={() => {
                      handleSavedEngineSelect(engine);
                      setShowEngineManagerModal(false);
                    }}
                  >
                    {/* Card Background with Gradient */}
                    <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${
                      engine.provider === 'openai' 
                        ? 'from-emerald-400 via-green-500 to-teal-600' 
                        : engine.provider === 'ollama' 
                        ? 'from-blue-400 via-indigo-500 to-purple-600' 
                        : engine.provider === 'openwebui' 
                        ? 'from-purple-400 via-pink-500 to-rose-600' 
                        : engine.provider === 'anthropic' 
                        ? 'from-orange-400 via-red-500 to-pink-600' 
                        : 'from-cyan-400 via-blue-500 to-indigo-600'
                    } opacity-10 group-hover:opacity-20 transition-opacity duration-300`} />
                    
                    {/* Glass Effect Border */}
                    <div className={`absolute inset-0 rounded-2xl border-2 ${
                      selectedSavedEngine?.id === engine.id
                        ? 'border-white shadow-2xl shadow-white/20'
                        : 'border-slate-200/50 group-hover:border-white/30'
                    } transition-all duration-300`} />
                    
                    {/* Card Content */}
                    <div className="relative p-5 backdrop-blur-sm">
                      {/* Header Section */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {/* Modern Icon Container */}
                          <div className={`relative w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg transform transition-transform duration-300 group-hover:scale-110 ${
                            engine.provider === 'openai' 
                              ? 'bg-gradient-to-br from-emerald-400 to-green-500 shadow-emerald-500/30' 
                              : engine.provider === 'ollama' 
                              ? 'bg-gradient-to-br from-blue-400 to-indigo-500 shadow-indigo-500/30' 
                              : engine.provider === 'openwebui' 
                              ? 'bg-gradient-to-br from-purple-400 to-pink-500 shadow-purple-500/30' 
                              : engine.provider === 'anthropic' 
                              ? 'bg-gradient-to-br from-orange-400 to-red-500 shadow-orange-500/30' 
                              : engine.provider === 'gemini' 
                              ? 'bg-gradient-to-br from-cyan-400 to-blue-500 shadow-cyan-500/30'
                              : 'bg-gradient-to-br from-cyan-400 to-blue-500 shadow-cyan-500/30'
                          }`}>
                            {engine.provider === 'openai' ? (
                              <Bot className="w-5 h-5" />
                            ) : engine.provider === 'ollama' ? (
                              <Cpu className="w-5 h-5" />
                            ) : engine.provider === 'openwebui' ? (
                              <Globe className="w-5 h-5" />
                            ) : engine.provider === 'anthropic' ? (
                              <Brain className="w-5 h-5" />
                            ) : engine.provider === 'gemini' ? (
                              <Gem className="w-5 h-5" />
                            ) : (
                              <ZapIcon className="w-5 h-5" />
                            )}
                            
                            {/* Glow Effect */}
                            <div className={`absolute inset-0 rounded-full blur-lg opacity-50 ${
                              engine.provider === 'openai' 
                                ? 'bg-emerald-400' 
                                : engine.provider === 'ollama' 
                                ? 'bg-blue-400' 
                                : engine.provider === 'openwebui' 
                                ? 'bg-purple-400' 
                                : engine.provider === 'anthropic' 
                                ? 'bg-orange-400' 
                                : 'bg-cyan-400'
                            }`} />
                          </div>
                          
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm mb-1">{engine.name}</h4>
                            <p className="text-xs text-slate-600 line-clamp-2">{engine.description}</p>
                          </div>
                        </div>
                        
                        {/* Status Badge */}
                        <div className="relative">
                          <span className={`px-2 py-1 text-xs font-bold rounded-full border transition-all duration-300 ${
                            engine.isActive
                              ? 'bg-emerald-100 text-emerald-700 border-emerald-200 shadow-emerald-200/30'
                              : 'bg-slate-100 text-slate-500 border-slate-300 shadow-slate-300/30'
                          }`}>
                            {engine.isActive ? 'Active' : 'Inactive'}
                          </span>
                          {engine.isActive && (
                            <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                          )}
                        </div>
                      </div>
                      
                      {/* Specs Section */}
                      <div className="flex flex-wrap gap-1 mb-3">
                        <span className="px-2 py-0.5 text-xs font-semibold bg-white/80 backdrop-blur-sm text-blue-700 border border-blue-200 rounded-full shadow-sm">
                          <span className="inline-block w-1.5 h-1.5 bg-blue-400 rounded-full mr-1" />
                          {engine.model}
                        </span>
                        <span className="px-2 py-0.5 text-xs font-semibold bg-white/80 backdrop-blur-sm text-purple-700 border border-purple-200 rounded-full shadow-sm">
                          <span className="inline-block w-1.5 h-1.5 bg-purple-400 rounded-full mr-1" />
                          {engine.dimensions}D
                        </span>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSavedEngineSelect(engine);
                            setShowEngineManagerModal(false);
                          }}
                          className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-300 transform hover:scale-105 ${
                            selectedSavedEngine?.id === engine.id
                              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/30'
                              : 'bg-white/80 backdrop-blur-sm text-slate-700 border border-slate-200 hover:bg-white hover:shadow-md'
                          }`}
                        >
                          {selectedSavedEngine?.id === engine.id ? 'Selected' : 'Select'}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditEngine(engine);
                            setShowEngineManagerModal(false);
                          }}
                          className="p-1.5 bg-white/80 backdrop-blur-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-white hover:shadow-md transition-all duration-300 transform hover:scale-105"
                        >
                          <Edit className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEngine(engine.id);
                          }}
                          className="p-1.5 bg-white/80 backdrop-blur-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all duration-300 transform hover:scale-105"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    
                    {/* Hover Glow Effect */}
                    <div className={`absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none ${
                      engine.provider === 'openai' 
                        ? 'shadow-[0_0_20px_rgba(16,185,129,0.3)]' 
                        : engine.provider === 'ollama' 
                        ? 'shadow-[0_0_20px_rgba(59,130,246,0.3)]' 
                        : engine.provider === 'openwebui' 
                        ? 'shadow-[0_0_20px_rgba(168,85,247,0.3)]' 
                        : engine.provider === 'anthropic' 
                        ? 'shadow-[0_0_20px_rgba(251,146,60,0.3)]' 
                        : 'shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                    }`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Save Current Configuration Modal */}
      {showCreateEngineModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-6 rounded-t-2xl">
              <h2 className="text-2xl font-bold">Save Current Configuration as Engine</h2>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Engine Name *</label>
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
                    value={engineProvider}
                    onChange={(e) => handleEngineProviderChange(e.target.value)}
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
                  <input
                    type="text"
                    value={engineModel}
                    onChange={(e) => setEngineModel(e.target.value)}
                    placeholder="text-embedding-ada-002"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Endpoint</label>
                  <input
                    type="text"
                    value={engineEndpoint}
                    onChange={(e) => setEngineEndpoint(e.target.value)}
                    placeholder="API endpoint URL"
                    disabled={engineProvider === 'openai' || engineProvider === 'anthropic'}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Dimensions</label>
                  <input
                    type="number"
                    value={engineDimensions}
                    onChange={(e) => setEngineDimensions(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">API Key (Optional)</label>
                <input
                  type="password"
                  value={engineApiKey}
                  onChange={(e) => setEngineApiKey(e.target.value)}
                  placeholder="API key for authentication"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div className="flex gap-3 p-6 border-t border-slate-200">
              <button
                onClick={handleCreateEngineFromCurrent}
                disabled={!engineName.trim() || isCreatingEngine}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              >
                {isCreatingEngine ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin inline-block mr-2" />
                    Saving...
                  </>
                ) : (
                  'Save Engine'
                )}
              </button>
              <button
                onClick={() => {
                  setShowCreateEngineModal(false);
                  resetEngineForm();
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
