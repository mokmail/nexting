import React, { useState, useEffect } from 'react';
import { SourceType, UserVectorStore, Silo } from '../types';
import { userVectorStoreManager } from '../services/userVectorStoreManager';
import { globalConfigService } from '../services/globalConfigService';

interface SourceVectorStoreSelectorProps {
  source: SourceType;
  selectedVectorStoreId: string;
  onVectorStoreChange: (vectorStoreId: string) => void;
  globalConfig?: any;
  silos?: Silo[];
}

export const SourceVectorStoreSelector: React.FC<SourceVectorStoreSelectorProps> = ({
  source,
  selectedVectorStoreId,
  onVectorStoreChange,
  globalConfig: passedGlobalConfig,
  silos: passedSilos
}) => {
  const [vectorStores, setVectorStores] = useState<UserVectorStore[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        console.log('🔄 Loading vector store data...');
        
        // Load vector stores
        const stores = userVectorStoreManager.getVectorStores();
        console.log('📊 Vector stores loaded:', stores.length);
        setVectorStores(stores);
        
        // Use passed global config and silos instead of loading internally
        console.log('🌐 Using passed global config:', passedGlobalConfig);
        console.log('🔗 Using passed silos:', passedSilos?.length || 0);
      } catch (error) {
        console.error('❌ Failed to load data:', error);
      }
    };

    loadData();
  }, []);

  const getSelectedStoreInfo = () => {
    if (!selectedVectorStoreId) return null;
    return vectorStores.find(vs => vs.id === selectedVectorStoreId);
  };

  const selectedStore = getSelectedStoreInfo();

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest px-1">
        Vector Store
      </span>
      <select 
        value={selectedVectorStoreId || ''} 
        onChange={(e) => onVectorStoreChange(e.target.value)}
        className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-black text-slate-800 outline-none focus:border-slate-400 transition-colors"
      >
        <option value="">Use Silo Default</option>
        {vectorStores.map(vs => (
          <option key={vs.id} value={vs.id}>
            {vs.name} ({vs.config.type})
          </option>
        ))}
      </select>
      
      {/* Always show vectorization info */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-black text-slate-600 uppercase tracking-wider">
            {selectedStore ? 'Store Details' : 'Default Configuration'}
          </span>
          {selectedStore && (
            <span className="text-[8px] px-2 py-1 bg-slate-200 text-slate-700 rounded-full font-bold">
              {selectedStore.config.type.toUpperCase()}
            </span>
          )}
        </div>

        {/* Vectorization Model */}
        <div className="bg-white border border-slate-200 rounded-lg p-2">
          <div className="text-[10px] font-bold text-slate-900 mb-2">🤖 Vectorization Model</div>
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-[8px] text-slate-600 font-medium">Model:</span>
              <span className="text-[8px] text-slate-900 font-mono">
                {passedGlobalConfig?.embeddingModel || 'nomic-embed-text:latest'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[8px] text-slate-600 font-medium">Dimensions:</span>
              <span className="text-[8px] text-slate-900 font-mono">
                {passedGlobalConfig?.embeddingDimensions || 768}D
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[8px] text-slate-600 font-medium">Distance:</span>
              <span className="text-[8px] text-slate-900 font-mono">
                {selectedStore?.config.distanceMetric || 'cosine'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[8px] text-slate-600 font-medium">Provider:</span>
              <span className="text-[8px] text-slate-900 font-mono">
                {(passedGlobalConfig?.embeddingModel || 'nomic-embed-text:latest')?.includes('Xenova') ? 'Local (Browser)' : 
                 (passedGlobalConfig?.embeddingModel || 'nomic-embed-text:latest')?.includes('nomic') ? 'Ollama' : 
                 (passedGlobalConfig?.embeddingModel || 'nomic-embed-text:latest')?.includes('text-embedding') ? 'OpenAI' : 'Unknown'}
              </span>
            </div>
          </div>
          
          {/* Debug info */}
          {process.env.NODE_ENV === 'development' && (
            <div className="text-[6px] text-slate-500 mt-2 border-t border-slate-100 pt-1">
              Debug: {JSON.stringify({ hasGlobalConfig: !!passedGlobalConfig, model: passedGlobalConfig?.embeddingModel })}
            </div>
          )}
        </div>

        {/* Store-Specific Info - Only if store selected */}
        {selectedStore && (
          <div className="bg-white border border-slate-200 rounded-lg p-2">
            <div className="text-[10px] font-bold text-slate-900 mb-2">📊 Store Information</div>
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-[8px] text-slate-600 font-medium">Store:</span>
                <span className="text-[8px] text-slate-900 font-black truncate max-w-[120px]" title={selectedStore.name}>
                  {selectedStore.name}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[8px] text-slate-600 font-medium">Documents:</span>
                <span className="text-[8px] text-slate-900 font-black">{selectedStore.documentCount || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[8px] text-slate-600 font-medium">Dimensions:</span>
                <span className="text-[8px] text-slate-900 font-mono">
                  {selectedStore.config.dimensions || passedGlobalConfig?.embeddingDimensions || 768}D
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[8px] text-slate-600 font-medium">Size:</span>
                <span className="text-[8px] text-slate-900 font-black">{selectedStore.size || 'Unknown'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[8px] text-slate-600 font-medium">Created:</span>
                <span className="text-[8px] text-slate-900 font-black">
                  {new Date(selectedStore.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Connected Silos */}
        {selectedStore && (
          <div className="bg-white border border-slate-200 rounded-lg p-2">
            <div className="text-[10px] font-bold text-slate-900 mb-2">🔗 Connected Knowledge Clusters</div>
            {selectedStore.siloIds && selectedStore.siloIds.length > 0 ? (
              <div className="space-y-1">
                {selectedStore.siloIds.map((siloId, index) => {
                  const silo = passedSilos?.find(s => s.id === siloId);
                  return (
                    <div key={index} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-b-0">
                      <span className="text-[8px] text-slate-600 font-medium truncate max-w-[100px]" title={silo?.name}>
                        {silo?.name || 'Unknown Silo'}
                      </span>
                      <span className="text-[8px] text-slate-900 font-mono">
                        {silo?.documentCount || 0} docs
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[8px] text-slate-500 italic">
                No knowledge clusters connected
              </div>
            )}
          </div>
        )}

        {/* Status - Only if store selected */}
        {selectedStore && (
          <div className="flex items-center justify-between">
            <span className="text-[8px] text-slate-600 font-medium">Status:</span>
            <span className={`text-[8px] px-2 py-1 rounded-full font-bold ${
              selectedStore.isActive 
                ? 'bg-green-100 text-green-700' 
                : 'bg-slate-200 text-slate-600'
            }`}>
              {selectedStore.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
