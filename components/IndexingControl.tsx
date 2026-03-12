import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Cpu,
  Play,
  Pause,
  Settings,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  FolderOpen,
  Upload,
  Trash2,
  RefreshCw,
  Zap
} from 'lucide-react';

interface IndexingControlProps {
  className?: string;
}

export const IndexingControl: React.FC<IndexingControlProps> = ({
  className = ''
}) => {
  const [stats, setStats] = useState<any>(null);
  const [activeJobs, setActiveJobs] = useState<any[]>([]);
  const [selectedDirectory, setSelectedDirectory] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isIndexing, setIsIndexing] = useState(false);
  const [currentJob, setCurrentJob] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Configuration state
  const [config, setConfig] = useState({
    enableOpenSearchIndexing: true,
    enableVectorIndexing: true,
    vectorStoreType: 'duckdb' as const,
    embeddingProvider: 'ollama' as const,
    embeddingModel: 'nomic-embed-text:latest',
    embeddingDimensions: 768
  });

  // Initialize component
  useEffect(() => {
    // Load initial stats from API
    const loadInitialStats = async () => {
      try {
        const response = await fetch('/api/search/stats');
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to load initial stats:', error);
      }
    };

    loadInitialStats();
  }, []);

  // Refresh stats periodically
  useEffect(() => {
    const refreshStats = async () => {
      try {
        const response = await fetch('/api/search/stats');
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error('Failed to refresh stats:', error);
      }
    };

    const interval = setInterval(refreshStats, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  // Handle directory indexing
  const handleDirectoryIndex = useCallback(async () => {
    if (!selectedDirectory) return;

    setIsIndexing(true);
    try {
      const response = await fetch('/api/index/directory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          directoryPath: selectedDirectory,
          recursive: true,
          config: config
        })
      });

      if (!response.ok) {
        throw new Error(`Directory indexing failed: ${response.statusText}`);
      }

      const job = await response.json();
      setCurrentJob(job);

      // Poll for job completion
      const pollJob = async () => {
        try {
          const statusResponse = await fetch(`/api/index/job/${job.id}`);
          if (statusResponse.ok) {
            const updatedJob = await statusResponse.json();
            setCurrentJob(updatedJob);

            if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
              setIsIndexing(false);
              // Refresh stats
              const statsResponse = await fetch('/api/search/stats');
              if (statsResponse.ok) {
                const newStats = await statsResponse.json();
                setStats(newStats);
              }
            } else {
              setTimeout(pollJob, 1000);
            }
          }
        } catch (error) {
          console.error('Failed to poll job status:', error);
          setIsIndexing(false);
        }
      };

      pollJob();
    } catch (error) {
      console.error('Directory indexing failed:', error);
      setIsIndexing(false);
    }
  }, [selectedDirectory, config]);

  // Handle file upload indexing
  const handleFileIndex = useCallback(async () => {
    if (selectedFiles.length === 0) return;

    setIsIndexing(true);
    try {
      const formData = new FormData();

      // Add files to form data
      selectedFiles.forEach((file, index) => {
        formData.append(`files`, file);
      });

      // Add configuration
      formData.append('config', JSON.stringify(config));

      const response = await fetch('/api/index/files', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`File indexing failed: ${response.statusText}`);
      }

      const job = await response.json();
      setCurrentJob(job);

      // Poll for job completion
      const pollJob = async () => {
        try {
          const statusResponse = await fetch(`/api/index/job/${job.id}`);
          if (statusResponse.ok) {
            const updatedJob = await statusResponse.json();
            setCurrentJob(updatedJob);

            if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
              setIsIndexing(false);
              // Refresh stats
              const statsResponse = await fetch('/api/search/stats');
              if (statsResponse.ok) {
                const newStats = await statsResponse.json();
                setStats(newStats);
              }
            } else {
              setTimeout(pollJob, 1000);
            }
          }
        } catch (error) {
          console.error('Failed to poll job status:', error);
          setIsIndexing(false);
        }
      };

      pollJob();
    } catch (error) {
      console.error('File indexing failed:', error);
      setIsIndexing(false);
    }
  }, [selectedFiles, config]);

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-100';
      case 'failed': return 'text-red-600 bg-red-100';
      case 'processing': return 'text-blue-600 bg-blue-100';
      case 'running': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  // Get status icon
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4" />;
      case 'failed': return <XCircle className="w-4 h-4" />;
      case 'processing': return <Clock className="w-4 h-4" />;
      case 'running': return <RefreshCw className="w-4 h-4 animate-spin" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-6 border-b border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
              <Database className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Dual Indexing Control</h2>
              <p className="text-sm text-slate-600">
                Index documents in both OpenSearch and Vector Stores
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 border rounded-lg transition-colors ${
              showSettings
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="p-6 border-b border-slate-200 bg-slate-50">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Indexing Configuration</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* OpenSearch Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-slate-700 flex items-center gap-2">
                <Database className="w-4 h-4" />
                OpenSearch (Text Search)
              </h4>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={config.enableOpenSearchIndexing}
                  onChange={(e) => setConfig(prev => ({ ...prev, enableOpenSearchIndexing: e.target.checked }))}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-slate-600">Enable OpenSearch indexing</span>
              </label>
            </div>

            {/* Vector Store Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-slate-700 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                Vector Store (Semantic Search)
              </h4>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={config.enableVectorIndexing}
                  onChange={(e) => setConfig(prev => ({ ...prev, enableVectorIndexing: e.target.checked }))}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-slate-600">Enable vector indexing</span>
              </label>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Vector Store Type</label>
                <select
                  value={config.vectorStoreType}
                  onChange={(e) => setConfig(prev => ({ ...prev, vectorStoreType: e.target.value as any }))}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={!config.enableVectorIndexing}
                >
                  <option value="duckdb">DuckDB</option>
                  <option value="chroma">Chroma</option>
                  <option value="neo4j">Neo4j</option>
                  <option value="quadrant">Quadrant</option>
                </select>
              </div>
            </div>

            {/* Embedding Settings */}
            <div className="space-y-4 md:col-span-2">
              <h4 className="font-medium text-slate-700 flex items-center gap-2">
                <Zap className="w-4 h-4" />
                Embedding Configuration
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Provider</label>
                  <select
                    value={config.embeddingProvider}
                    onChange={(e) => setConfig(prev => ({ ...prev, embeddingProvider: e.target.value as any }))}
                    className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!config.enableVectorIndexing}
                  >
                    <option value="ollama">Ollama</option>
                    <option value="openai">OpenAI</option>
                    <option value="local">Local</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Model</label>
                  <input
                    type="text"
                    value={config.embeddingModel}
                    onChange={(e) => setConfig(prev => ({ ...prev, embeddingModel: e.target.value }))}
                    className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!config.enableVectorIndexing}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Dimensions</label>
                  <input
                    type="number"
                    value={config.embeddingDimensions}
                    onChange={(e) => setConfig(prev => ({ ...prev, embeddingDimensions: Number(e.target.value) }))}
                    className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!config.enableVectorIndexing}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Statistics */}
      {stats && (
        <div className="p-6 border-b border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-900">{stats.totalDocuments}</div>
              <div className="text-sm text-slate-600">Total Documents</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.openSearchIndexed}</div>
              <div className="text-sm text-slate-600">OpenSearch Indexed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{stats.vectorIndexed}</div>
              <div className="text-sm text-slate-600">Vector Indexed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{stats.dualIndexed}</div>
              <div className="text-sm text-slate-600">Dual Indexed</div>
            </div>
          </div>
        </div>
      )}

      {/* Indexing Actions */}
      <div className="p-6 border-b border-slate-200">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Start Indexing</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Directory Indexing */}
          <div className="space-y-4">
            <h4 className="font-medium text-slate-700 flex items-center gap-2">
              <FolderOpen className="w-4 h-4" />
              Index Directory
            </h4>
            <input
              type="text"
              placeholder="/path/to/documents"
              value={selectedDirectory}
              onChange={(e) => setSelectedDirectory(e.target.value)}
              className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleDirectoryIndex}
              disabled={isIndexing || !selectedDirectory}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isIndexing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {isIndexing ? 'Indexing...' : 'Index Directory'}
            </button>
          </div>

          {/* File Upload Indexing */}
          <div className="space-y-4">
            <h4 className="font-medium text-slate-700 flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Upload & Index Files
            </h4>
            <input
              type="file"
              multiple
              accept=".txt,.md,.pdf,.docx,.html,.json,.csv"
              onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
              className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {selectedFiles.length > 0 && (
              <div className="text-sm text-slate-600">
                {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''} selected
              </div>
            )}
            <button
              onClick={handleFileIndex}
              disabled={isIndexing || selectedFiles.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              {isIndexing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isIndexing ? 'Indexing...' : 'Index Files'}
            </button>
          </div>
        </div>
      </div>

      {/* Current Job Progress */}
      {currentJob && (
        <div className="p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Current Indexing Job</h3>

          <div className="bg-slate-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(currentJob.status)}`}>
                  {getStatusIcon(currentJob.status)}
                  <span className="ml-2 capitalize">{currentJob.status}</span>
                </div>
                <span className="text-sm text-slate-600">
                  {currentJob.type === 'directory' ? 'Directory' : 'Batch'} • {currentJob.totalDocuments} documents
                </span>
              </div>
              <div className="text-sm text-slate-500">
                {currentJob.completedDocuments} / {currentJob.totalDocuments} completed
              </div>
            </div>

            <div className="w-full bg-slate-200 rounded-full h-2 mb-3">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(currentJob.completedDocuments / currentJob.totalDocuments) * 100}%` }}
              />
            </div>

            {currentJob.documents.slice(0, 5).map((doc, index) => (
              <div key={index} className="flex items-center justify-between py-1 text-sm">
                <span className="truncate flex-1">{doc.fileName}</span>
                <div className="flex items-center gap-2">
                  {doc.openSearchIndexed && <Database className="w-3 h-3 text-green-600" />}
                  {doc.vectorIndexed && <Cpu className="w-3 h-3 text-blue-600" />}
                  <span className={`px-2 py-1 rounded text-xs ${getStatusColor(doc.status)}`}>
                    {doc.status}
                  </span>
                </div>
              </div>
            ))}

            {currentJob.documents.length > 5 && (
              <div className="text-sm text-slate-500 mt-2">
                ... and {currentJob.documents.length - 5} more files
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Jobs */}
      {activeJobs.length > 0 && (
        <div className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Recent Indexing Jobs</h3>

          <div className="space-y-3">
            {activeJobs.slice(0, 5).map((job) => (
              <div key={job.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(job.status)}`}>
                    {getStatusIcon(job.status)}
                    <span className="ml-1 capitalize">{job.status}</span>
                  </div>
                  <span className="text-sm text-slate-700">
                    {job.type === 'directory' ? 'Directory' : 'Batch'} • {job.totalDocuments} documents
                  </span>
                </div>
                <div className="text-sm text-slate-500">
                  {job.completedDocuments}/{job.totalDocuments}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!stats && !currentJob && activeJobs.length === 0 && (
        <div className="p-12 text-center">
          <Database className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">No Indexing Activity</h3>
          <p className="text-slate-500">
            Start indexing documents to see statistics and job history here.
          </p>
        </div>
      )}
    </div>
  );
};

export default IndexingControl;
