import React, { useState, useEffect, useCallback } from 'react';
import { VectorStoreManager, VECTOR_STORES, DEFAULT_CONFIGS } from '../services/vectorStoreManager';
import { VectorStoreConfig, VectorStoreType } from '../types';

interface VectorStoreSelectorProps {
  onConfigChange: (config: VectorStoreConfig) => void;
  currentConfig?: VectorStoreConfig;
}

export const VectorStoreSelector: React.FC<VectorStoreSelectorProps> = ({ 
  onConfigChange, 
  currentConfig = DEFAULT_CONFIGS.indexeddb 
}) => {
  const [selectedType, setSelectedType] = useState<VectorStoreType>(currentConfig.type);
  const [config, setConfig] = useState<VectorStoreConfig>(currentConfig);
  const [stats, setStats] = useState<{ count: number; size: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const vectorStore = VECTOR_STORES[selectedType];

  useEffect(() => {
    setConfig(prev => ({ ...prev, type: selectedType }));
  }, [selectedType]);

  useEffect(() => {
    onConfigChange(config);
  }, [config]);

  const loadStats = async () => {
    setIsLoading(true);
    try {
      const manager = new VectorStoreManager(config);
      const storeStats = await manager.getStats();
      setStats(storeStats);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, [config.type]);

  const handleConfigChange = (field: keyof VectorStoreConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const resetToDefaults = () => {
    setConfig(DEFAULT_CONFIGS[selectedType]);
  };

  const testConnection = async () => {
    setIsLoading(true);
    try {
      const manager = new VectorStoreManager(config);
      const testStats = await manager.getStats();
      alert(`Connection successful! Found ${testStats.count} documents (${testStats.size})`);
    } catch (error) {
      alert(`Connection failed: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-6 bg-white rounded-2xl shadow-lg">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">Vector Database Configuration</h2>
        <div className="flex items-center gap-2">
          {stats && (
            <div className="text-sm text-slate-600">
              <span className="font-semibold">{stats.count}</span> documents ({stats.size})
            </div>
          )}
          <button
            onClick={loadStats}
            disabled={isLoading}
            className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm text-slate-700 transition-colors"
          >
            {isLoading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Vector Store Selection */}
      <div className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">Select Vector Database</label>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(VECTOR_STORES).map(([type, store]) => (
            <div
              key={type}
              onClick={() => setSelectedType(type as VectorStoreType)}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                selectedType === type
                  ? 'border-brand bg-brand/5 shadow-md'
                  : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-slate-800">{store.name}</h3>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                  store.pricing === 'free' ? 'bg-green-100 text-green-700' :
                  store.pricing === 'freemium' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {store.pricing}
                </span>
              </div>
              
              <p className="text-sm text-slate-600 mb-3">{store.description}</p>
              
              <div className="flex flex-wrap gap-1 mb-2">
                {store.features.slice(0, 3).map((feature, index) => (
                  <span key={index} className="px-2 py-1 bg-slate-100 text-xs text-slate-600 rounded">
                    {feature}
                  </span>
                ))}
                {store.features.length > 3 && (
                  <span className="px-2 py-1 bg-slate-100 text-xs text-slate-600 rounded">
                    +{store.features.length - 3} more
                  </span>
                )}
              </div>
              
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${
                    store.deployment === 'local' ? 'bg-blue-500' :
                    store.deployment === 'cloud' ? 'bg-purple-500' :
                    'bg-green-500'
                  }`}></span>
                  {store.deployment}
                </span>
                <span className="flex items-center gap-1">
                  {store.browserCompatible ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-green-500"></span>
                      Browser
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                      Server
                    </>
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Configuration */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-800">Configuration</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm text-slate-700 transition-colors"
            >
              {showAdvanced ? 'Simple' : 'Advanced'}
            </button>
            <button
              onClick={resetToDefaults}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm text-slate-700 transition-colors"
            >
              Reset to Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Basic Configuration */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Dimensions</label>
              <input
                type="number"
                value={config.dimensions || 768}
                onChange={(e) => handleConfigChange('dimensions', parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                placeholder="768"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Distance Metric</label>
              <select
                value={config.distanceMetric || 'cosine'}
                onChange={(e) => handleConfigChange('distanceMetric', e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="cosine">Cosine Similarity</option>
                <option value="euclidean">Euclidean Distance</option>
                <option value="dotproduct">Dot Product</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Batch Size</label>
              <input
                type="number"
                value={config.batchSize || 100}
                onChange={(e) => handleConfigChange('batchSize', parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                placeholder="100"
              />
            </div>
          </div>

          {/* Advanced Configuration */}
          {showAdvanced && (
            <div className="space-y-4">
              {selectedType !== 'indexeddb' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Connection String</label>
                    <input
                      type="text"
                      value={config.connectionString || ''}
                      onChange={(e) => handleConfigChange('connectionString', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                      placeholder="http://localhost:8000"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">API Key</label>
                    <input
                      type="password"
                      value={config.apiKey || ''}
                      onChange={(e) => handleConfigChange('apiKey', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                      placeholder="Enter API key"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Index Name</label>
                    <input
                      type="text"
                      value={config.indexName || ''}
                      onChange={(e) => handleConfigChange('indexName', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                      placeholder="cio-knowledge"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="local"
                  checked={config.local || false}
                  onChange={(e) => handleConfigChange('local', e.target.checked)}
                  className="mr-2"
                />
                <label htmlFor="local" className="text-sm text-slate-700">Run locally</label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <div className="text-sm text-slate-600">
          <strong>Selected:</strong> {vectorStore.name} ({vectorStore.deployment})
        </div>
        <div className="flex items-center gap-2">
          {selectedType !== 'indexeddb' && (
            <button
              onClick={testConnection}
              disabled={isLoading}
              className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand/90 transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Testing...' : 'Test Connection'}
            </button>
          )}
          <button
            onClick={loadStats}
            disabled={isLoading}
            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Loading...' : 'Get Stats'}
          </button>
        </div>
      </div>

      {/* Setup Instructions */}
      {selectedType !== 'indexeddb' && (
        <div className="mt-6 p-4 bg-blue-50 rounded-xl">
          <h4 className="font-semibold text-blue-800 mb-2">Setup Instructions for {vectorStore.name}</h4>
          <div className="text-sm text-blue-700 space-y-1">
            {selectedType === 'chroma' && (
              <>
                <p>1. Install ChromaDB: <code className="bg-blue-100 px-1 rounded">pip install chromadb</code></p>
                <p>2. Start server: <code className="bg-blue-100 px-1 rounded">chroma run --host localhost --port 8000</code></p>
                <p>3. Configure connection string above</p>
              </>
            )}
            {selectedType === 'pinecone' && (
              <>
                <p>1. Sign up at <a href="https://pinecone.io" target="_blank" className="underline">Pinecone.io</a></p>
                <p>2. Create an index and get API key</p>
                <p>3. Enter API key and index name above</p>
              </>
            )}
            {selectedType === 'qdrant' && (
              <>
                <p>1. Install Qdrant: <code className="bg-blue-100 px-1 rounded">docker run -p 6333:6333 qdrant/qdrant</code></p>
                <p>2. Configure connection string above</p>
                <p>3. Optional: Create collection</p>
              </>
            )}
            {selectedType === 'weaviate' && (
              <>
                <p>1. Run Weaviate: <code className="bg-blue-100 px-1 rounded">docker-compose up -d</code></p>
                <p>2. Configure connection string above</p>
                <p>3. Set up schema if needed</p>
              </>
            )}
            {selectedType === 'supabase' && (
              <>
                <p>1. Create Supabase project</p>
                <p>2. Enable pgvector extension</p>
                <p>3. Get connection string and API key</p>
              </>
            )}
            {selectedType === 'redis' && (
              <>
                <p>1. Install Redis Stack: <code className="bg-blue-100 px-1 rounded">docker run --name redis-stack -p 6379:6379 redis/redis-stack-server</code></p>
                <p>2. Configure connection string above</p>
                <p>3. Redis Stack includes vector search</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
