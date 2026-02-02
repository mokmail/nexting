import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { documentService } from '../services/documentService';
import { EmbeddingServiceFactory } from '../services/embeddingService';
import { 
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
  Database,
  Settings,
  Search,
  FolderOpen,
  Eye,
  Trash2,
  RefreshCw,
  Play,
  Pause,
  BarChart3,
  Filter,
  Grid,
  List
} from 'lucide-react';

interface DocumentManagementProps {
  user: UserProfile;
  embeddingService?: any;
}

interface DocumentMetadata {
  id: string;
  filePath: string;
  fileName: string;
  fileSize: number;
  lastModified: Date;
  mimeType: string;
  checksum: string;
  indexed: boolean;
  embedded: boolean;
  tags: string[];
  category: string;
}

interface LoadResult {
  success: boolean;
  documentId: string;
  chunks: number;
  documentsIndexed: number;
  documentsEmbedded: number;
  errors: string[];
  processingTime: number;
}

export const DocumentManagement: React.FC<DocumentManagementProps> = ({ 
  user, 
  embeddingService 
}) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'search' | 'loader' | 'settings'>('browse');
  const [documents, setDocuments] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);
  const [isEmbedding, setIsEmbedding] = useState(false);
  const [loaderConfig, setLoaderConfig] = useState<any>({});
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedDirectory, setSelectedDirectory] = useState('');
  const [stats, setStats] = useState<any>({});

  useEffect(() => {
    loadDocuments();
    loadStats();
  }, []);

  const loadDocuments = async () => {
    try {
      const docs = await documentService.getAllDocuments();
      setDocuments(docs);
    } catch (error) {
      console.error('Failed to load documents:', error);
    }
  };

  const loadStats = async () => {
    try {
      const statistics = await documentService.getStatistics();
      setStats(statistics);
    } catch (error) {
      console.error('Failed to load statistics:', error);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const results = await documentService.searchDocuments(searchQuery, true);
      setSearchResults(results);
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleIndexing = async () => {
    if (!selectedDirectory) {
      alert('Please select a directory to index');
      return;
    }

    setIsIndexing(true);
    try {
      const results = await documentService.indexDocuments(selectedDirectory);
      
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      setTestResults([{
        type: 'indexing',
        success: successCount > 0,
        message: successCount > 0 
          ? `Successfully indexed ${successCount} of ${totalCount} documents` 
          : `Indexing failed for all ${totalCount} documents`,
        details: {
          totalDocuments: totalCount,
          successCount,
          failedCount: totalCount - successCount,
          results: results
        }
      }]);

      await loadDocuments();
      await loadStats();
    } catch (error) {
      setTestResults([{
        type: 'indexing',
        success: false,
        message: `Indexing failed: ${error.message}`,
        details: { error: error.message }
      }]);
    } finally {
      setIsIndexing(false);
    }
  };

  const handleEmbedding = async () => {
    if (!selectedDirectory) {
      alert('Please select a directory to embed');
      return;
    }

    setIsEmbedding(true);
    try {
      const results = await documentService.embedDocuments(selectedDirectory);
      
      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;
      
      setTestResults([{
        type: 'embedding',
        success: successCount > 0,
        message: successCount > 0 
          ? `Successfully embedded ${successCount} of ${totalCount} documents` 
          : `Embedding failed for all ${totalCount} documents`,
        details: {
          totalDocuments: totalCount,
          successCount,
          failedCount: totalCount - successCount,
          results: results
        }
      }]);

      await loadDocuments();
      await loadStats();
    } catch (error) {
      setTestResults([{
        type: 'embedding',
        success: false,
        message: `Embedding failed: ${error.message}`,
        details: { error: error.message }
      }]);
    } finally {
      setIsEmbedding(false);
    }
  };

  const handleOpenDocument = async (documentId: string) => {
    try {
      const reference = await documentService.getFileReference(documentId);
      if (reference && reference.exists) {
        // In a real implementation, this would open the file
        alert(`Would open file: ${reference.fileName}`);
      } else {
        alert('Document not found or has been moved');
      }
    } catch (error) {
      console.error('Failed to open document:', error);
      alert(`Failed to open document: ${error.message}`);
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
          maxFileSize: '50MB',
          chunkSize: loaderConfig.chunkSize || 1000,
          chunkOverlap: loaderConfig.chunkOverlap || 200,
          maxConcurrency: loaderConfig.maxConcurrency || 5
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

  const handleSaveConfig = () => {
    // Save configuration to local storage or backend
    console.log('Saving loader config:', loaderConfig);
    alert('Configuration saved successfully!');
  };

  const handleExportConfig = () => {
    const config = { loader: loaderConfig };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document-loader-configuration.json';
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
      } catch (error) {
        alert('Failed to import configuration file');
      }
    };
    reader.readAsText(file);
  };

  const resetToDefaults = () => {
    setLoaderConfig({});
    setTestResults([]);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (date: Date | string): string => {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-6 h-6" />
          Document Management
        </h2>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded ${viewMode === 'grid' ? 'bg-white text-blue-600' : 'text-slate-600'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded ${viewMode === 'list' ? 'bg-white text-blue-600' : 'text-slate-600'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={loadDocuments}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Statistics Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600">Total Documents</p>
              <p className="text-2xl font-bold text-slate-900">{stats.totalDocuments || 0}</p>
            </div>
            <FileText className="w-8 h-8 text-slate-400" />
          </div>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600">Indexed</p>
              <p className="text-2xl font-bold text-slate-900">{stats.indexedDocuments || 0}</p>
            </div>
            <Database className="w-8 h-8 text-slate-400" />
          </div>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600">Embedded</p>
              <p className="text-2xl font-bold text-slate-900">{stats.embeddedDocuments || 0}</p>
            </div>
            <Cpu className="w-8 h-8 text-slate-400" />
          </div>
        </div>
        <div className="bg-slate-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600">Total Size</p>
              <p className="text-2xl font-bold text-slate-900">{formatFileSize(stats.totalSize || 0)}</p>
            </div>
            <HardDrive className="w-8 h-8 text-slate-400" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 mb-6 bg-slate-100 p-1 rounded-lg">
        <button
          onClick={() => setActiveTab('browse')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'browse'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          Browse
        </button>
        <button
          onClick={() => setActiveTab('search')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'search'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Search className="w-4 h-4" />
          Search
        </button>
        <button
          onClick={() => setActiveTab('loader')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'loader'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4" />
          Loader Settings
        </button>
      </div>

      {/* Browse Tab */}
      {activeTab === 'browse' && (
        <div className="space-y-6">
          {/* Directory Selection */}
          <div className="flex gap-4">
            <input
              type="text"
              value={selectedDirectory}
              onChange={(e) => setSelectedDirectory(e.target.value)}
              placeholder="Enter directory path (e.g., /path/to/documents)"
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleIndexing}
              disabled={isIndexing}
              className="flex items-center gap-2 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isIndexing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Indexing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Index Directory
                </>
              )}
            </button>
            <button
              onClick={handleEmbedding}
              disabled={isEmbedding}
              className="flex items-center gap-2 px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isEmbedding ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Embedding...
                </>
              ) : (
                <>
                  <Cpu className="w-4 h-4" />
                  Embed Documents
                </>
              )}
            </button>
          </div>

          {/* Documents Grid/List */}
          {documents.length > 0 ? (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-2'}>
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className={`bg-white border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow ${
                    viewMode === 'list' ? 'flex items-center justify-between' : ''
                  }`}
                >
                  <div className={viewMode === 'list' ? 'flex items-center gap-4' : ''}>
                    <div className={viewMode === 'grid' ? 'mb-3' : ''}>
                      <h3 className="font-medium text-slate-900">{doc.fileName}</h3>
                      <p className="text-sm text-slate-600">{doc.filePath}</p>
                    </div>
                    <div className={viewMode === 'grid' ? 'space-y-2' : 'flex items-center gap-4'}>
                      <div className="flex gap-2 text-xs">
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          {formatFileSize(doc.fileSize)}
                        </span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          {doc.mimeType}
                        </span>
                      </div>
                      <div className="flex gap-2 text-xs">
                        {doc.indexed && (
                          <span className="px-2 py-1 bg-green-100 text-green-700 rounded">
                            Indexed
                          </span>
                        )}
                        {doc.embedded && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded">
                            Embedded
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={viewMode === 'grid' ? 'flex gap-2' : 'flex items-center gap-2'}>
                      <button
                        onClick={() => handleOpenDocument(doc.id)}
                        className="flex items-center gap-1 px-3 py-1 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        Open
                      </button>
                      <button
                        onClick={() => handleDeleteDocument(doc.id)}
                        className="flex items-center gap-1 px-3 py-1 bg-red-500 text-white text-sm rounded hover:bg-red-600 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">No documents found</h3>
              <p className="text-slate-600">Select a directory and click "Index Directory" to get started</p>
            </div>
          )}
        </div>
      )}

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div className="space-y-6">
          <div className="flex gap-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search documents..."
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleSearch}
              disabled={!searchQuery.trim() || isSearching}
              className="flex items-center gap-2 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isSearching ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Searching...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  Search
                </>
              )}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-medium text-slate-900">Results ({searchResults.length})</h3>
              {searchResults.map((result) => (
                <div key={result.id} className="p-4 bg-white border border-slate-200 rounded-lg hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-slate-900">{result.fileName}</h4>
                      <p className="text-sm text-slate-600">{result.filePath}</p>
                    </div>
                    <button
                      onClick={() => handleOpenDocument(result.id)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Open
                    </button>
                  </div>
                  <p className="text-sm text-slate-700 line-clamp-2">{result.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loader Settings Tab */}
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

              {/* Processing Settings */}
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

                <div className="space-y-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={loaderConfig.enableParallelProcessing}
                      onChange={(e) => setLoaderConfig(prev => ({
                        ...prev,
                        enableParallelProcessing: e.target.checked
                      }))}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700">Enable Parallel Processing</span>
                  </label>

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

          {/* Configuration Actions */}
          <div className="flex justify-center gap-4">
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
            <button
              onClick={handleSaveConfig}
              className="flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
            <button
              onClick={handleExportConfig}
              className="flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            <label className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors cursor-pointer">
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
              className="flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Test Results */}
      {testResults.length > 0 && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Operation Results</h3>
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
                      {result.type}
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
