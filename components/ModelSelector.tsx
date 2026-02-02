import React, { useState, useEffect } from 'react';
import { AIService, OllamaModel } from '../services/aiService';

interface ModelSelectorProps {
  user: any;
  onModelChange: (model: string) => void;
  className?: string;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({ 
  user, 
  onModelChange, 
  className = '' 
}) => {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [pullingModel, setPullingModel] = useState<string | null>(null);
  const [pullProgress, setPullProgress] = useState('');
  const [showPullDialog, setShowPullDialog] = useState(false);
  const [customModelName, setCustomModelName] = useState('');

  const { aiProvider, aiModel, aiEndpoint } = user.preferences;

  const fetchModels = async () => {
    if (!AIService.isLocalProvider(aiProvider)) return;
    
    setLoading(true);
    setError(null);
    try {
      const installedModels = await AIService.fetchOllamaModels(aiEndpoint);
      setModels(installedModels);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch models');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (AIService.isLocalProvider(aiProvider)) {
      fetchModels();
    }
  }, [aiProvider, aiEndpoint]);

  const handlePullModel = async (modelName: string) => {
    setPullingModel(modelName);
    setPullProgress('Starting download...');
    setShowPullDialog(false);
    setCustomModelName('');

    try {
      await AIService.pullOllamaModel(modelName, aiEndpoint, (progress) => {
        setPullProgress(progress);
      });
      
      await fetchModels();
      onModelChange(modelName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to pull model');
    } finally {
      setPullingModel(null);
      setPullProgress('');
    }
  };

  const handleDeleteModel = async (modelName: string) => {
    if (!confirm(`Are you sure you want to delete ${modelName}?`)) {
      return;
    }

    try {
      await AIService.deleteOllamaModel(modelName, aiEndpoint);
      await fetchModels();
      if (aiModel === modelName) {
        onModelChange('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete model');
    }
  };

  const recommendedModels = AIService.getRecommendedOllamaModels();

  if (!AIService.isLocalProvider(aiProvider)) {
    return null;
  }

  return (
    <div className={`model-selector ${className}`}>
      {/* Model Selection Button */}
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 transition-colors"
        >
          <span>Model: {aiModel || 'None selected'}</span>
          <svg className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-96 overflow-y-auto">
            <div className="p-4 border-b border-slate-100">
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-semibold text-slate-900">Ollama Models</h4>
                <div className="flex gap-2">
                  <button
                    onClick={fetchModels}
                    disabled={loading}
                    className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
                  >
                    {loading ? '...' : 'Refresh'}
                  </button>
                  <button
                    onClick={() => setShowPullDialog(true)}
                    className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600"
                  >
                    Pull
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-xs text-red-600 bg-red-50 p-2 rounded">
                  {error}
                </div>
              )}

              {pullingModel && (
                <div className="text-xs text-blue-600 bg-blue-50 p-2 rounded">
                  Pulling {pullingModel}: {pullProgress}
                </div>
              )}
            </div>

            {models.length === 0 && !loading ? (
              <div className="p-4 text-center text-slate-500 text-sm">
                No models installed. Click "Pull" to install one.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto">
                {models.map((model) => (
                  <div
                    key={model.name}
                    className={`px-4 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-50 last:border-b-0 ${
                      aiModel === model.name ? 'bg-blue-50' : ''
                    }`}
                    onClick={() => {
                      onModelChange(model.name);
                      setIsOpen(false);
                    }}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {model.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {model.details.parameter_size} • {model.details.family}
                        </div>
                        <div className="text-xs text-slate-400">
                          {AIService.formatModelSize(model.size)}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteModel(model.name);
                        }}
                        className="ml-2 px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pull Model Dialog */}
      {showPullDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">Pull New Model</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Recommended Models:</label>
              <div className="grid grid-cols-2 gap-2">
                {recommendedModels.map((model) => (
                  <button
                    key={model}
                    onClick={() => handlePullModel(model)}
                    className="px-3 py-2 text-sm bg-slate-100 hover:bg-slate-200 rounded text-left"
                  >
                    {model}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Custom Model:</label>
              <input
                type="text"
                value={customModelName}
                onChange={(e) => setCustomModelName(e.target.value)}
                placeholder="e.g., llama3.2:3b"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowPullDialog(false);
                  setCustomModelName('');
                }}
                className="px-4 py-2 text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => customModelName && handlePullModel(customModelName)}
                disabled={!customModelName}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                Pull Custom
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close dropdown */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};
