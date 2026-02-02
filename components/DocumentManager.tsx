import React, { useState, useEffect } from 'react';
import { documentService, DocumentMetadata, IndexResult, SearchResult, DocumentStats } from '../services/documentService';

interface DocumentManagerProps {
  user: any;
  embeddingService?: any;
}

export const DocumentManager: React.FC<DocumentManagerProps> = ({ user, embeddingService }) => {
  const [documents, setDocuments] = useState<DocumentMetadata[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDirectory, setSelectedDirectory] = useState('');
  const [isIndexing, setIsIndexing] = useState(false);
  const [isEmbedding, setIsEmbedding] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [indexingProgress, setIndexingProgress] = useState({ current: 0, total: 0 });
  const [activeTab, setActiveTab] = useState<'browse' | 'search' | 'settings'>('browse');
  const [useEmbeddings, setUseEmbeddings] = useState(true);
  const [indexingResults, setIndexingResults] = useState<IndexResult[]>([]);
  const [stats, setStats] = useState<DocumentStats | null>(null);

  useEffect(() => {
    loadDocuments();
    loadStatistics();
  }, []);

  const loadDocuments = async () => {
    try {
      const docs = await documentService.getAllDocuments();
      setDocuments(docs);
    } catch (error) {
      console.error('Failed to load documents:', error);
    }
  };

  const loadStatistics = async () => {
    try {
      const statistics = await documentService.getStatistics();
      setStats(statistics);
    } catch (error) {
      console.error('Failed to load statistics:', error);
    }
  };

  const handleDirectorySelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      // For file input, we'll handle the first file's directory
      const file = files[0];
      const path = (file as any).webkitRelativePath?.split('/')[0] || '';
      setSelectedDirectory(path);
    }
  };

  const handleIndexDocuments = async () => {
    if (!selectedDirectory) {
      alert('Please select a directory first');
      return;
    }

    setIsIndexing(true);
    setIndexingProgress({ current: 0, total: 0 });
    setIndexingResults([]);

    try {
      const results = await documentService.indexDocuments(selectedDirectory);
      setIndexingResults(results);
      setIndexingProgress({ current: results.length, total: results.length });
      await loadDocuments();
      await loadStatistics();
    } catch (error) {
      console.error('Indexing failed:', error);
      alert(`Indexing failed: ${error.message}`);
    } finally {
      setIsIndexing(false);
    }
  };

  const handleEmbedDocuments = async () => {
    if (!selectedDirectory) {
      alert('Please select a directory first');
      return;
    }

    setIsEmbedding(true);
    setIndexingProgress({ current: 0, total: 0 });
    setIndexingResults([]);

    try {
      const results = await documentService.embedDocuments(selectedDirectory);
      setIndexingResults(results);
      setIndexingProgress({ current: results.length, total: results.length });
      await loadStatistics();
    } catch (error) {
      console.error('Embedding failed:', error);
      alert(`Embedding failed: ${error.message}`);
    } finally {
      setIsEmbedding(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      alert('Please enter a search query');
      return;
    }

    setIsSearching(true);
    try {
      const results = await documentService.searchDocuments(searchQuery, useEmbeddings);
      setSearchResults(results);
    } catch (error) {
      console.error('Search failed:', error);
      alert(`Search failed: ${error.message}`);
    } finally {
      setIsSearching(false);
    }
  };

  const handleOpenFile = async (documentId: string) => {
    const reference = await documentService.getFileReference(documentId);
    if (reference && reference.exists) {
      // In a real implementation, this would open the file with the system default application
      alert(`Would open file: ${reference.filePath}`);
    } else {
      alert('File not found or has been moved');
    }
  };

  const formatFileSize = (bytes: number): string => {
    return documentService.formatFileSize(bytes);
  };

  const formatDate = (date: Date | string): string => {
    return documentService.formatDate(date);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="bg-slate-800 px-8 py-6">
            <h1 className="text-2xl font-bold text-white mb-2">Document Management System</h1>
            <p className="text-slate-300">Index, embed, and search your documents with file references</p>
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200">
            <div className="flex">
              {['browse', 'search', 'settings'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab as any)}
                  className={`px-6 py-3 text-sm font-medium capitalize transition-colors ${
                    activeTab === tab
                      ? 'border-b-2 border-blue-500 text-blue-600 bg-blue-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="p-8">
            {activeTab === 'browse' && (
              <div className="space-y-6">
                {/* Directory Selection */}
                <div className="bg-slate-50 rounded-xl p-6">
                  <h2 className="text-lg font-semibold text-slate-900 mb-4">Select Directory</h2>
                  <div className="flex gap-4 items-end">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Choose Directory to Process
                      </label>
                      <input
                        type="file"
                        webkitdirectory="true"
                        directory=""
                        onChange={handleDirectorySelect}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      {selectedDirectory && (
                        <p className="mt-2 text-sm text-slate-600">Selected: {selectedDirectory}</p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4 mt-6">
                    <button
                      onClick={handleIndexDocuments}
                      disabled={!selectedDirectory || isIndexing}
                      className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                    >
                      {isIndexing ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Indexing...
                        </>
                      ) : (
                        'Index Documents'
                      )}
                    </button>

                    <button
                      onClick={handleEmbedDocuments}
                      disabled={!selectedDirectory || isEmbedding}
                      className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                    >
                      {isEmbedding ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Embedding...
                        </>
                      ) : (
                        'Create Embeddings'
                      )}
                    </button>
                  </div>

                  {/* Progress Bar */}
                  {(isIndexing || isEmbedding) && (
                    <div className="mt-4">
                      <div className="flex justify-between text-sm text-slate-600 mb-2">
                        <span>Progress</span>
                        <span>{indexingProgress.current} / {indexingProgress.total}</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                          style={{
                            width: `${(indexingProgress.current / indexingProgress.total) * 100}%`
                          }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Results */}
                  {indexingResults.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-lg font-semibold text-slate-900 mb-3">Processing Results</h3>
                      <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg">
                        {indexingResults.map((result, index) => (
                          <div
                            key={index}
                            className={`px-4 py-2 border-b border-slate-100 last:border-b-0 ${
                              result.success ? 'bg-green-50' : 'bg-red-50'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">
                                {result.operation}: {result.documentId.substring(0, 8)}...
                              </span>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                result.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                              }`}>
                                {result.success ? 'Success' : 'Failed'}
                              </span>
                            </div>
                            {result.message && (
                              <p className="text-xs text-slate-600 mt-1">{result.message}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Documents List */}
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 mb-4">
                    Indexed Documents ({documents.length})
                  </h2>
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                              File Name
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                              Size
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                              Modified
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                              Status
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                          {documents.map((doc) => (
                            <tr key={doc.id} className="hover:bg-slate-50">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-slate-900">{doc.fileName}</div>
                                <div className="text-xs text-slate-500">{doc.filePath}</div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                {formatFileSize(doc.fileSize)}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                {formatDate(doc.lastModified)}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="flex gap-2">
                                  {doc.indexed && (
                                    <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700">
                                      Indexed
                                    </span>
                                  )}
                                  {doc.embedded && (
                                    <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700">
                                      Embedded
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm">
                                <button
                                  onClick={() => handleOpenFile(doc.id)}
                                  className="text-blue-600 hover:text-blue-900 font-medium"
                                >
                                  Open File
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'search' && (
              <div className="space-y-6">
                {/* Search Interface */}
                <div className="bg-slate-50 rounded-xl p-6">
                  <h2 className="text-lg font-semibold text-slate-900 mb-4">Search Documents</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Search Query
                      </label>
                      <div className="flex gap-4">
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                          placeholder="Enter your search query..."
                          className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <button
                          onClick={handleSearch}
                          disabled={!searchQuery.trim() || isSearching}
                          className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                        >
                          {isSearching ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                              Searching...
                            </>
                          ) : (
                            'Search'
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={useEmbeddings}
                          onChange={(e) => setUseEmbeddings(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-slate-700">Use semantic search (embeddings)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Search Results */}
                {searchResults.length > 0 && (
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4">
                      Search Results ({searchResults.length})
                    </h2>
                    <div className="space-y-4">
                      {searchResults.map((result, index) => (
                        <div key={index} className="bg-white border border-slate-200 rounded-lg p-6 hover:shadow-lg transition-shadow">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h3 className="text-lg font-semibold text-slate-900 mb-1">
                                {result.fileName}
                              </h3>
                              <p className="text-sm text-slate-500">{result.filePath}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                                Score: {(result.score * 100).toFixed(1)}%
                              </span>
                              <button
                                onClick={() => handleOpenFile(result.documentId)}
                                className="px-3 py-1 bg-slate-100 text-slate-700 text-sm rounded-lg hover:bg-slate-200 transition-colors"
                              >
                                Open File
                              </button>
                            </div>
                          </div>
                          
                          {result.snippet && (
                            <div className="mb-3 p-3 bg-slate-50 rounded-lg">
                              <p className="text-sm text-slate-700 italic">"{result.snippet}"</p>
                            </div>
                          )}
                          
                          <div className="flex items-center gap-4 text-xs text-slate-500">
                            <span>Size: {formatFileSize(result.metadata.fileSize)}</span>
                            <span>Modified: {formatDate(result.metadata.lastModified)}</span>
                            <span>Type: {result.metadata.mimeType}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <div className="bg-slate-50 rounded-xl p-6">
                  <h2 className="text-lg font-semibold text-slate-900 mb-4">System Settings</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-md font-medium text-slate-800 mb-2">Supported File Types</h3>
                      <div className="flex flex-wrap gap-2">
                        {['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf'].map((ext) => (
                          <span key={ext} className="px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                            {ext}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-md font-medium text-slate-800 mb-2">System Information</h3>
                      <div className="space-y-2 text-sm text-slate-600">
                        <p>• Documents are indexed without copying original files</p>
                        <p>• File references are maintained for direct access</p>
                        <p>• Embeddings are stored for semantic search</p>
                        <p>• Maximum file size: 50MB</p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-md font-medium text-slate-800 mb-2">Statistics</h3>
                      {stats ? (
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="bg-white p-4 rounded-lg border border-slate-200">
                            <p className="text-slate-500">Total Documents</p>
                            <p className="text-2xl font-bold text-slate-900">{stats.totalDocuments}</p>
                          </div>
                          <div className="bg-white p-4 rounded-lg border border-slate-200">
                            <p className="text-slate-500">Indexed Files</p>
                            <p className="text-2xl font-bold text-slate-900">{stats.indexedDocuments}</p>
                          </div>
                          <div className="bg-white p-4 rounded-lg border border-slate-200">
                            <p className="text-slate-500">Embedded Files</p>
                            <p className="text-2xl font-bold text-slate-900">{stats.embeddedDocuments}</p>
                          </div>
                          <div className="bg-white p-4 rounded-lg border border-slate-200">
                            <p className="text-slate-500">Total Embeddings</p>
                            <p className="text-2xl font-bold text-slate-900">{stats.totalEmbeddings}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-slate-500">Loading statistics...</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
