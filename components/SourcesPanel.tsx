import React, { useState, useEffect, useRef } from 'react';
import { SourceType, SourceConfiguration, IndexingJob, Silo, IndexingStats, UserVectorStore } from '../types';
import { SOURCE_ICONS } from '../constants';
import { runIndexingJob } from '../services/indexer';
import { dbService } from '../services/localDb';
import { IndexingStatsDisplay } from './IndexingStatsDisplay';
import { AnimatedIndexingDisplay } from './AnimatedIndexingDisplay';
import { userVectorStoreManager } from '../services/userVectorStoreManager';
import { SourceVectorStoreSelector } from './SourceVectorStoreSelector';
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
  GitBranch,
  BookOpen
} from 'lucide-react';

interface SourcesPanelProps {
  enabledSources: SourceType[];
  setEnabledSources: (sources: SourceType[]) => void;
  userPrefs?: any;
}

const DEFAULT_CONFIGS: Record<SourceType, SourceConfiguration> = {
  SharePoint: { sourceType: 'SharePoint', endpoint: 'https://cio.sharepoint.com', authToken: '', syncFrequency: 'daily', indexingDepth: 3, isEmbeddingEnabled: true },
  Confluence: { sourceType: 'Confluence', endpoint: 'https://cio.atlassian.net/wiki', authToken: '', syncFrequency: 'hourly', indexingDepth: 5, isEmbeddingEnabled: true },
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
  GitLab: {
    sourceType: 'GitLab',
    endpoint: 'https://gitlab.com/api/v4',
    authToken: '',
    syncFrequency: 'manual',
    indexingDepth: 2,
    gitlabHost: '',
    gitlabGroup: '',
    gitlabProjects: [],
    isEmbeddingEnabled: true
  },
  Slack: { sourceType: 'Slack', endpoint: 'https://slack.com/api', authToken: '', syncFrequency: 'hourly', indexingDepth: 1, isEmbeddingEnabled: false },
  InternalWiki: { sourceType: 'InternalWiki', endpoint: 'https://wiki.internal.cio', authToken: '', syncFrequency: 'daily', indexingDepth: 10, isEmbeddingEnabled: true },
  DokuServer: {
    sourceType: 'DokuServer',
    endpoint: 'https://wiki.example.com',
    authToken: '',
    syncFrequency: 'daily',
    indexingDepth: 5,
    dokuNamespace: '',
    isEmbeddingEnabled: true
  },
  PDF: { sourceType: 'PDF', endpoint: 's3://cio-docs/archives', authToken: '', syncFrequency: 'weekly', indexingDepth: 1, isEmbeddingEnabled: true },
  LocalFiles: { sourceType: 'LocalFiles', endpoint: '', authToken: '', syncFrequency: 'manual', indexingDepth: 1, isEmbeddingEnabled: true }
};

export const SourcesPanel: React.FC<SourcesPanelProps> = ({ enabledSources, setEnabledSources, userPrefs }) => {
  const allSources: SourceType[] = ['SharePoint', 'Confluence', 'GitHub', 'GitLab', 'Slack', 'InternalWiki', 'DokuServer', 'PDF', 'LocalFiles'];
  
  const getSourceIcon = (source: SourceType) => {
    const iconMap: Record<SourceType, React.ReactNode> = {
      SharePoint: <Building className="w-6 h-6" />,
      Confluence: <FileText className="w-6 h-6" />,
      GitHub: <Github className="w-6 h-6" />,
      GitLab: <GitBranch className="w-6 h-6" />,
      Slack: <MessageSquare className="w-6 h-6" />,
      InternalWiki: <Globe className="w-6 h-6" />,
      DokuServer: <BookOpen className="w-6 h-6" />,
      PDF: <File className="w-6 h-6" />,
      LocalFiles: <FolderOpen className="w-6 h-6" />
    };
    return iconMap[source];
  };
  
  const getSourceDescription = (source: SourceType): string => {
    const descriptions: Record<SourceType, string> = {
      SharePoint: 'Enterprise document management',
      Confluence: 'Team collaboration wiki',
      GitHub: 'Code repository hosting',
      GitLab: 'DevOps platform and Git repository manager',
      Slack: 'Team communication',
      InternalWiki: 'Internal knowledge base',
      DokuServer: 'Simple wiki-based documentation system',
      PDF: 'Document archives',
      LocalFiles: 'Local document uploads'
    };
    return descriptions[source];
  };

  // State for global configuration and admin status
  const [globalConfig, setGlobalConfig] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedSourceForConfig, setSelectedSourceForConfig] = useState<SourceType | null>(null);
  const [configs, setConfigs] = useState<Record<SourceType, SourceConfiguration>>(DEFAULT_CONFIGS);
  const [targetSiloMap, setTargetSiloMap] = useState<Record<SourceType, string>>({} as Record<SourceType, string>);
  const [targetVectorStoreMap, setTargetVectorStoreMap] = useState<Record<SourceType, string>>({} as Record<SourceType, string>);
  const [embeddingEnabled, setEmbeddingEnabled] = useState<Record<SourceType, boolean>>({} as Record<SourceType, boolean>);
  const [showStats, setShowStats] = useState(false);
  const [lastStats, setLastStats] = useState<IndexingStats | null>(null);
  const [showAnimatedIndexing, setShowAnimatedIndexing] = useState(false);
  const [currentIndexingJob, setCurrentIndexingJob] = useState<IndexingJob | null>(null);
  const [localFilesToUpload, setLocalFilesToUpload] = useState<File[]>([]);
  const [silos, setSilos] = useState<Silo[]>([]);
  const [vectorStores, setVectorStores] = useState<UserVectorStore[]>([]);
  const [indexingJobs, setIndexingJobs] = useState<Record<SourceType, IndexingJob>>({} as Record<SourceType, IndexingJob>);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load global configuration and check admin status
  useEffect(() => {
    const loadGlobalConfig = async () => {
      try {
        const config = await globalConfigService.getGlobalConfig();
        setGlobalConfig(config);
        
        if (userPrefs?.id) {
          const adminStatus = await globalConfigService.isAdmin(userPrefs.id);
          setIsAdmin(adminStatus);
        }
      } catch (error) {
        console.error('Failed to load global config:', error);
      }
    };

    loadGlobalConfig();
  }, [userPrefs?.id]);

  const getSiloEmbeddingInfo = (siloId: string) => {
    const silo = silos.find(s => s.id === siloId);
    if (!silo) return null;
    
    return {
      embeddingTarget: silo.vectorStoreId ? 
        vectorStores.find(vs => vs.id === silo.vectorStoreId)?.name || 'Unknown Store' : 
        'No Vector Store Assigned',
      vectorStoreType: silo.vectorStoreConfig?.type || 'chroma'
    };
  };

  const getVectorStoreInfo = (vectorStoreId: string) => {
    const store = vectorStores.find(vs => vs.id === vectorStoreId);
    if (!store) return null;
    
    return {
      name: store.name,
      type: store.config.type,
      dimensions: store.config.dimensions || 768,
      connectionString: store.config.connectionString,
      documentCount: store.documentCount,
      size: store.size
    };
  };

  const loadData = async () => {
    try {
      const [savedConfigs, savedSilos] = await Promise.all([
        dbService.getAllConfigs(),
        dbService.getAllSilos()
      ]);
      
      if (savedConfigs.length > 0) {
        const merged = { ...DEFAULT_CONFIGS };
        savedConfigs.forEach(c => { merged[c.sourceType] = c; });
        setConfigs(merged);
      } else {
        for (const config of Object.values(DEFAULT_CONFIGS)) {
          await dbService.saveConfig(config);
        }
      }
      setSilos(savedSilos);
      
      const stores = userVectorStoreManager.getVectorStores();
      setVectorStores(stores);
      
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleSource = (source: SourceType) => {
    if (enabledSources.includes(source)) {
      setEnabledSources(enabledSources.filter(s => s !== source));
    } else {
      setEnabledSources([...enabledSources, source]);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setLocalFilesToUpload(files);
    
    if (files.length > 0) {
      const hasEmbeddableFiles = files.some(file => 
        file.name.toLowerCase().endsWith('.txt') ||
        file.name.toLowerCase().endsWith('.md') ||
        file.name.toLowerCase().endsWith('.pdf') ||
        file.name.toLowerCase().endsWith('.docx') ||
        file.name.toLowerCase().endsWith('.doc')
      );
      
      if (hasEmbeddableFiles) {
        setEmbeddingEnabled(prev => ({ ...prev, LocalFiles: true }));
      }
    }
  };

  const startIndexing = (source: SourceType) => {
    console.log('🚀 startIndexing called for source:', source);
    
    const targetSiloId = targetSiloMap[source];
    const targetVectorStoreId = targetVectorStoreMap[source];
    const configOverride = source === 'LocalFiles' ? { localFiles: localFilesToUpload } : {};
    const enableEmbedding = embeddingEnabled[source] || false;
    const startTime = Date.now();
    
    console.log('📋 Indexing configuration:', { source, targetSiloId, targetVectorStoreId, enableEmbedding });
    
    let vectorStoreConfig = null;
    if (targetVectorStoreId) {
      const store = vectorStores.find(vs => vs.id === targetVectorStoreId);
      if (store) {
        vectorStoreConfig = store.config;
        console.log(`🎯 Using directly selected vector store "${store.name}" for source "${source}"`);
      }
    } else if (targetSiloId) {
      const silo = silos.find(s => s.id === targetSiloId);
      console.log(`🔍 Looking for silo: ${targetSiloId}, found:`, silo?.name);
      
      if (silo?.vectorStoreConfig) {
        vectorStoreConfig = silo.vectorStoreConfig;
        console.log(`🎯 Using vector store config from silo "${silo.name}": ${vectorStoreConfig.type}`);
      } else if (silo?.vectorStoreId) {
        const store = vectorStores.find(vs => vs.id === silo.vectorStoreId);
        if (store) {
          vectorStoreConfig = store.config;
          console.log(`🎯 Using vector store "${store.name}" for silo "${silo.name}"`);
        }
      } else {
        console.warn(`⚠️ No vector store configuration found for silo "${silo?.name}" (ID: ${targetSiloId})`);
      }
    } else {
      console.warn(`⚠️ No target silo or vector store ID provided, will use default IndexedDB storage`);
    }
    
    runIndexingJob(source, (job) => {
        console.log('📊 Job callback received:', job);
        
        setIndexingJobs(prev => ({ 
          ...prev, 
          [source]: {
            ...job,
            startTime: prev[source]?.startTime || startTime,
            elapsedTime: Date.now() - (prev[source]?.startTime || startTime)
          }
        }));
        
        // Show animated indexing display when job starts
        if (job && (job.step === 'Fetching' || job.step === 'Processing' || job.step === 'Vectorizing' || job.step === 'Storing') && !showAnimatedIndexing) {
          console.log('🎬 Triggering animated display for job:', job);
          setShowAnimatedIndexing(true);
          setCurrentIndexingJob(job);
        }
        
        // Update current job in animated display
        if (showAnimatedIndexing && job) {
          console.log('🔄 Updating current job in animated display');
          setCurrentIndexingJob(job);
        }
        
        if (job && (job.step === 'Completed' || job.step === 'Error')) {
          if (job.step === 'Completed' && source === 'LocalFiles') {
            setLocalFilesToUpload([]);
          }
          
          if (job.step === 'Completed' && job.stats) {
            setLastStats(job.stats);
            setShowStats(true);
            // Hide animated display after a short delay
            setTimeout(() => {
              setShowAnimatedIndexing(false);
              setCurrentIndexingJob(null);
            }, 2000);
          } else {
            // Hide animated display immediately on error
            setShowAnimatedIndexing(false);
            setCurrentIndexingJob(null);
          }
          
          setIndexingJobs(prev => ({ ...prev, [source]: { ...prev[source] } }));
          // Reload data to show updated silo statistics
          loadData();
        }
      }, 
      targetSiloId,
      userPrefs?.embeddingModel,
      userPrefs?.aiProvider,
      userPrefs?.aiEndpoint,
      userPrefs?.aiModel,
      enableEmbedding,
      configOverride,
      userPrefs,
      vectorStoreConfig
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8 p-6">
      {/* Header Section */}
      <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center text-white">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Data Sources</h2>
              <p className="text-sm text-slate-600 mt-1">Connect and index your knowledge repositories</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {showStats && lastStats && (
              <button
                onClick={() => setShowStats(false)}
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all shadow-sm"
              >
                Hide Stats
              </button>
            )}
            <div className="px-3 py-1 bg-slate-100 border border-slate-300 rounded-full">
              <span className="text-xs font-medium text-slate-700">
                {enabledSources.length} Active
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats Bar */}
      {enabledSources.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 flex-shrink-0">
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">{silos.length}</div>
                <div className="text-xs text-slate-600">Knowledge Clusters</div>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
                <Zap className="w-6 h-6 text-slate-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">
                  {Object.values(indexingJobs).filter(job => job && 
                    (job.step === 'Fetching' || job.step === 'Processing' || job.step === 'Vectorizing' || job.step === 'Storing')
                  ).length}
                </div>
                <div className="text-xs text-slate-600">Processing</div>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
                <Building className="w-6 h-6 text-slate-600" />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">{enabledSources.length}</div>
                <div className="text-xs text-slate-600">Active Sources</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Animated Indexing Display */}
      <AnimatedIndexingDisplay 
        job={currentIndexingJob || {}} 
        isVisible={showAnimatedIndexing} 
      />
      
      {/* Debug Info */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed bottom-4 right-4 bg-black text-white p-3 rounded text-xs z-[10000] max-w-xs">
          <div className="font-bold mb-2">🔍 Debug Panel</div>
          <div>ShowAnimatedIndexing: {showAnimatedIndexing.toString()}</div>
          <div>CurrentJobStep: {currentIndexingJob?.step || 'None'}</div>
          <div>CurrentJobProgress: {currentIndexingJob?.progress || 0}%</div>
          <div>CurrentJobMessage: {currentIndexingJob?.message || 'No message'}</div>
          <div>EnabledSources: {enabledSources.length}</div>
          <div>IndexingJobsCount: {Object.keys(indexingJobs).length}</div>
        </div>
      )}

      {/* Stats Display */}
      {showStats && lastStats && (
        <IndexingStatsDisplay 
          stats={lastStats} 
          isVisible={showStats} 
          onClose={() => setShowStats(false)} 
        />
      )}

      {/* Sources Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-800">Available Sources</h3>
          <div className="flex items-center gap-2">
            <button className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
              View All
            </button>
            <button className="px-3 py-1.5 text-xs font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700">
              Add Custom
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {allSources.map(source => {
          const job = indexingJobs[source] || { 
            sourceType: source, 
            step: 'Idle' as const, 
            progress: 0, 
            message: '' 
          };
          const isActive = enabledSources.includes(source);
          
          return (
            <div
              key={source}
              className={`group relative border-2 rounded-2xl p-6 transition-all duration-300 cursor-pointer hover:shadow-lg ${
                isActive 
                  ? 'border-slate-800 bg-slate-50 shadow-md' 
                  : 'border-slate-200 bg-white hover:border-slate-400 hover:shadow-md'
              }`}
              onDoubleClick={() => setSelectedSourceForConfig(source)}
            >
              {/* Settings Panel - Appears on double-click */}
              {selectedSourceForConfig === source && (
                <div className="absolute inset-0 bg-white/95 backdrop-blur-sm rounded-2xl p-6 z-10">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-xl p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-bold text-slate-900">Configure {source}</h4>
                      <button
                        onClick={() => setSelectedSourceForConfig(null)}
                        className="text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                    
                    <div className="space-y-4">
                      {/* Global Embedding Settings (Admin Only) */}
                      <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                        <div className="flex items-center justify-between mb-2">
                          <h5 className="text-xs font-bold text-slate-700">Global Embedding Settings</h5>
                        </div>
                        {/* Current Vector Store Info */}
                        <div className="bg-white rounded-lg p-2 border border-slate-200 mb-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">Uses Vector Store:</span>
                            <span className="text-xs text-slate-900 font-mono">
                              {globalConfig?.vectorStoreConfig?.type?.toUpperCase() || 'Chroma'}
                            </span>
                          </div>
                        </div>

                        {/* Admin Controls */}
                        {isAdmin && (
                          <div>
                            <p className="text-xs text-slate-500 italic">
                              Vector store configuration is managed globally. Sources use the provided store for embeddings.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Source-Specific Settings */}
                      <div className="border-t border-slate-200 pt-4">
                        <h5 className="text-xs font-bold text-slate-700 mb-3">Source Settings</h5>
<h5 className="text-xs font-bold text-slate-700 mb-3">Source Settings</h5>
                        
                        {/* Sync Frequency */}
                        <div className="space-y-2">
                          <label className="text-xs font-medium text-slate-700">Sync Frequency</label>
                          <select 
                            value={configs[source]?.syncFrequency || 'daily'}
                            onChange={(e) => setConfigs(prev => ({
                              ...prev,
                              [source]: { ...prev[source], syncFrequency: e.target.value as any }
                            }))}
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value="hourly">Hourly</option>
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="manual">Manual</option>
                          </select>
                        </div>

                        {/* Indexing Depth */}
                        <div className="space-y-2">
                          <label className="text-xs font-medium text-slate-700">Indexing Depth</label>
                          <select 
                            value={configs[source]?.indexingDepth || 3}
                            onChange={(e) => setConfigs(prev => ({
                              ...prev,
                              [source]: { ...prev[source], indexingDepth: parseInt(e.target.value) }
                            }))}
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <option value={1}>Shallow</option>
                            <option value={3}>Medium</option>
                            <option value={5}>Deep</option>
                            <option value={10}>Comprehensive</option>
                          </select>
                        </div>

                        {/* Auth Token */}
                        <div className="space-y-2">
                          <label className="text-xs font-medium text-slate-700">Authentication Token</label>
                          <input
                            type="password"
                            value={configs[source]?.authToken || ''}
                            onChange={(e) => setConfigs(prev => ({
                              ...prev,
                              [source]: { ...prev[source], authToken: e.target.value }
                            }))}
                            placeholder="Enter auth token (optional)"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          />
                        </div>

                        {/* Endpoint */}
                        {source !== 'LocalFiles' && (
                          <div className="space-y-2">
                            <label className="text-xs font-medium text-slate-700">API Endpoint</label>
                            <input
                              type="text"
                              value={configs[source]?.endpoint || ''}
                              onChange={(e) => setConfigs(prev => ({
                                ...prev,
                                [source]: { ...prev[source], endpoint: e.target.value }
                              }))}
                              placeholder="Enter API endpoint"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                            />
                          </div>
                        )}

                        {/* GitLab Specific Configuration */}
                        {source === 'GitLab' && (
                          <>
                            <div className="space-y-2">
                              <label className="text-xs font-medium text-slate-700">GitLab Host</label>
                              <input
                                type="text"
                                value={configs[source]?.gitlabHost || ''}
                                onChange={(e) => setConfigs(prev => ({
                                  ...prev,
                                  [source]: { ...prev[source], gitlabHost: e.target.value }
                                }))}
                                placeholder="gitlab.example.com (leave blank for gitlab.com)"
                                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-xs font-medium text-slate-700">GitLab Group</label>
                              <input
                                type="text"
                                value={configs[source]?.gitlabGroup || ''}
                                onChange={(e) => setConfigs(prev => ({
                                  ...prev,
                                  [source]: { ...prev[source], gitlabGroup: e.target.value }
                                }))}
                                placeholder="group-name (optional)"
                                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                              />
                            </div>
                          </>
                        )}

                        {/* DokuServer Specific Configuration */}
                        {source === 'DokuServer' && (
                          <div className="space-y-2">
                            <label className="text-xs font-medium text-slate-700">Namespace</label>
                            <input
                              type="text"
                              value={configs[source]?.dokuNamespace || ''}
                              onChange={(e) => setConfigs(prev => ({
                                ...prev,
                                [source]: { ...prev[source], dokuNamespace: e.target.value }
                              }))}
                              placeholder="namespace (optional, leave blank for root)"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                            />
                          </div>
                        )}
                      </div>

                      {/* Save Button */}
                      <button
                        onClick={() => {
                          // Save source-specific configuration
                          console.log(`💾 Saving configuration for ${source}:`, configs[source]);
                          console.log(`🌐 Global embedding model: ${globalConfig?.embeddingModel}`);
                          console.log(`📐 Global embedding dimensions: ${globalConfig?.embeddingDimensions}`);
                          setSelectedSourceForConfig(null);
                        }}
                        className="w-full bg-slate-800 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-700 transition-colors"
                      >
                        Save Configuration
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                    isActive ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    <div className="w-6 h-6">
                      {getSourceIcon(source)}
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-lg">{source}</h3>
                      {/* Active Indicator Inside Card */}
                      {isActive && (
                        <div className="flex items-center gap-1 px-2 py-1 bg-slate-800 text-white text-xs font-medium rounded-full">
                          <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
                          Active
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {isActive ? 'Enabled' : 'Disabled'} • {getSourceDescription(source)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleSource(source)}
                  className="transition-all duration-300"
                >
                  <div className={`w-8 h-8 rounded-full border-2 transition-all duration-300 flex items-center justify-center ${
                    isActive 
                      ? 'border-slate-800 bg-white hover:bg-slate-100' 
                      : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
                  }`}>
                    <span className={`text-xs font-bold ${
                      isActive ? 'text-slate-800' : 'text-slate-600'
                    }`}>
                      {isActive ? '−' : '+'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Active State - Indexing Progress */}
              {job && (job.step === 'Fetching' || job.step === 'Processing' || job.step === 'Vectorizing' || job.step === 'Storing') ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-slate-600 rounded-full animate-pulse"></div>
                        <span className="text-sm font-bold text-slate-800">Processing...</span>
                      </div>
                      <span className="text-xs font-bold text-slate-600 bg-slate-200 px-2 py-1 rounded-full">
                        {job.progress}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                      <div 
                        className="bg-slate-800 h-3 rounded-full transition-all duration-500 ease-out relative"
                        style={{ width: `${job.progress}%` }}
                      >
                        <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-700 mt-3 font-medium">{job.message}</div>
                  </div>
                  
                  {job.stats && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-white border border-slate-200 rounded-xl p-3 text-center">
                        <div className="text-lg font-bold text-slate-900">{job.stats.docsAdded}</div>
                        <div className="text-xs text-slate-600">Documents</div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-3 text-center">
                        <div className="text-lg font-bold text-slate-900">{Math.round(job.stats.timeTakenMs / 1000)}s</div>
                        <div className="text-xs text-slate-600">Duration</div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                {/* Knowledge Cluster Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <Database className="w-3 h-3" /> Knowledge Cluster
                  </label>
                  <select 
                    value={targetSiloMap[source] || ''} 
                    onChange={(e) => setTargetSiloMap(prev => ({...prev, [source]: e.target.value}))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-800 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-500/20 transition-all"
                  >
                    <option value="">🌐 Global Context</option>
                    {silos.map(s => <option key={s.id} value={s.id}>📁 {s.name}</option>)}
                  </select>
                </div>

                {/* Vector Store Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-3 h-3" /> Vector Store
                  </label>
                  <SourceVectorStoreSelector
                    source={source}
                    selectedVectorStoreId={targetVectorStoreMap[source] || ''}
                    onVectorStoreChange={(vectorStoreId) => setTargetVectorStoreMap(prev => ({...prev, [source]: vectorStoreId}))}
                    globalConfig={globalConfig}
                    silos={silos}
                  />
                </div>

                {/* Embedding Toggle */}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={embeddingEnabled[source] || false}
                      onChange={(e) => setEmbeddingEnabled(prev => ({...prev, [source]: e.target.checked}))}
                      className="w-4 h-4 rounded border-slate-300 text-slate-600 focus:ring-slate-500 focus:ring-2"
                    />
                    <span className="flex items-center gap-2">
                      <FileText className="w-4 h-4" /> Enable Data Embedding
                    </span>
                  </label>
                  <div className="w-2 h-2 bg-slate-600 rounded-full animate-pulse"></div>
                </div>

                  {/* Local Files Upload */}
                {source === 'LocalFiles' && (
                  <div className="space-y-3">
                    <input 
                      type="file" 
                      multiple 
                      ref={fileInputRef} 
                      onChange={handleFileSelect} 
                      className="hidden" 
                      accept=".txt,.md,.pdf,.docx,.doc"
                    />
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-3 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl text-sm font-bold text-slate-700 hover:border-slate-400 hover:bg-slate-100 transition-all group"
                    >
                      <div className="flex items-center justify-center gap-2">
                        <Upload className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        <span>
                          {localFilesToUpload.length > 0 
                            ? `${localFilesToUpload.length} Files Selected` 
                            : 'Select Documents (PDF, Word, Text, Markdown)'
                          }
                        </span>
                      </div>
                    </button>
                    
                    {localFilesToUpload.length > 0 && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-3 h-3" /> Selected Files
                          </div>
                          <span className="text-xs font-normal text-slate-600">
                            {(localFilesToUpload.reduce((total, file) => total + file.size, 0) / 1024).toFixed(1)} KB total
                          </span>
                        </div>
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                          {localFilesToUpload.map((file: File, index: number) => (
                            <div key={index} className="flex items-center justify-between bg-white rounded-lg p-2 text-xs">
                              <span className="text-slate-700 truncate flex-1 font-medium">
                                {file.name}
                              </span>
                              <div className="flex items-center gap-2 ml-2">
                                <span className="text-slate-500">
                                  {(file.size / 1024).toFixed(1)}KB
                                </span>
                                <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                                  file.name.toLowerCase().endsWith('.pdf') ? 'bg-slate-200 text-slate-700' :
                                  file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc') ? 'bg-slate-200 text-slate-700' :
                                  file.name.toLowerCase().endsWith('.md') ? 'bg-slate-200 text-slate-700' :
                                  'bg-slate-200 text-slate-700'
                                }`}>
                                  {file.name.split('.').pop()?.toUpperCase()}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                  {/* Action Button */}
                <button
                  onClick={() => startIndexing(source)}
                  disabled={!isActive || (source === 'LocalFiles' && localFilesToUpload.length === 0)}
                  className={`w-full py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
                    !isActive || (source === 'LocalFiles' && localFilesToUpload.length === 0)
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-slate-800 text-white hover:bg-slate-700 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center justify-center gap-2">
                    <Zap className="w-4 h-4" />
                    <span>
                      {source === 'LocalFiles' && localFilesToUpload.length === 0 
                        ? 'Select Files First' 
                        : `Index ${source}`
                      }
                    </span>
                  </div>
                </button>
              </div>
              )}
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
};
