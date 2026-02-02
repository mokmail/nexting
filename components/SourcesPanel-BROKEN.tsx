import React, { useState, useEffect, useRef } from 'react';
import { SourceType, SourceConfiguration, IndexingJob, Silo, IndexingStats, UserVectorStore } from '../types';
import { SOURCE_ICONS } from '../constants';
import { runIndexingJob } from '../services/indexer';
import { dbService } from '../services/localDb';
import { IndexingStatsDisplay } from './IndexingStatsDisplay';
import { userVectorStoreManager } from '../services/userVectorStoreManager';
import { SourceVectorStoreSelector } from './SourceVectorStoreSelector';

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
  Slack: { sourceType: 'Slack', endpoint: 'https://slack.com/api', authToken: '', syncFrequency: 'hourly', indexingDepth: 1, isEmbeddingEnabled: false },
  InternalWiki: { sourceType: 'InternalWiki', endpoint: 'https://wiki.internal.cio', authToken: '', syncFrequency: 'daily', indexingDepth: 10, isEmbeddingEnabled: true },
  PDF: { sourceType: 'PDF', endpoint: 's3://cio-docs/archives', authToken: '', syncFrequency: 'weekly', indexingDepth: 1, isEmbeddingEnabled: true },
  LocalFiles: { sourceType: 'LocalFiles', endpoint: '', authToken: '', syncFrequency: 'manual', indexingDepth: 1, isEmbeddingEnabled: true }
};

export const SourcesPanel: React.FC<SourcesPanelProps> = ({ enabledSources, setEnabledSources, userPrefs }) => {
  const allSources: SourceType[] = ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'];
  const [configs, setConfigs] = useState<Record<SourceType, SourceConfiguration>>(DEFAULT_CONFIGS);
  const [silos, setSilos] = useState<Silo[]>([]);
  const [vectorStores, setVectorStores] = useState<UserVectorStore[]>([]);
  const [indexingJobs, setIndexingJobs] = useState<Record<SourceType, IndexingJob>>({} as Record<SourceType, IndexingJob>);
  const [targetSiloMap, setTargetSiloMap] = useState<Record<SourceType, string>>({} as Record<SourceType, string>);
  const [targetVectorStoreMap, setTargetVectorStoreMap] = useState<Record<SourceType, string>>({} as Record<SourceType, string>);
  const [localFilesToUpload, setLocalFilesToUpload] = useState<File[]>([]);
  const [selectedSourceForConfig, setSelectedSourceForConfig] = useState<SourceType | null>(null);
  const [embeddingEnabled, setEmbeddingEnabled] = useState<Record<SourceType, boolean>>({} as Record<SourceType, boolean>);
  const [showStats, setShowStats] = useState(false);
  const [lastStats, setLastStats] = useState<IndexingStats | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get embedding information for a selected silo
  const getSiloEmbeddingInfo = (siloId: string) => {
    const silo = silos.find(s => s.id === siloId);
    if (!silo) return null;
    
    // Get embedding information directly from the silo (which knows its vector store configuration)
    return {
      embeddingModel: silo.embeddingModel || 'text-embedding-ada-002',
      embeddingTarget: silo.vectorStoreId ? 
        vectorStores.find(vs => vs.id === silo.vectorStoreId)?.name || 'Unknown Store' : 
        'No Vector Store Assigned',
      dimensions: silo.embeddingDimensions || 768,
      vectorStoreType: silo.vectorStoreConfig?.type || 'chroma'
    };
  };

  // Get vector store information for a selected vector store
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
      
      // Load vector stores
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

  const handleOpenConfig = (e: React.MouseEvent, source: SourceType) => {
    e.stopPropagation();
    setSelectedSourceForConfig(source);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setLocalFilesToUpload(files);
      
      // Auto-enable embedding for supported file types
      const hasEmbeddableFiles = files.some((file: File) => {
        const fileName = file.name.toLowerCase();
        return fileName.endsWith('.pdf') || fileName.endsWith('.docx') || fileName.endsWith('.txt') || fileName.endsWith('.md');
      });
      
      if (hasEmbeddableFiles) {
        setEmbeddingEnabled(prev => ({ ...prev, LocalFiles: true }));
      }
    }
  };

  const startIndexing = (source: SourceType) => {
    const targetSiloId = targetSiloMap[source];
    const targetVectorStoreId = targetVectorStoreMap[source];
    const configOverride = source === 'LocalFiles' ? { localFiles: localFilesToUpload } : {};
    const enableEmbedding = embeddingEnabled[source] || false;
    const startTime = Date.now();
    
    // Get vector store configuration from the selected vector store (priority) or silo (fallback)
    let vectorStoreConfig = null;
    if (targetVectorStoreId) {
      // Use directly selected vector store
      const store = vectorStores.find(vs => vs.id === targetVectorStoreId);
      if (store) {
        vectorStoreConfig = store.config;
        console.log(`🎯 Using directly selected vector store "${store.name}" for source "${source}"`);
      }
    } else if (targetSiloId) {
      // Fallback: get vector store from silo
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
        setIndexingJobs(prev => ({ 
          ...prev, 
          [source]: {
            ...job,
            startTime: prev[source]?.startTime || startTime,
            elapsedTime: Date.now() - (prev[source]?.startTime || startTime)
          }
        }));
        if (job.step === 'Completed' || job.step === 'Error') {
          if (job.step === 'Completed' && source === 'LocalFiles') {
            setLocalFilesToUpload([]);
          }
          
          // Show statistics if indexing completed successfully
          if (job.step === 'Completed' && job.stats) {
            setLastStats(job.stats);
            setShowStats(true);
          }
          
          setIndexingJobs(prev => ({ ...prev, [source]: { ...prev[source], isRunning: false } }));
          loadData();
        }
      }, 
      targetSiloId,
      userPrefs?.embeddingModel,  // embeddingModel
      userPrefs?.aiProvider,      // aiProvider  
      userPrefs?.aiEndpoint,       // aiEndpoint
      userPrefs?.aiModel,          // aiModel - NEW: Use selected AI model for embeddings
      enableEmbedding,
      configOverride,
      userPrefs,
      vectorStoreConfig  // NEW: Pass vector store configuration
    );
  };

  const updateConfigField = async (field: keyof SourceConfiguration, value: any) => {
    if (!selectedSourceForConfig) return;
    const updatedConfig = {
      ...configs[selectedSourceForConfig],
      [field]: value
    };
    setConfigs(prev => ({ ...prev, [selectedSourceForConfig]: updatedConfig }));
    await dbService.saveConfig(updatedConfig);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20 animate-in fade-in duration-500">
      <style jsx>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
      `}</style>
      
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl lg:text-4xl font-black text-slate-900 tracking-tight">Knowledge Sources</h2>
          <p className="text-slate-500 text-sm font-medium">Orchestrate background ingestion and vector generation tasks.</p>
        </div>
        <div className="bg-brand-soft text-brand px-4 py-2 rounded-xl border border-brand-soft flex items-center gap-2 text-sm font-semibold">
           <span className="w-2 h-2 rounded-full bg-brand animate-pulse"></span>
           Knowledge Worker Active
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {allSources.map(source => {
          const isActive = enabledSources.includes(source);
          const job = indexingJobs[source];
          const isProcessing = job && !['Idle', 'Completed', 'Error'].includes(job.step);
          const isVectorizing = job && job.step === 'Vectorizing';
          const lastSynced = configs[source].lastIndexed;
          const config = configs[source];

          return (
            <div 
              key={source}
              className={`p-6 rounded-3xl border-2 transition-all group flex flex-col gap-4 relative overflow-hidden ${
                isActive 
                ? 'border-brand bg-white shadow-sm' 
                : 'border-slate-100 bg-slate-50/50 hover:border-slate-200'
              }`}
            >
              {isProcessing && (
                <div 
                    className="absolute bottom-0 left-0 h-1 bg-brand transition-all duration-300" 
                    style={{ width: `${job.progress}%` }}
                />
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                    isActive ? 'bg-brand text-white shadow-sm' : 'bg-white text-slate-400 border border-slate-200'
                  }`}>
                    {SOURCE_ICONS[source]}
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 text-lg">{source === 'LocalFiles' ? 'Local Drive' : source}</h4>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                      {lastSynced ? `Synced: ${new Date(lastSynced).toLocaleTimeString()}` : `Not Synced`}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => handleOpenConfig(e, source)}
                    className="p-2 rounded-lg text-slate-400 hover:text-brand hover:bg-brand-soft transition-all opacity-0 group-hover:opacity-100"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4v2m0-6V4" /></svg>
                  </button>
                  <button 
                    onClick={() => toggleSource(source)}
                    className={`relative w-10 h-5 rounded-full transition-colors duration-300 ${isActive ? 'bg-brand' : 'bg-slate-300'}`}
                  >
                    <div className={`absolute top-0.5 left-0.5 bg-white w-4 h-4 rounded-full transition-transform duration-300 ${isActive ? 'translate-x-5' : 'translate-x-0'}`}></div>
                  </button>
                </div>
              </div>

              {isProcessing ? (
                <div className={`flex flex-col gap-3 py-3 p-4 rounded-2xl transition-all duration-500 ${
                  isVectorizing 
                    ? 'bg-gradient-to-r from-brand to-brand/80 text-white shadow-lg animate-pulse' 
                    : 'bg-brand-soft text-brand border border-brand/20'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2 text-[9px] font-black uppercase tracking-wider">
                      {isVectorizing ? (
                        <>
                          <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span className="flex items-center gap-1">
                            <span className="inline-block w-2 h-2 bg-white rounded-full animate-pulse"></span>
                            {job.step}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="w-1.5 h-1.5 bg-brand rounded-full animate-pulse"></div>
                          {job.step}
                        </>
                      )}
                    </span>
                    <span className="text-[9px] font-bold">{job.progress}%</span>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="relative w-full h-2 bg-white/20 rounded-full overflow-hidden">
                    <div 
                      className="absolute top-0 left-0 h-full bg-white rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${job.progress}%` }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
                    </div>
                  </div>

                  {/* Detailed Message */}
                  <div className="space-y-2">
                    <p className={`text-xs font-medium leading-relaxed ${
                      isVectorizing ? 'text-white/95' : 'text-slate-600'
                    }`}>
                      {job.message}
                    </p>
                    
                    {/* Timing Information */}
                    {job.elapsedTime && (
                      <div className={`flex items-center justify-between text-[10px] ${
                        isVectorizing ? 'text-white/80' : 'text-slate-500'
                      }`}>
                        <span>Elapsed: {Math.round(job.elapsedTime / 1000)}s</span>
                        {job.progress > 0 && job.progress < 100 && (
                          <span>ETA: {Math.round((job.elapsedTime / job.progress) * (100 - job.progress) / 1000)}s</span>
                        )}
                      </div>
                    )}
                    
                    {/* Current Document Being Processed */}
                    {isVectorizing && job.message.includes('chunk') && (
                      <div className="flex items-center gap-2 text-[10px] text-white/90">
                        <svg className="w-3 h-3 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        <span className="truncate">Processing chunk...</span>
                      </div>
                    )}
                  </div>

                  {/* Stats Preview */}
                  {job.stats && (
                    <div className={`grid grid-cols-3 gap-2 text-[9px] ${
                      isVectorizing ? 'text-white/90' : 'text-slate-500'
                    }`}>
                      <div className="text-center">
                        <div className="font-bold">{job.stats.docsAdded}</div>
                        <div className="opacity-75">Docs</div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold">{job.stats.vectorsGenerated || 0}</div>
                        <div className="opacity-75">Vectors</div>
                      </div>
                      <div className="text-center">
                        <div className="font-bold">{Math.round(job.stats.timeTakenMs / 1000)}s</div>
                        <div className="opacity-75">Time</div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-1">Knowledge Cluster</span>
                    <select 
                      value={targetSiloMap[source] || ''} 
                      onChange={(e) => setTargetSiloMap(prev => ({...prev, [source]: e.target.value}))}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-black text-slate-800 outline-none focus:border-brand transition-colors"
                    >
                      <option value="">Global Context</option>
                      {silos.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-1">Vector Store</span>
                    <select 
                      value={targetVectorStoreMap[source] || ''} 
                      onChange={(e) => setTargetVectorStoreMap(prev => ({...prev, [source]: e.target.value}))}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-black text-slate-800 outline-none focus:border-brand transition-colors"
                    >
                      <option value="">Use Silo Default</option>
                      {vectorStores.map(vs => (
                        <option key={vs.id} value={vs.id}>
                    
                  {/* Embedding Information */}
                  {(() => {
                    const embeddingInfo = getSiloEmbeddingInfo(targetSiloMap[source]);
                    const vectorStoreInfo = targetVectorStoreMap[source] ? getVectorStoreInfo(targetVectorStoreMap[source]) : null;
                    
                    if (embeddingInfo || vectorStoreInfo) {
                      return (
                        <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black text-purple-600 uppercase tracking-widest">Storage Configuration</span>
                            <span className="text-[8px] px-2 py-1 bg-purple-100 text-purple-700 rounded-full font-bold">
                              {(vectorStoreInfo?.type || embeddingInfo?.vectorStoreType || 'unknown').toUpperCase()}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {vectorStoreInfo && (
                              <>
                                <div className="flex justify-between items-center">
                                  <span className="text-[8px] text-purple-700 font-medium">Direct Store:</span>
                                  <span className="text-[8px] text-purple-900 font-black truncate max-w-[120px]">{vectorStoreInfo.name}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-[8px] text-purple-700 font-medium">Documents:</span>
                                  <span className="text-[8px] text-purple-900 font-black">{vectorStoreInfo.documentCount}</span>
                                </div>
                              </>
                            )}
                            {embeddingInfo && !vectorStoreInfo && (
                              <>
                                <div className="flex justify-between items-center">
                                  <span className="text-[8px] text-purple-700 font-medium">Target:</span>
                                  <span className="text-[8px] text-purple-900 font-black truncate max-w-[120px]">{embeddingInfo.embeddingTarget}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-[8px] text-purple-700 font-medium">Model:</span>
                                  <span className="text-[8px] text-purple-900 font-black truncate max-w-[120px]">{embeddingInfo.embeddingModel}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-[8px] text-purple-700 font-medium">Dimensions:</span>
                                  <span className="text-[8px] text-purple-900 font-black">{embeddingInfo.dimensions}D</span>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>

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
                        className="w-full py-2 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-brand hover:text-brand transition-all"
                      >
                        {localFilesToUpload.length > 0 ? `${localFilesToUpload.length} Files Selected` : 'Select Docs (PDF, Word, Text, Markdown)'}
                      </button>
                      
                      {/* File Details */}
                      {localFilesToUpload.length > 0 && (
                        <div className="bg-slate-50 rounded-xl p-3 space-y-2">
                          <div className="text-[9px] font-bold text-slate-600 uppercase tracking-wider">Selected Files:</div>
                          <div className="space-y-1 max-h-20 overflow-y-auto">
                            {localFilesToUpload.map((file: File, index: number) => (
                              <div key={index} className="flex items-center justify-between text-[8px]">
                                <span className="text-slate-600 truncate flex-1">
                                  {file.name}
                                </span>
                                <span className="text-slate-400 ml-2">
                                  {(file.size / 1024).toFixed(1)}KB
                                </span>
                                <span className={`ml-2 px-1.5 py-0.5 rounded-full text-[7px] font-bold ${
                                  file.name.toLowerCase().endsWith('.pdf') ? 'bg-red-100 text-red-600' :
                                  file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc') ? 'bg-blue-100 text-blue-600' :
                                  file.name.toLowerCase().endsWith('.md') ? 'bg-purple-100 text-purple-600' :
                                  'bg-green-100 text-green-600'
                                }`}>
                                  {file.name.toLowerCase().endsWith('.pdf') ? 'PDF' :
                                   file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc') ? 'Word' :
                                   file.name.toLowerCase().endsWith('.md') ? 'MD' : 'Text'}
                                </span>
                              </div>
                            ))}
                          </div>
                          
                          {/* Processing Info */}
                          <div className="pt-2 border-t border-slate-200">
                            <div className="flex items-center gap-2 text-[8px] text-slate-500">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              {embeddingEnabled[source] 
                                ? 'Files will be processed with AI embedding for intelligent search' 
                                : 'Files will be indexed for basic keyword search only'
                              }
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {/* Embedding Toggle */}
                  <div className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded-xl">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                      </svg>
                      <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider">Enable AI Embedding</span>
                    </div>
                    <button
                      onClick={() => setEmbeddingEnabled(prev => ({ ...prev, [source]: !prev[source] }))}
                      className={`relative w-8 h-4 rounded-full transition-colors ${
                        embeddingEnabled[source] ? 'bg-brand' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 bg-white w-3 h-3 rounded-full transition-transform ${
                          embeddingEnabled[source] ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  
                  <button 
                      onClick={() => startIndexing(source)}
                      disabled={!isActive || (source === 'LocalFiles' && localFilesToUpload.length === 0)}
                      className={`w-full py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${
                          isActive && (source !== 'LocalFiles' || localFilesToUpload.length > 0)
                          ? 'bg-brand text-white hover:brightness-110 shadow-sm' 
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                  >
                      {source === 'LocalFiles' 
                        ? (embeddingEnabled[source] 
                            ? `Upload & Vectorize ${localFilesToUpload.length} Files` 
                            : `Upload & Index ${localFilesToUpload.length} Files`
                          ) 
                        : (job?.step === 'Completed' 
                            ? 'Refresh Knowledge' 
                            : (embeddingEnabled[source] ? 'Index & Vectorize' : 'Index Only')
                          )
                      }
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selectedSourceForConfig && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-y-auto max-h-[90vh]">
            <div className="px-10 pt-10 pb-6 flex items-center justify-between border-b border-slate-50 sticky top-0 bg-white z-10">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-brand rounded-2xl flex items-center justify-center text-white">
                        {SOURCE_ICONS[selectedSourceForConfig]}
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">{selectedSourceForConfig === 'LocalFiles' ? 'Local Drive' : selectedSourceForConfig} Config</h3>
                </div>
                <button onClick={() => setSelectedSourceForConfig(null)} className="p-2 bg-slate-50 rounded-full text-slate-400">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>
            
            <div className="px-10 py-8 space-y-6">
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="font-black text-slate-900 text-lg">Background Vectorization</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Enable semantic AI for this source (Optional)</p>
                        </div>
                        <button 
                            onClick={() => updateConfigField('isEmbeddingEnabled', !configs[selectedSourceForConfig].isEmbeddingEnabled)}
                            className={`relative w-10 h-5 rounded-full transition-colors duration-300 ${configs[selectedSourceForConfig].isEmbeddingEnabled ? 'bg-brand' : 'bg-slate-300'}`}
                        >
                            <div className={`absolute top-0.5 left-0.5 bg-white w-4 h-4 rounded-full transition-transform duration-300 ${configs[selectedSourceForConfig].isEmbeddingEnabled ? 'translate-x-5' : 'translate-x-0'}`}></div>
                        </button>
                    </div>

                    {configs[selectedSourceForConfig].isEmbeddingEnabled && (
                        <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="space-y-1.5">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Embedding Model</label>
                                <div className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[10px] font-black uppercase text-slate-600">
                                    {userPrefs?.embeddingModel || 'text-embedding-004'}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Context Vector</label>
                                <div className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[10px] font-black uppercase text-slate-600">
                                    768-dimension
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {selectedSourceForConfig === 'GitHub' && (
                  <>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">GitHub Owner (User or Org)</label>
                        <input 
                          type="text" 
                          value={configs[selectedSourceForConfig].githubOwner || ''}
                          onChange={(e) => updateConfigField('githubOwner', e.target.value)}
                          placeholder="e.g. google"
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-5 focus:border-brand outline-none text-slate-800 font-medium"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Repositories (Comma separated)</label>
                        <input 
                          type="text" 
                          value={(configs[selectedSourceForConfig].githubRepos || []).join(', ')}
                          onChange={(e) => updateConfigField('githubRepos', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                          placeholder="e.g. genai-js, gemma-cpp"
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-5 focus:border-brand outline-none text-slate-800 font-medium"
                        />
                    </div>
                  </>
                )}

                {selectedSourceForConfig !== 'LocalFiles' && (
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Inference Gateway Token</label>
                        <input 
                          type="password" 
                          value={configs[selectedSourceForConfig].authToken}
                          onChange={(e) => updateConfigField('authToken', e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-5 focus:border-brand outline-none text-slate-800 font-medium"
                        />
                    </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button onClick={() => setSelectedSourceForConfig(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-2xl font-black">Cancel</button>
                  <button onClick={() => { setSelectedSourceForConfig(null); }} className="flex-1 py-4 bg-brand text-white rounded-2xl font-black shadow-md">Apply Configuration</button>
                </div>
            </div>
          </div>
        </div>
      )}

      {/* Indexing Statistics Display */}
      <IndexingStatsDisplay
        stats={lastStats!}
        isVisible={showStats}
        onClose={() => {
          setShowStats(false);
          setLastStats(null);
        }}
      />
    </div>
  );
};
