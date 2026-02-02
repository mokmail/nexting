import React from 'react';
import { IndexingStats } from '../types';

interface IndexingStatsDisplayProps {
  stats: IndexingStats;
  isVisible: boolean;
  onClose: () => void;
}

export const IndexingStatsDisplay: React.FC<IndexingStatsDisplayProps> = ({ 
  stats, 
  isVisible, 
  onClose 
}) => {
  if (!isVisible || !stats) return null;

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat().format(num);
  };

  const getSuccessColor = (rate: number) => {
    if (rate >= 95) return 'text-green-600';
    if (rate >= 80) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getEmbeddingColor = (model: string) => {
    // Determine color based on embedding dimensions
    if (model.includes('384') || model.includes('all-MiniLM-L6-v2')) {
      return 'text-green-600'; // 384 dimensions - green (compact, efficient)
    } else if (model.includes('768') || model.includes('text-embedding-004') || model.includes('nomic-embed-text')) {
      return 'text-blue-600'; // 768 dimensions - blue (balanced)
    } else if (model.includes('1024') || model.includes('mxbai-embed-large') || model.includes('snowflake-arctic-embed2')) {
      return 'text-purple-600'; // 1024 dimensions - purple (high-dimension)
    } else if (model.includes('Local') || model.includes('Xenova')) {
      return 'text-green-600'; // Local models - green
    } else if (model.includes('Google') || model.includes('text-embedding')) {
      return 'text-blue-600'; // Google models - blue
    } else if (model.includes('ollama') || model.includes('llama') || model.includes('mistral')) {
      return 'text-orange-600'; // Ollama models - orange
    } else {
      return 'text-gray-600'; // Default - gray
    }
  };

  const getDimensionBadge = (model: string) => {
    if (model.includes('384')) return { text: '384', color: 'bg-green-100 text-green-800' };
    if (model.includes('768')) return { text: '768', color: 'bg-blue-100 text-blue-800' };
    if (model.includes('1024')) return { text: '1024', color: 'bg-purple-100 text-purple-800' };
    if (model.includes('Local') || model.includes('Xenova')) return { text: '384', color: 'bg-green-100 text-green-800' };
    if (model.includes('Google') || model.includes('text-embedding')) return { text: '768', color: 'bg-blue-100 text-blue-800' };
    return { text: '?', color: 'bg-gray-100 text-gray-800' };
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[300] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-2xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">Indexing Complete! 🎉</h2>
              <p className="text-blue-100 mt-1">
                Successfully processed content for {stats.siloName}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Main Stats Grid */}
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {/* Documents Processed */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-blue-600 text-sm font-medium">Documents</p>
                  <p className="text-2xl font-bold text-blue-900">{formatNumber(stats.docsAdded)}</p>
                </div>
                <div className="bg-blue-100 p-3 rounded-lg">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Processing Time */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-green-600 text-sm font-medium">Time Taken</p>
                  <p className="text-2xl font-bold text-green-900">{formatTime(stats.timeTakenMs)}</p>
                </div>
                <div className="bg-green-100 p-3 rounded-lg">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Data Size */}
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-purple-600 text-sm font-medium">Data Size</p>
                  <p className="text-2xl font-bold text-purple-900">{stats.fileSizeMB} MB</p>
                </div>
                <div className="bg-purple-100 p-3 rounded-lg">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Success Rate */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-emerald-600 text-sm font-medium">Success Rate</p>
                  <p className={`text-2xl font-bold ${getSuccessColor(stats.successRate || 100)}`}>
                    {stats.successRate || 100}%
                  </p>
                </div>
                <div className="bg-emerald-100 p-3 rounded-lg">
                  <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Information */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Processing Details */}
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Processing Details</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Source Type:</span>
                  <span className="font-medium text-gray-900">{stats.sourceType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Department:</span>
                  <span className="font-medium text-gray-900">{stats.department}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Processing Speed:</span>
                  <span className="font-medium text-gray-900">{formatNumber(stats.processingSpeed || 0)} chars/sec</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Characters:</span>
                  <span className="font-medium text-gray-900">{formatNumber(stats.totalSizeChars)}</span>
                </div>
              </div>
            </div>

            {/* Embedding Details */}
            <div className="bg-gray-50 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Embedding Details</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Embedding Model:</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-medium ${getEmbeddingColor(stats.embeddingModel)}`}>
                      {stats.embeddingModel}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDimensionBadge(stats.embeddingModel).color}`}>
                      {getDimensionBadge(stats.embeddingModel).text}D
                    </span>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Vector Store:</span>
                  <span className="font-medium text-gray-900">{stats.vectorStoreType}</span>
                </div>
                {stats.vectorsGenerated && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Vectors Generated:</span>
                      <span className="font-medium text-gray-900">{formatNumber(stats.vectorsGenerated)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Embedding Speed:</span>
                      <span className="font-medium text-gray-900">{formatNumber(stats.embeddingSpeed || 0)} vectors/sec</span>
                    </div>
                  </>
                )}
                {stats.chunksCreated && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Chunks Created:</span>
                      <span className="font-medium text-gray-900">{formatNumber(stats.chunksCreated)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Avg Chunk Size:</span>
                      <span className="font-medium text-gray-900">{formatNumber(stats.avgChunkSize || 0)} chars</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Source Information */}
          {stats.sourceUrl && (
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center">
                <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <span className="text-blue-800 text-sm">
                  <strong>Source:</strong> {stats.sourceUrl}
                </span>
              </div>
            </div>
          )}

          {/* Errors (if any) */}
          {stats.errors && stats.errors.length > 0 && (
            <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4">
              <h4 className="text-red-800 font-medium mb-2">Warnings/Errors:</h4>
              <ul className="text-red-700 text-sm space-y-1">
                {stats.errors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-6 flex gap-4">
            <button
              onClick={onClose}
              className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-xl font-medium hover:bg-blue-700 transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(stats, null, 2));
                alert('Statistics copied to clipboard!');
              }}
              className="px-6 py-3 border border-gray-300 rounded-xl font-medium hover:bg-gray-50 transition-colors"
            >
              Copy Stats
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
