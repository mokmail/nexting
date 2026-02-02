import React, { useState, useEffect } from 'react';
import { SourceType, SourceConfiguration, IndexingStats, UserVectorStore, IndexingJob } from '../types';
import { SOURCE_ICONS } from '../constants';
import { sourceDocumentIndexer, SourceIndexingResult } from '../services/sourceDocumentIndexer';
import { userVectorStoreManager } from '../services/userVectorStoreManager';
import { globalConfigService } from '../services/globalConfigService';
import { 
  Database, 
  Zap, 
  Building, 
  FileText, 
  Github, 
  MessageSquare, 
  Globe, 
  File, 
  FolderOpen, 
  Upload, 
  CheckCircle, 
  XCircle, 
  Loader2,
  Search,
  BarChart3,
  Settings,
  Play,
  Pause,
  RotateCcw
} from 'lucide-react';

interface EnhancedSourcesPanelProps {
  enabledSources: SourceType[];
  setEnabledSources: (sources: SourceType[]) => void;
  userPrefs?: any;
}

const DEFAULT_CONFIGS: Record<SourceType, SourceConfiguration> = {
  SharePoint: { 
    sourceType: 'SharePoint', 
    endpoint: 'https://cio.sharepoint.com', 
    authToken: '', 
    syncFrequency: 'daily', 
    indexingDepth: 3, 
    isEmbeddingEnabled: true 
  },
  Confluence: { 
    sourceType: 'Confluence', 
    endpoint: 'https://cio.atlassian.net/wiki', 
    authToken: '', 
    syncFrequency: 'hourly', 
    indexingDepth: 5, 
    isEmbeddingEnabled: true 
  },
  GitHub: { 
    sourceType: 'GitHub', 
    endpoint: 'https://api.github.com', 
    authToken: '', 
    syncFrequency: 'manual', 
    indexingDepth: 2,
    githubOwner: '',
    githubRepos: [],
    isEmbeddingEnabled: true
  },
  Slack: { 
    sourceType: 'Slack', 
    endpoint: 'https://slack.com/api', 
    authToken: '', 
    syncFrequency: 'hourly', 
    indexingDepth: 1, 
    isEmbeddingEnabled: false 
  },
  InternalWiki: { 
    sourceType: 'InternalWiki', 
    endpoint: 'https://wiki.internal.cio', 
    authToken: '', 
    syncFrequency: 'daily', 
    indexingDepth: 10, 
    isEmbeddingEnabled: true 
  },
  PDF: { 
    sourceType: 'PDF', 
    endpoint: 's3://cio-docs/archives', 
    authToken: '', 
    syncFrequency: 'weekly', 
    indexingDepth: 1, 
    isEmbeddingEnabled: true 
  },
  LocalFiles: { 
    sourceType: 'LocalFiles', 
    endpoint: '', 
    authToken: '', 
    syncFrequency: 'manual', 
    indexingDepth: 1, 
    isEmbeddingEnabled: true 
  }
};

export const EnhancedSourcesPanel: React.FC<EnhancedSourcesPanelProps> = ({ 
  enabledSources, 
  setEnabledSources, 
  userPrefs 
}) => {
  const [sourceConfigs, setSourceConfigs] = useState<Record<SourceType, SourceConfiguration>>(DEFAULT_CONFIGS);
  const [indexingJobs, setIndexingJobs] = useState<Record<SourceType, IndexingJob>>({} as any);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [sourceStats, setSourceStats] = useState<any>({});
  const [activeTab, setActiveTab] = useState<'sources' | 'search' | 'stats'>('sources');
  const [selectedSilo, setSelectedSilo] = useState<UserVectorStore | null>(null);

  useEffect(() => {
    loadSourceConfigs();
    loadSourceStats();
    loadSelectedSilo();
  }, []);

  const loadSourceConfigs = async () => {
    try {
      // For now, use default configs. In a real implementation, this would load from storage
      const configs = DEFAULT_CONFIGS;
      setSourceConfigs(configs);
    } catch (error) {
      console.error('Failed to load source configs:', error);
    }
  };

  const loadSourceStats = async () => {
    if (!sourceDocumentIndexer) return;
    
    try {
      const stats = await sourceDocumentIndexer.getSourceStatistics(enabledSources);
      setSourceStats(stats);
    } catch (error) {
      console.error('Failed to load source stats:', error);
    }
  };

  const loadSelectedSilo = () => {
    const stores = userVectorStoreManager.getVectorStores();
    const activeStore = stores.find(s => s.isActive);
    setSelectedSilo(activeStore || null);
  };

  const handleSourceToggle = (sourceType: SourceType) => {
    const newEnabledSources = enabledSources.includes(sourceType)
      ? enabledSources.filter(s => s !== sourceType)
      : [...enabledSources, sourceType];
    
    setEnabledSources(newEnabledSources);
  };

  const handleConfigChange = (sourceType: SourceType, field: keyof SourceConfiguration, value: any) => {
    setSourceConfigs(prev => ({
      ...prev,
      [sourceType]: {
        ...prev[sourceType],
        [field]: value
      }
    }));
  };

  const startIndexing = async (sourceType: SourceType) => {
    if (!sourceDocumentIndexer) {
      alert('Source document indexer not initialized');
      return;
    }

    const config = sourceConfigs[sourceType];
    
    // Set initial indexing job state
    setIndexingJobs(prev => ({
      ...prev,
      [sourceType]: {
        sourceType,
        step: 'Fetching',
        progress: 0,
        message: 'Starting indexing...',
        startTime: Date.now(),
        elapsedTime: 0
      }
    }));

    try {
      const result = await sourceDocumentIndexer.indexSourceDocuments(config, selectedSilo?.id);
      
      // Update final job state
      setIndexingJobs(prev => ({
        ...prev,
        [sourceType]: {
          sourceType,
          step: result.success ? 'Completed' : 'Error',
          progress: 100,
          message: result.success ? 'Indexing completed successfully' : `Indexing failed: ${result.errors.join(', ')}`,
          stats: result.stats,
          startTime: Date.now(),
          elapsedTime: result.stats.timeTakenMs
        }
      }));

      // Reload stats
      await loadSourceStats();
      
    } catch (error) {
      setIndexingJobs(prev => ({
        ...prev,
        [sourceType]: {
          sourceType,
          step: 'Error',
          progress: 0,
          message: `Indexing failed: ${error.message}`,
          startTime: Date.now(),
          elapsedTime: 0
        }
      }));
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || !sourceDocumentIndexer) {
      return;
    }

    setIsSearching(true);
    try {
      const results = await sourceDocumentIndexer.searchSourceDocuments(
        searchQuery, 
        enabledSources, 
        true
      );
      setSearchResults(results);
    } catch (error) {
      console.error('Search failed:', error);
      alert(`Search failed: ${error.message}`);
    } finally {
      setIsSearching(false);
    }
  };

  const handleOpenSourceFile = async (documentId: string) => {
    if (!sourceDocumentIndexer) return;

    try {
      const reference = await sourceDocumentIndexer.getSourceFileReference(documentId);
      if (reference && reference.exists) {
        // In a real implementation, this would open the file
        alert(`Would open ${reference.sourceType} file: ${reference.sourceUrl}`);
      } else {
        alert('Source file not found or has been moved');
      }
    } catch (error) {
      console.error('Failed to open source file:', error);
      alert(`Failed to open file: ${error.message}`);
    }
  };

  const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const getStatusIcon = (step: string) => {
    switch (step) {
      case 'Completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'Error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'Fetching':
      case 'Processing':
      case 'Vectorizing':
      case 'Storing':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Database className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-900">Enhanced Document Sources</h2>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Database className="w-4 h-4" />
          <span>Integrated Indexing & Embedding</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 mb-6 bg-slate-100 p-1 rounded-lg">
        {[
          { id: 'sources', label: 'Sources', icon: <FolderOpen className="w-4 h-4" /> },
          { id: 'search', label: 'Search', icon: <Search className="w-4 h-4" /> },
          { id: 'stats', label: 'Statistics', icon: <BarChart3 className="w-4 h-4" /> }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sources Tab */}
      {activeTab === 'sources' && (
        <div className="space-y-6">
          {/* Source Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(DEFAULT_CONFIGS).map(([sourceType, defaultConfig]) => {
              const config = sourceConfigs[sourceType as SourceType];
              const isEnabled = enabledSources.includes(sourceType as SourceType);
              const job = indexingJobs[sourceType as SourceType];
              const stats = sourceStats[sourceType as SourceType];

              return (
                <div
                  key={sourceType}
                  className={`border rounded-xl p-4 transition-all ${
                    isEnabled 
                      ? 'border-blue-200 bg-blue-50' 
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-white text-sm">
                        {SOURCE_ICONS[sourceType as SourceType]}
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900">{sourceType}</h3>
                        <p className="text-xs text-slate-500">{defaultConfig.endpoint || 'Local'}</p>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => handleSourceToggle(sourceType as SourceType)}
                      className={`p-2 rounded-lg transition-colors ${
                        isEnabled 
                          ? 'bg-blue-500 text-white' 
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {isEnabled ? <CheckCircle className="w-4 h-4" /> : <Database className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Configuration */}
                  {isEnabled && (
                    <div className="space-y-3 mb-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Endpoint</label>
                        <input
                          type="text"
                          value={config.endpoint}
                          onChange={(e) => handleConfigChange(sourceType as SourceType, 'endpoint', e.target.value)}
                          className="w-full px-2 py-1 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500"
                          placeholder="Enter endpoint URL"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`embed-${sourceType}`}
                          checked={config.isEmbeddingEnabled}
                          onChange={(e) => handleConfigChange(sourceType as SourceType, 'isEmbeddingEnabled', e.target.checked)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <label htmlFor={`embed-${sourceType}`} className="text-xs text-slate-700">
                          Enable Embeddings
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Indexing Status */}
                  {job && (
                    <div className="mb-4 p-3 bg-slate-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(job.step)}
                          <span className="text-xs font-medium text-slate-700">{job.step}</span>
                        </div>
                        {job.elapsedTime && (
                          <span className="text-xs text-slate-500">{formatDuration(job.elapsedTime)}</span>
                        )}
                      </div>
                      
                      {job.progress > 0 && (
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mb-2">
                          <div
                            className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${job.progress}%` }}
                          ></div>
                        </div>
                      )}
                      
                      <p className="text-xs text-slate-600">{job.message}</p>
                    </div>
                  )}

                  {/* Statistics */}
                  {stats && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white p-2 rounded border border-slate-200">
                        <p className="text-slate-500">Documents</p>
                        <p className="font-semibold text-slate-900">{stats.totalDocuments}</p>
                      </div>
                      <div className="bg-white p-2 rounded border border-slate-200">
                        <p className="text-slate-500">Indexed</p>
                        <p className="font-semibold text-slate-900">{stats.indexedDocuments}</p>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  {isEnabled && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => startIndexing(sourceType as SourceType)}
                        disabled={job && (job.step === 'Fetching' || job.step === 'Processing')}
                        className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-blue-500 text-white text-xs rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                      >
                        {job && (job.step === 'Fetching' || job.step === 'Processing') ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            Index
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected Silo Info */}
          {selectedSilo && (
            <div className="mt-6 p-4 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Database className="w-4 h-4 text-slate-600" />
                <h3 className="font-medium text-slate-900">Target Vector Store</h3>
              </div>
              <p className="text-sm text-slate-700">{selectedSilo.name}</p>
              <p className="text-xs text-slate-500">{selectedSilo.description}</p>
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
              placeholder="Search across all enabled sources..."
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleSearch}
              disabled={!searchQuery.trim() || isSearching}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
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

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-medium text-slate-900">Results ({searchResults.length})</h3>
              {searchResults.map((result) => (
                <div key={result.id} className="p-4 bg-white border border-slate-200 rounded-lg hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-slate-900">{result.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          {result.sourceType}
                        </span>
                        <span className="text-xs text-slate-500">{result.department}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleOpenSourceFile(result.id)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Open Source
                    </button>
                  </div>
                  <p className="text-sm text-slate-600 line-clamp-2">{result.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Statistics Tab */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <h3 className="font-medium text-slate-900">Source Statistics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(sourceStats).map(([sourceType, stats]: [string, any]) => (
              <div key={sourceType} className="p-4 bg-white border border-slate-200 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-white text-sm">
                    {SOURCE_ICONS[sourceType as SourceType]}
                  </div>
                  <h4 className="font-medium text-slate-900">{sourceType}</h4>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Total Documents:</span>
                    <span className="font-medium text-slate-900">{stats.totalDocuments}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Indexed:</span>
                    <span className="font-medium text-slate-900">{stats.indexedDocuments}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Embedded:</span>
                    <span className="font-medium text-slate-900">{stats.embeddedDocuments}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Total Size:</span>
                    <span className="font-medium text-slate-900">{(stats.totalSize / 1024 / 1024).toFixed(1)} MB</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
