import React, { useState, useEffect } from 'react';
import { DocumentLoader, DocumentLoaderConfig } from '../engines/documentLoader';
import { EmbeddingEngine, EmbeddingEngineConfig, EmbeddingEngineFactory } from '../engines/embeddingEngine';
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
  TestTube
} from 'lucide-react';

interface EngineConfigurationProps {
  onSave?: (config: { loader: DocumentLoaderConfig; embedding: EmbeddingEngineConfig }) => void;
  initialConfig?: { loader: DocumentLoaderConfig; embedding: EmbeddingEngineConfig };
}

export const EngineConfiguration: React.FC<EngineConfigurationProps> = ({ 
  onSave, 
  initialConfig 
}) => {
  const [activeTab, setActiveTab] = useState<'loader' | 'embedding'>('loader');
  const [loaderConfig, setLoaderConfig] = useState<DocumentLoaderConfig>(
    initialConfig?.loader || {}
  );
  const [embeddingConfig, setEmbeddingConfig] = useState<EmbeddingEngineConfig>(
    initialConfig?.embedding || {}
  );
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    if (initialConfig) {
      setLoaderConfig(initialConfig.loader || {});
      setEmbeddingConfig(initialConfig.embedding || {});
    }
  }, [initialConfig]);

  const handleSave = () => {
    if (onSave) {
      onSave({ loader: loaderConfig, embedding: embeddingConfig });
    }
  };

  const handleTestLoader = async () => {
    setIsTesting(true);
    setTestResults([]);

    try {
      // Create test document
      const testDocument = {
        id: 'test-doc',
        type: 'file' as const,
        location: '/tmp/test.txt',
        metadata: { test: true }
      };

      // Create test content
      const testContent = 'This is a test document for the document loader. It contains multiple sentences to test the chunking functionality and ensure the loader is working correctly.';

      // Create a temporary test file
      const fs = await import('fs');
      await fs.promises.writeFile('/tmp/test.txt', testContent);

      // Test the loader
      const loader = new DocumentLoader(loaderConfig);
      const result = await loader.loadDocument(testDocument);

      setTestResults([{
        type: 'loader',
        success: result.success,
        message: result.success 
          ? `Successfully loaded ${result.chunks.length} chunks in ${result.processingTime}ms` 
          : `Failed: ${result.errors.join(', ')}`,
        details: {
          chunks: result.chunks.length,
          processingTime: result.processingTime,
          errors: result.errors
        }
      }]);

      // Clean up
      await fs.promises.unlink('/tmp/test.txt');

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
      // Create test embedding engine
      const engine = EmbeddingEngineFactory.create(embeddingConfig.modelType || 'local', embeddingConfig);

      // Test embedding
      const testText = 'This is a test text for embedding generation.';
      const mockChunk = {
        id: 'test-chunk',
        content: testText,
        metadata: {
          chunkIndex: 0,
          totalChunks: 1,
          startPosition: 0,
          endPosition: testText.length,
          wordCount: testText.split(/\s+/).length,
          lineCount: 1,
          extractedAt: new Date()
        },
        source: {
          id: 'test-source',
          type: 'file' as const,
          location: '/tmp/test.txt',
          metadata: {}
        }
      };

      const result = await engine.embed(mockChunk);

      setTestResults([{
        type: 'embedding',
        success: result.success,
        message: result.success 
          ? `Successfully generated ${result.embedding.length}D embedding in ${result.processingTime}ms` 
          : `Failed: ${result.error}`,
        details: {
          dimensions: result.embedding.length,
          processingTime: result.processingTime,
          modelType: result.metadata.modelType,
          modelName: result.metadata.modelName,
          cacheHit: result.metadata.cacheHit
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
                <h4 className="font-medium text-slate-800">File Processing</h4>
                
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
                <h4 className="font-medium text-slate-800">Content Extraction</h4>
                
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
                <h4 className="font-medium text-slate-800">Processing</h4>
                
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
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Embedding Engine Settings</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Model Configuration */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800">Model Configuration</h4>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Engine Type
                  </label>
                  <select
                    value={embeddingConfig.modelType || 'local'}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      modelType: e.target.value as any
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="local">Local</option>
                    <option value="openai">OpenAI</option>
                    <option value="ollama">Ollama</option>
                    <option value="huggingface">Hugging Face</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Model Name
                  </label>
                  <input
                    type="text"
                    value={embeddingConfig.modelName || ''}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      modelName: e.target.value
                    }))}
                    placeholder="e.g., text-embedding-ada-002"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Dimensions
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.dimensions || 1536}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      dimensions: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Max Tokens
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.maxTokens || 8192}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      maxTokens: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* API Configuration */}
              <div className="space-y-4">
                <h4 className="font-medium text-slate-800">API Configuration</h4>
                
                {(embeddingConfig.modelType === 'openai' || embeddingConfig.modelType === 'huggingface') && (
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

                {(embeddingConfig.modelType === 'openai' || embeddingConfig.modelType === 'huggingface') && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Organization ID (optional)
                    </label>
                    <input
                      type="text"
                      value={embeddingConfig.organizationId || ''}
                      onChange={(e) => setEmbeddingConfig(prev => ({
                        ...prev,
                        organizationId: e.target.value
                      }))}
                      placeholder="org-..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                )}

                {embeddingConfig.modelType === 'ollama' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Base URL
                    </label>
                    <input
                      type="text"
                      value={embeddingConfig.baseUrl || 'http://localhost:11434'}
                      onChange={(e) => setEmbeddingConfig(prev => ({
                        ...prev,
                        baseUrl: e.target.value
                      }))}
                      placeholder="http://localhost:11434"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Processing Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Retry Attempts
                  </label>
                  <input
                    type="number"
                    value={embeddingConfig.retryAttempts || 3}
                    onChange={(e) => setEmbeddingConfig(prev => ({
                      ...prev,
                      retryAttempts: parseInt(e.target.value)
                    }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-slate-800">Quality & Caching</h4>
                
                <div className="space-y-3">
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

                  {embeddingConfig.cacheEnabled && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Cache Size
                      </label>
                      <input
                        type="number"
                        value={embeddingConfig.cacheSize || 10000}
                        onChange={(e) => setEmbeddingConfig(prev => ({
                          ...prev,
                          cacheSize: parseInt(e.target.value)
                        }))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Test Button */}
          <div className="flex justify-center">
            <button
              onClick={handleTestEmbedding}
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
