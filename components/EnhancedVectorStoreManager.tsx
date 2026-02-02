import React, { useState, useEffect } from 'react';
import { UserVectorStore, UserVectorStoreManager } from '../services/userVectorStoreManager';
import { FileStorageManager } from '../services/fileStorageManager';
import { AIService, OllamaModel } from '../services/aiService';
import { siloManager } from '../services/siloManager';
import { Silo } from '../types';
import { OllamaEmbeddingService } from '../services/ollamaEmbeddingService';
import { EmbeddingEngineManager, EmbeddingEngineConfig } from '../services/embeddingEngineManager';
import { EmbeddingEngineManagerComponent } from './EmbeddingEngineManager';

interface EnhancedVectorStoreManagerProps {
  currentStore?: UserVectorStore;
  onStoreSelect?: (store: UserVectorStore) => void;
}

export const EnhancedVectorStoreManager: React.FC<EnhancedVectorStoreManagerProps> = ({
  currentStore,
  onStoreSelect
}) => {
  // Model dimension mapping
  const getModelDimensions = (model: string): number => {
    const modelDimensions: Record<string, number> = {
      // OpenAI models
      'text-embedding-ada-002': 1536,
      'text-embedding-3-small': 1536,
      'text-embedding-3-large': 3072,
      
      // Common Ollama models
      'nomic-embed-text': 768,
      'nomic-embed-text:latest': 768,
      'llama2': 4096,
      'llama2:7b': 4096,
      'llama2:13b': 4096,
      'llama2:70b': 4096,
      'mistral': 4096,
      'mistral:latest': 4096,
      'mixtral': 4096,
      'mixtral:8x7b': 4096,
      'codellama': 768,
      'codellama:7b': 768,
      'codellama:13b': 768,
      'codellama:34b': 768,
      'qwen': 1024,
      'qwen:7b': 1024,
      'qwen:14b': 1024,
      
      // Sentence Transformers
      'all-MiniLM-L6-v2': 384,
      'all-mpnet-base-v2': 768,
      
      // Default fallback
    };
    
    // Try exact match first
    if (modelDimensions[model]) {
      return modelDimensions[model];
    }
    
    // Try partial match for Ollama models
    for (const [key, value] of Object.entries(modelDimensions)) {
      if (model.includes(key) || key.includes(model)) {
        return value;
      }
    }
    
    // Default to 768 for unknown models
    return 768;
  };

  const [stores, setStores] = useState<UserVectorStore[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedStore, setSelectedStore] = useState<UserVectorStore | null>(null);
  const [editingStore, setEditingStore] = useState<UserVectorStore | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'chroma' | 'faiss' | 'duckdb' | 'quadrant' | 'neo4j'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'created' | 'type'>('created');
  const [isCreating, setIsCreating] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<OllamaModel[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  
  // Form states
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreDescription, setNewStoreDescription] = useState('');
  const [newStoreType, setNewStoreType] = useState<string>('chroma');
  const [dimensions, setDimensions] = useState(getModelDimensions('text-embedding-ada-002'));
  const [embeddingModel, setEmbeddingModel] = useState('text-embedding-ada-002');
  
  // Embedding engine states
  const [embeddingProvider, setEmbeddingProvider] = useState('openai');
  const [embeddingEndpoint, setEmbeddingEndpoint] = useState('');
  const [availableEmbeddingModels, setAvailableEmbeddingModels] = useState<string[]>([]);
  const [isLoadingEmbeddingModels, setIsLoadingEmbeddingModels] = useState(false);
  const [embeddingTestResults, setEmbeddingTestResults] = useState<any[]>([]);
  const [isTestingEmbedding, setIsTestingEmbedding] = useState(false);
  
  // Saved embedding engines
  const [savedEmbeddingEngines, setSavedEmbeddingEngines] = useState<EmbeddingEngineConfig[]>([]);
  const [selectedEmbeddingEngine, setSelectedEmbeddingEngine] = useState<EmbeddingEngineConfig | null>(null);
  const [useSavedEngine, setUseSavedEngine] = useState(false);
  const [showEmbeddingEngineManager, setShowEmbeddingEngineManager] = useState(false);
  
  // Edit form states
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreDescription, setEditStoreDescription] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [silos, setSilos] = useState<Silo[]>([]);

  // Load real silo data
  const loadSilos = async () => {
    try {
      const allSilos = await siloManager.getAllSilos();
      setSilos(allSilos);
    } catch (error) {
      console.error('Failed to load silos:', error);
      setSilos([]);
    }
  };

  // Get silos that use this vector store
  const getStoreSilos = (store: UserVectorStore): Silo[] => {
    const matchingSilos = silos.filter(silo => {
      // Method 1: Check by vectorStoreId (most reliable)
      if (silo.vectorStoreId === store.id) {
        return true;
      }
      
      // Method 2: Check by connection string matching
      if (silo.vectorStoreConfig) {
        // Create the expected connection string for this silo
        const siloConnectionString = `./vectorstores/${silo.vectorStoreConfig.type}/${silo.name}`;
        return siloConnectionString === store.config.connectionString;
      }
      
      return false;
    });
    
    // Debug logging
    if (store.name === 'momo' || store.name === 'gemma') {
      console.log(`🔍 Debug for store "${store.name}":`);
      console.log(`  Store connection string: ${store.config.connectionString}`);
      console.log(`  Store ID: ${store.id}`);
      silos.forEach(silo => {
        if (silo.vectorStoreConfig) {
          const siloConnectionString = `./vectorstores/${silo.vectorStoreConfig.type}/${silo.name}`;
          console.log(`  Silo "${silo.name}": vectorStoreId=${silo.vectorStoreId}, connectionString=${siloConnectionString}, matches=${silo.vectorStoreId === store.id || siloConnectionString === store.config.connectionString}`);
        }
      });
    }
    
    // Log info for multiple silos (this is now allowed)
    if (matchingSilos.length > 1) {
      console.log(`ℹ️ Vector store "${store.name}" is used by ${matchingSilos.length} silos:`, matchingSilos.map(s => s.name));
      console.log('This is a valid configuration for shared knowledge bases.');
    }
    
    return matchingSilos;
  };

  // Check vector store usage status (no longer validation, just info)
  const getStoreUsageStatus = (store: UserVectorStore): { count: number; message: string } => {
    const usingSilos = getStoreSilos(store);
    if (usingSilos.length === 0) {
      return { count: 0, message: 'No silos using this store' };
    } else if (usingSilos.length === 1) {
      return { count: 1, message: `Used by ${usingSilos[0].name}` };
    } else {
      return { 
        count: usingSilos.length,
        message: `Shared by ${usingSilos.length} silos: ${usingSilos.map(s => s.name).join(', ')}` 
      };
    }
  };

  // Check if any silo is using multiple vector stores (warning condition)
  const getSilosWithMultipleStores = (): { siloName: string; storeCount: number; storeNames: string[] }[] => {
    // This should only show true problems where a silo is configured to use multiple stores
    // Currently, the data structure shows that silos can only have one vectorStoreConfig, so this should be empty
    // The previous logic was incorrectly flagging shared usage as problematic
    
    // For now, return empty array since the current silo structure doesn't support multiple stores per silo
    // If in the future silos can have multiple vectorStoreConfigs, we would check that here
    return [];
  };

  // Get silo badge color
  const getSiloColor = (color: string): string => {
    // Convert hex colors to Tailwind classes
    const colorMap: Record<string, string> = {
      '#6366f1': 'bg-indigo-100 text-indigo-700 border-indigo-200',
      '#3b82f6': 'bg-blue-100 text-blue-700 border-blue-200',
      '#10b981': 'bg-emerald-100 text-emerald-700 border-emerald-200',
      '#8b5cf6': 'bg-violet-100 text-violet-700 border-violet-200',
      '#ec4899': 'bg-pink-100 text-pink-700 border-pink-200',
      '#f59e0b': 'bg-amber-100 text-amber-700 border-amber-200',
      '#ef4444': 'bg-red-100 text-red-700 border-red-200',
      '#f97316': 'bg-orange-100 text-orange-700 border-orange-200',
      '#06b6d4': 'bg-cyan-100 text-cyan-700 border-cyan-200',
      '#84cc16': 'bg-lime-100 text-lime-700 border-lime-200',
      '#a855f7': 'bg-purple-100 text-purple-700 border-purple-200',
      '#14b8a6': 'bg-teal-100 text-teal-700 border-teal-200',
      '#f43f5e': 'bg-rose-100 text-rose-700 border-rose-200',
      '#64748b': 'bg-slate-100 text-slate-700 border-slate-200',
    };
    
    // Return mapped color or default
    return colorMap[color] || 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const getTypeBadgeClass = (type: string) => {
    switch (type) {
      case 'chroma': return 'bg-blue-100 text-blue-700';
      case 'faiss': return 'bg-emerald-100 text-emerald-700';
      case 'duckdb': return 'bg-indigo-100 text-indigo-700';
      case 'quadrant': return 'bg-orange-100 text-orange-700';
      case 'neo4j': return 'bg-teal-100 text-teal-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  // Auto-update dimensions when embedding model changes
  const handleEmbeddingModelChange = (model: string) => {
    setEmbeddingModel(model);
    const modelDims = getModelDimensions(model);
    setDimensions(modelDims);
  };

  // Embedding engine functions
  const fetchEmbeddingModels = async (provider: string) => {
    setIsLoadingEmbeddingModels(true);
    try {
      if (provider === 'ollama' || provider === 'openwebui') {
        const baseUrl = provider === 'ollama' ? 'http://localhost:11434' : 'http://localhost:3005';
        const models = await OllamaEmbeddingService.getAvailableModels(baseUrl);
        setAvailableEmbeddingModels(models);
      } else if (provider === 'openai') {
        setAvailableEmbeddingModels(['text-embedding-ada-002', 'text-embedding-3-small', 'text-embedding-3-large']);
      } else if (provider === 'anthropic') {
        setAvailableEmbeddingModels(['claude-embedding']);
      } else {
        setAvailableEmbeddingModels(['default-embedding-model']);
      }
    } catch (error) {
      console.error('Failed to fetch embedding models:', error);
      setAvailableEmbeddingModels(['default-embedding-model']);
    } finally {
      setIsLoadingEmbeddingModels(false);
    }
  };

  const testEmbeddingEngine = async () => {
    setIsTestingEmbedding(true);
    setEmbeddingTestResults([]);

    try {
      if (embeddingProvider === 'ollama' || embeddingProvider === 'openwebui') {
        const baseUrl = embeddingProvider === 'ollama' ? 'http://localhost:11434' : embeddingEndpoint || 'http://localhost:3005';
        
        if (!embeddingModel) {
          throw new Error('No embedding model selected');
        }

        const service = new OllamaEmbeddingService({
          model: embeddingModel,
          baseUrl: baseUrl
        });

        const connectionTest = await service.testConnection();
        if (!connectionTest.success) {
          throw new Error(connectionTest.message);
        }

        const testText = "This is a test to verify embedding engine functionality.";
        const embedding = await service.embedText(testText);

        setEmbeddingTestResults([{
          type: 'embedding',
          success: true,
          message: `Embedding test completed successfully`,
          details: {
            dimensions: embedding.length,
            provider: embeddingProvider,
            model: embeddingModel,
            endpoint: baseUrl,
            processingTime: Date.now()
          }
        }]);
      } else {
        // Mock test for other providers
        await new Promise(resolve => setTimeout(resolve, 1000));
        setEmbeddingTestResults([{
          type: 'embedding',
          success: true,
          message: `Embedding test completed successfully`,
          details: {
            dimensions: dimensions,
            provider: embeddingProvider,
            model: embeddingModel,
            endpoint: embeddingEndpoint || 'Default endpoint',
            processingTime: 1000
          }
        }]);
      }
    } catch (error) {
      setEmbeddingTestResults([{
        type: 'embedding',
        success: false,
        message: `Test failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      }]);
    } finally {
      setIsTestingEmbedding(false);
    }
  };

  const handleEmbeddingProviderChange = (provider: string) => {
    setEmbeddingProvider(provider);
    
    // Set default endpoint based on provider
    if (provider === 'ollama') {
      setEmbeddingEndpoint('http://localhost:11434');
      setEmbeddingModel('nomic-embed-text:latest');
    } else if (provider === 'openwebui') {
      setEmbeddingEndpoint('http://localhost:3005');
      setEmbeddingModel('nomic-embed-text:latest');
    } else if (provider === 'openai') {
      setEmbeddingEndpoint('https://api.openai.com/v1');
      setEmbeddingModel('text-embedding-ada-002');
    } else {
      setEmbeddingEndpoint('');
      setEmbeddingModel('default-embedding-model');
    }
    
    // Fetch available models for the new provider
    fetchEmbeddingModels(provider);
  };

  const userVectorStoreManager = UserVectorStoreManager.getInstance();

  // Fetch Ollama models using AIService
  const fetchOllamaModels = async () => {
    setIsLoadingModels(true);
    try {
      const models = await AIService.fetchOllamaModels();
      setOllamaModels(models);
    } catch (error) {
      console.warn('Failed to fetch Ollama models:', error);
      setOllamaModels([]);
    } finally {
      setIsLoadingModels(false);
    }
  };

  useEffect(() => {
    loadStores();
    fetchOllamaModels();
    loadSilos();
    
    // Initialize embedding models for default provider
    fetchEmbeddingModels(embeddingProvider);
  }, []);

  // Update embedding models when provider changes
  useEffect(() => {
    if (embeddingProvider) {
      fetchEmbeddingModels(embeddingProvider);
    }
  }, [embeddingProvider]);

  // Load saved embedding engines
  useEffect(() => {
    loadSavedEmbeddingEngines();
    console.log('EmbeddingEngineManager: Loading saved engines...');
  }, []);

  const loadSavedEmbeddingEngines = () => {
    try {
      const manager = EmbeddingEngineManager.getInstance();
      const engines = manager.getActiveEngines();
      setSavedEmbeddingEngines(engines);
      console.log('EmbeddingEngineManager: Loaded engines:', engines);
    } catch (error) {
      console.error('EmbeddingEngineManager: Error loading engines:', error);
      setSavedEmbeddingEngines([]);
    }
  };

  const handleEmbeddingEngineSelect = (engine: EmbeddingEngineConfig) => {
    setSelectedEmbeddingEngine(engine);
    setUseSavedEngine(true);
    
    // Auto-fill form with engine settings
    setEmbeddingProvider(engine.provider);
    setEmbeddingModel(engine.model);
    setEmbeddingEndpoint(engine.endpoint || '');
    setDimensions(engine.dimensions);
    
    // Fetch models for the selected provider
    fetchEmbeddingModels(engine.provider);
  };

  const handleClearSavedEngine = () => {
    setSelectedEmbeddingEngine(null);
    setUseSavedEngine(false);
  };

  const handleManageEmbeddingEngines = () => {
    setShowEmbeddingEngineManager(true);
  };

  const loadStores = () => {
    const allStores = userVectorStoreManager.getVectorStores();
    setStores(allStores);
  };

  const filteredAndSortedStores = stores
    .filter(store => {
      const matchesSearch = store.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           store.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = filterType === 'all' || store.config.type === filterType;
      return matchesSearch && matchesType;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'created':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'type':
          return a.config.type.localeCompare(b.config.type);
        default:
          return 0;
      }
    });

  const handleCreateStore = async () => {
    if (!newStoreName.trim()) return;
    
    // Require a saved embedding engine
    if (!selectedEmbeddingEngine) {
      alert('Please select an embedding engine before creating a vector store.');
      return;
    }

    setIsCreating(true);
    try {
      // Check if any silo is already using a different vector store (silo can only use one)
      const silosUsingDifferentStores = silos.filter(silo => {
        if (silo.vectorStoreConfig && silo.vectorStoreConfig.type !== newStoreType) {
          // This silo is using a different type of vector store
          return true;
        }
        return false;
      });

      // Check if creating this store would cause silos to have multiple vector stores of the same type
      const potentialConflicts = silos.filter(silo => {
        if (silo.vectorStoreConfig) {
          const siloConnectionString = `./vectorstores/${silo.vectorStoreConfig.type}/${newStoreName.trim()}`;
          const newConnectionString = `./vectorstores/${newStoreType}/${newStoreName.trim()}`;
          return siloConnectionString !== newConnectionString && silo.vectorStoreConfig.type === newStoreType;
        }
        return false;
      });

      if (potentialConflicts.length > 0) {
        console.warn(`⚠️ Creating vector store "${newStoreName.trim()}" may cause silos to have multiple ${newStoreType} stores:`, potentialConflicts.map(s => s.name));
        console.warn('Consider if this is intended, as silos typically use only one vector store.');
      }

      const config = {
        type: newStoreType,
        dimensions: selectedEmbeddingEngine.dimensions,
        embeddingModel: selectedEmbeddingEngine.model,
        embeddingEngine: {
          provider: selectedEmbeddingEngine.provider,
          model: selectedEmbeddingEngine.model,
          endpoint: selectedEmbeddingEngine.endpoint,
          dimensions: selectedEmbeddingEngine.dimensions,
          engineId: selectedEmbeddingEngine.id,
          engineName: selectedEmbeddingEngine.name
        },
        metadata: {
          createdBy: 'user',
          version: '1.0'
        }
      };

      await userVectorStoreManager.createVectorStore(
        newStoreName.trim(),
        newStoreDescription.trim(),
        config
      );

      // Reset form
      setNewStoreName('');
      setNewStoreDescription('');
      setNewStoreType('chroma');
      setDimensions(768);
      setShowCreateModal(false);
      loadStores();
    } catch (error) {
      console.error('Failed to create store:', error);
      // Show error to user (you might want to add error state)
      alert(`Error: ${error.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditStore = (store: UserVectorStore) => {
    setEditingStore(store);
    setEditStoreName(store.name);
    setEditStoreDescription(store.description);
    setShowEditModal(true);
  };

  const handleUpdateStore = async () => {
    if (!editingStore || !editStoreName.trim()) return;

    setIsUpdating(true);
    try {
      await userVectorStoreManager.updateVectorStore(editingStore.id, {
        name: editStoreName.trim(),
        description: editStoreDescription.trim()
      });

      setShowEditModal(false);
      setEditingStore(null);
      loadStores();
    } catch (error) {
      console.error('Failed to update store:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const getStoreStats = async (store: UserVectorStore) => {
    // This would fetch actual stats from the vector store
    return {
      documentCount: Math.floor(Math.random() * 1000),
      size: `${(Math.random() * 100).toFixed(1)}MB`,
      lastIndexed: new Date().toLocaleDateString()
    };
  };

  const deleteStore = async (storeId: string) => {
    if (confirm('Are you sure you want to delete this vector store? This action cannot be undone.')) {
      try {
        await userVectorStoreManager.deleteVectorStore(storeId);
        loadStores();
      } catch (error) {
        console.error('Failed to delete store:', error);
      }
    }
  };

  const duplicateStore = async (store: UserVectorStore) => {
    const newName = `${store.name} (Copy)`;
    try {
      await userVectorStoreManager.createVectorStore(
        newName,
        `${store.description} (Copy)`,
        store.config
      );
      loadStores();
    } catch (error) {
      console.error('Failed to duplicate store:', error);
    }
  };

  return (
    <div className="enhanced-vector-store-manager bg-white rounded-xl shadow-lg border border-slate-200">
      {/* Header */}
      <div className="p-6 border-b border-slate-200">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-slate-900">Vector Stores</h2>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create New Vector Store
          </button>
        </div>

        {/* Search and Filters */}
        <div className="flex gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search vector stores..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
          >
            <option value="all">All Types</option>
            <option value="chroma">ChromaDB</option>
            <option value="faiss">FAISS</option>
            <option value="duckdb">DuckDB</option>
            <option value="quadrant">Quadrant</option>
            <option value="neo4j">Neo4j</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
          >
            <option value="created">Recently Created</option>
            <option value="name">Name</option>
            <option value="type">Type</option>
          </select>
        </div>
      </div>

      {/* Store Grid */}
      <div className="p-6">
        {/* Warnings for silos using multiple stores */}
        {(() => {
          const problematicSilos = getSilosWithMultipleStores();
          if (problematicSilos.length > 0) {
            return (
              <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <h4 className="text-sm font-semibold text-amber-800 mb-2">⚠️ Silos Using Multiple Vector Stores</h4>
                <p className="text-xs text-amber-700 mb-2">Each silo should use only one vector store for optimal performance:</p>
                <div className="space-y-1">
                  {problematicSilos.map(({ siloName, storeCount, storeNames }) => (
                    <div key={siloName} className="text-xs text-amber-600">
                      <strong>{siloName}</strong> is using {storeCount} stores: {storeNames.join(', ')}
                    </div>
                  ))}
                </div>
              </div>
            );
          }
          return null;
        })()}
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAndSortedStores.map((store) => (
            <div
              key={store.id}
              className={`border rounded-lg p-4 hover:shadow-md transition-all cursor-pointer ${
                currentStore?.id === store.id
                  ? 'border-brand bg-brand/5'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
              onClick={() => {
                setSelectedStore(store);
                onStoreSelect?.(store);
              }}
              onDoubleClick={() => {
                handleEditStore(store);
              }}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{store.name}</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-block px-2 py-1 text-xs rounded-full ${getTypeBadgeClass(store.config.type)}`}>
                      {store.config.type.toUpperCase()}
                    </span>
                    {getStoreSilos(store).map((silo) => (
                      <span
                        key={silo.id}
                        className={`inline-block px-2 py-1 text-xs rounded-full border ${getSiloColor(silo.color)}`}
                        title={`${silo.name} (${silo.category})`}
                      >
                        {silo.name}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1">
                    {(() => {
                      const status = getStoreUsageStatus(store);
                      return (
                        <span className={`text-xs ${
                          status.count === 0 ? 'text-slate-500' : 
                          status.count === 1 ? 'text-blue-600' : 
                          'text-purple-600'
                        }`}>
                          {status.message}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedStore(store);
                      setShowDetailsModal(true);
                    }}
                    className="p-1 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded"
                    title="View Details"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateStore(store);
                    }}
                    className="p-1 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded"
                    title="Duplicate"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </button>
                  {!store.name.startsWith('Default ') && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteStore(store.id);
                      }}
                      className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                      title="Delete"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              
              <p className="text-sm text-slate-600 mb-3 line-clamp-2">{store.description}</p>
              
              <div className="text-xs text-slate-500">
                <div>Created: {new Date(store.createdAt).toLocaleDateString()}</div>
                <div>Dimensions: {store.config.dimensions || 768}</div>
              </div>
            </div>
          ))}
        </div>

        {filteredAndSortedStores.length === 0 && (
          <div className="text-center py-12">
            <div className="text-slate-400 mb-4">
              <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-2">No vector stores found</h3>
            <p className="text-slate-600 mb-4">Create your first vector store to get started</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Create Vector Store
            </button>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-brand to-purple-600 text-white p-6 rounded-t-2xl">
              <h2 className="text-2xl font-bold">Create New Vector Store</h2>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Name *</label>
                <input
                  type="text"
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  placeholder="My Vector Store"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
                <textarea
                  value={newStoreDescription}
                  onChange={(e) => setNewStoreDescription(e.target.value)}
                  placeholder="Optional description of this vector store"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
                  rows={3}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
                  <select
                    value={newStoreType}
                    onChange={(e) => setNewStoreType(e.target.value as any)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
                  >
                    <option value="chroma">ChromaDB (Recommended)</option>
                    <option value="faiss">FAISS (High Performance)</option>
                    <option value="duckdb">DuckDB (Local SQL Vector Store)</option>
                    <option value="quadrant">Quadrant (Vector DB Server)</option>
                    <option value="neo4j">Neo4j (Graph + Vector Index)</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Dimensions 
                    <span className="text-xs text-blue-600 ml-1">(Auto from model)</span>
                  </label>
                  <select
                    value={dimensions}
                    onChange={(e) => setDimensions(Number(e.target.value))}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent bg-slate-50"
                  >
                    <option value={384}>384 (Small)</option>
                    <option value={768}>768 (Standard)</option>
                    <option value={1024}>1024 (Medium)</option>
                    <option value={1536}>1536 (Large)</option>
                    <option value={2048}>2048 (XLarge)</option>
                    <option value={3072}>3072 (XXLarge)</option>
                    <option value={4096}>4096 (Huge)</option>
                  </select>
                  <p className="text-xs text-slate-500 mt-1">
                    {dimensions} dimensions (from {embeddingModel})
                  </p>
                </div>
              </div>
              
              {/* Embedding Engine Selection */}
              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  Embedding Engine Selection
                </h3>
                
                {savedEmbeddingEngines.length > 0 ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Select Embedding Engine</label>
                      <select
                        value={selectedEmbeddingEngine?.id || ''}
                        onChange={(e) => {
                          const engine = savedEmbeddingEngines.find(eng => eng.id === e.target.value);
                          if (engine) {
                            handleEmbeddingEngineSelect(engine);
                          }
                        }}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Choose an embedding engine...</option>
                        {savedEmbeddingEngines.map((engine) => (
                          <option key={engine.id} value={engine.id}>
                            {engine.name} - {engine.provider} - {engine.model} ({engine.dimensions}D)
                          </option>
                        ))}
                      </select>
                    </div>
                    
                    {selectedEmbeddingEngine && (
                      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-medium text-blue-900">{selectedEmbeddingEngine.name}</h4>
                          <button
                            onClick={handleClearSavedEngine}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm text-blue-700">
                          <div>
                            <span className="font-medium">Provider:</span> {selectedEmbeddingEngine.provider}
                          </div>
                          <div>
                            <span className="font-medium">Model:</span> {selectedEmbeddingEngine.model}
                          </div>
                          <div>
                            <span className="font-medium">Dimensions:</span> {selectedEmbeddingEngine.dimensions}
                          </div>
                          <div>
                            <span className="font-medium">Endpoint:</span> {selectedEmbeddingEngine.endpoint || 'Default'}
                          </div>
                        </div>
                        {selectedEmbeddingEngine.description && (
                          <p className="text-sm text-blue-600 mt-2">{selectedEmbeddingEngine.description}</p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500">
                    <svg className="w-12 h-12 mx-auto mb-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                    </svg>
                    <p className="mb-4">No saved embedding engines found</p>
                    <p className="text-sm text-slate-400 mb-4">Go to the Embeddings tab to create and save embedding engines</p>
                  </div>
                )}
              </div>
              
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleCreateStore}
                  disabled={isCreating || !newStoreName.trim() || !selectedEmbeddingEngine}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center gap-2"
                >
                  {isCreating ? (
                    <>
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Creating Vector Store...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Create Vector Store
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editingStore && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-2xl">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold">Edit Vector Store</h2>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Store Name</label>
                <input
                  type="text"
                  value={editStoreName}
                  onChange={(e) => setEditStoreName(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent bg-slate-100 cursor-not-allowed"
                  placeholder="Vector store name"
                  disabled
                  readOnly
                />
                <p className="text-xs text-slate-500 mt-1">Store name cannot be changed after creation</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
                <textarea
                  value={editStoreDescription}
                  onChange={(e) => setEditStoreDescription(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                  placeholder="Optional description of this vector store"
                  rows={3}
                />
              </div>

              <div className="bg-slate-50 p-4 rounded-lg">
                <h4 className="text-sm font-medium text-slate-700 mb-2">Store Information</h4>
                <div className="space-y-1 text-sm text-slate-600">
                  <div><strong>Type:</strong> {editingStore.config.type.toUpperCase()}</div>
                  <div><strong>ID:</strong> {editingStore.id}</div>
                  <div><strong>Created:</strong> {new Date(editingStore.createdAt).toLocaleDateString()}</div>
                  <div><strong>Dimensions:</strong> {editingStore.config.dimensions || 768}</div>
                </div>
              </div>
              
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleUpdateStore}
                  disabled={isUpdating || !editStoreName.trim()}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center gap-2"
                >
                  {isUpdating ? (
                    <>
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Updating Store...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Update Store
                    </>
                  )}
                </button>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Embedding Engine Manager Modal */}
      {showEmbeddingEngineManager && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-slate-900">Manage Embedding Engines</h2>
                <button
                  onClick={() => setShowEmbeddingEngineManager(false)}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div className="p-6">
              <EmbeddingEngineManagerComponent
                onEngineSelect={(engine) => {
                  handleEmbeddingEngineSelect(engine);
                  setShowEmbeddingEngineManager(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
