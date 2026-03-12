import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, X, ChevronLeft, ChevronRight, FileText, Calendar, User, Tag, Download } from 'lucide-react';

interface SearchResult {
  documentId: string;
  chunkId: string;
  content: string;
  title: string;
  source: string;
  sourceType: string;
  score: number;
  highlights?: string[];
  metadata: {
    author?: string;
    createdAt?: string;
    modifiedAt?: string;
    fileType?: string;
    tags?: string[];
    wordCount?: number;
    sentenceCount?: number;
  };
  chunkInfo: {
    index: number;
    total: number;
  };
}

interface SearchFilters {
  sourceType?: string[];
  fileType?: string[];
  author?: string[];
  dateRange?: {
    from: string;
    to: string;
  };
  tags?: string[];
}

interface SearchOptions {
  query: string;
  filters?: SearchFilters;
  from?: number;
  size?: number;
  sortBy?: 'relevance' | 'date' | 'source';
  sortOrder?: 'asc' | 'desc';
}

interface SearchResponse {
  success: boolean;
  query: string;
  total: number;
  took: number;
  from: number;
  size: number;
  results: SearchResult[];
  facets: {
    sourceType: Array<{ key: string; doc_count: number }>;
    fileType: Array<{ key: string; doc_count: number }>;
    author: Array<{ key: string; doc_count: number }>;
    tags: Array<{ key: string; doc_count: number }>;
  };
}

interface AdvancedSearchProps {
  onResultSelect?: (result: SearchResult) => void;
  className?: string;
}

export const AdvancedSearch: React.FC<AdvancedSearchProps> = ({
  onResultSelect,
  className = ''
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [facets, setFacets] = useState<any>({});

  // Search mode state
  const [searchMode, setSearchMode] = useState<'text' | 'vector' | 'hybrid'>('hybrid');
  const [textWeight, setTextWeight] = useState(0.6);
  const [vectorWeight, setVectorWeight] = useState(0.4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [pageSize] = useState(10);

  // Filters state
  const [filters, setFilters] = useState<SearchFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'date' | 'source'>('relevance');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Search history
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  // Perform search
  const performSearch = useCallback(async (searchQuery: string, page = 1) => {
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const from = (page - 1) * pageSize;

      let response;
      let data;

      if (searchMode === 'hybrid') {
        // Hybrid search combining text and vector
        response = await fetch('/api/search/hybrid', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: searchQuery.trim(),
            filters,
            limit: pageSize,
            textWeight,
            vectorWeight
          })
        });

        data = await response.json();

        if (data.success) {
          setResults(data.results);
          setTotalResults(data.total);
          setCurrentPage(page);
        }

      } else if (searchMode === 'text') {
        // Pure text search
        response = await fetch('/api/search/documents', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: searchQuery.trim(),
            filters,
            from,
            size: pageSize,
            sortBy,
            sortOrder
          })
        });

        data = await response.json();

        if (data.success) {
          setResults(data.results);
          setFacets(data.facets);
          setTotalResults(data.total);
          setCurrentPage(page);
        }

      } else if (searchMode === 'vector') {
        // Vector similarity search
        response = await fetch('/api/search/similar', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            vector: generateQueryVector(searchQuery.trim()), // Placeholder
            limit: pageSize
          })
        });

        data = await response.json();

        if (data.success) {
          setResults(data.results);
          setTotalResults(data.total);
          setCurrentPage(page);
        }
      }

      if (!data?.success) {
        throw new Error(data?.message || 'Search request failed');
      }

      // Add to search history
      if (!searchHistory.includes(searchQuery.trim())) {
        setSearchHistory(prev => [searchQuery.trim(), ...prev.slice(0, 9)]);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      setResults([]);
      setFacets({});
      setTotalResults(0);
    } finally {
      setLoading(false);
    }
  }, [filters, pageSize, sortBy, sortOrder, searchMode, textWeight, vectorWeight, searchHistory]);

  // Handle search submission
  const handleSearch = () => {
    if (query.trim()) {
      performSearch(query, 1);
    }
  };

  // Handle filter changes
  const handleFilterChange = (filterType: keyof SearchFilters, value: any) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: value
    }));
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({});
  };

  // Highlight search terms in text
  const highlightText = (text: string, highlights?: string[]): string => {
    if (!highlights || highlights.length === 0) return text;

    let highlightedText = text;
    highlights.forEach(highlight => {
      const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      highlightedText = highlightedText.replace(regex, '<mark>$1</mark>');
    });

    return highlightedText;
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Get result summary
  const getResultSummary = () => {
    if (totalResults === 0) return 'No results found';
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalResults);
    return `Showing ${start}-${end} of ${totalResults.toLocaleString()} results`;
  };

  // Generate query vector for vector search (placeholder)
  const generateQueryVector = (query: string): number[] => {
    // Simple hash-based vector generation for demo
    // In production, this would call your embedding service
    const vector = new Array(768).fill(0);
    const words = query.toLowerCase().split(' ');

    words.forEach((word, index) => {
      const hash = word.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      vector[index % vector.length] = (hash % 200 - 100) / 100; // Normalize to -1 to 1
    });

    return vector;
  };

  // Pagination
  const totalPages = Math.ceil(totalResults / pageSize);
  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      performSearch(query, page);
    }
  };

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
      {/* Search Header */}
      <div className="p-6 border-b border-slate-200">
        <div className="flex items-center gap-4 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search documents, content, or metadata..."
              className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading || !query.trim()}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-3 border rounded-lg transition-colors ${
              showFilters
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-5 h-5" />
          </button>
        </div>

        {/* Search Mode Controls */}
        <div className="flex items-center gap-4 mb-4 p-3 bg-slate-50 rounded-lg">
          <span className="text-sm font-medium text-slate-700">Search Mode:</span>
          <div className="flex gap-2">
            <button
              onClick={() => setSearchMode('text')}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                searchMode === 'text'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Text Only
            </button>
            <button
              onClick={() => setSearchMode('vector')}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                searchMode === 'vector'
                  ? 'bg-green-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Vector Only
            </button>
            <button
              onClick={() => setSearchMode('hybrid')}
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                searchMode === 'hybrid'
                  ? 'bg-purple-600 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Hybrid
            </button>
          </div>

          {/* Weight Controls for Hybrid Search */}
          {searchMode === 'hybrid' && (
            <div className="flex items-center gap-4 ml-4">
              <span className="text-sm text-slate-600">Weights:</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Text:</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={textWeight}
                  onChange={(e) => {
                    const newTextWeight = Number(e.target.value);
                    setTextWeight(newTextWeight);
                    setVectorWeight(1 - newTextWeight);
                  }}
                  className="w-16"
                />
                <span className="text-xs text-slate-600 w-8">{(textWeight * 100).toFixed(0)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Vector:</span>
                <span className="text-xs text-slate-600 w-8">{(vectorWeight * 100).toFixed(0)}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Search History */}
        {searchHistory.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <span className="text-sm text-slate-500 mr-2">Recent searches:</span>
            {searchHistory.slice(0, 5).map((term, index) => (
              <button
                key={index}
                onClick={() => {
                  setQuery(term);
                  performSearch(term, 1);
                }}
                className="text-sm bg-slate-100 text-slate-700 px-3 py-1 rounded-full hover:bg-slate-200 transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="p-6 border-b border-slate-200 bg-slate-50">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Source Type Filter */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Source Type</label>
              <div className="space-y-2">
                {facets.sourceType?.map((facet: any) => (
                  <label key={facet.key} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={filters.sourceType?.includes(facet.key) || false}
                      onChange={(e) => {
                        const newSourceTypes = e.target.checked
                          ? [...(filters.sourceType || []), facet.key]
                          : (filters.sourceType || []).filter(t => t !== facet.key);
                        handleFilterChange('sourceType', newSourceTypes.length > 0 ? newSourceTypes : undefined);
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-slate-600">
                      {facet.key} ({facet.doc_count})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* File Type Filter */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">File Type</label>
              <div className="space-y-2">
                {facets.fileType?.slice(0, 5).map((facet: any) => (
                  <label key={facet.key} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={filters.fileType?.includes(facet.key) || false}
                      onChange={(e) => {
                        const newFileTypes = e.target.checked
                          ? [...(filters.fileType || []), facet.key]
                          : (filters.fileType || []).filter(t => t !== facet.key);
                        handleFilterChange('fileType', newFileTypes.length > 0 ? newFileTypes : undefined);
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-slate-600">
                      {facet.key} ({facet.doc_count})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Sort Options */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="relevance">Relevance</option>
                <option value="date">Date</option>
                <option value="source">Source</option>
              </select>
            </div>

            {/* Sort Order */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Sort Order</label>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as any)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
          </div>

          {/* Clear Filters */}
          <div className="mt-4 flex justify-end">
            <button
              onClick={clearFilters}
              className="text-sm text-slate-600 hover:text-slate-800 underline"
            >
              Clear all filters
            </button>
          </div>
        </div>
      )}

      {/* Results Header */}
      <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-600">
            {loading ? 'Searching...' : getResultSummary()}
          </div>
          {totalResults > 0 && (
            <div className="text-sm text-slate-500">
              {results.length > 0 ? `${results[0].score.toFixed(3)} - ${results[results.length - 1].score.toFixed(3)} relevance` : ''}
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <X className="w-5 h-5 text-red-500 mr-2" />
              <span className="text-red-700">{error}</span>
            </div>
          </div>
        </div>
      )}

      {/* Search Results */}
      <div className="divide-y divide-slate-200">
        {results.map((result, index) => (
          <div
            key={`${result.documentId}-${result.chunkId}`}
            className="p-6 hover:bg-slate-50 cursor-pointer transition-colors"
            onClick={() => onResultSelect?.(result)}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900 mb-1">
                  {result.title}
                </h3>
                <div className="flex items-center gap-4 text-sm text-slate-500 mb-2">
                  <span className="flex items-center gap-1">
                    <FileText className="w-4 h-4" />
                    {result.sourceType}
                  </span>
                  {result.metadata.fileType && (
                    <span className="bg-slate-100 px-2 py-1 rounded text-xs">
                      {result.metadata.fileType}
                    </span>
                  )}
                  {result.metadata.author && (
                    <span className="flex items-center gap-1">
                      <User className="w-4 h-4" />
                      {result.metadata.author}
                    </span>
                  )}
                  {result.metadata.createdAt && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {new Date(result.metadata.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-500 mb-1">
                  Score: {result.score.toFixed(3)}
                </div>
                <div className="text-xs text-slate-400">
                  Chunk {result.chunkInfo.index + 1} of {result.chunkInfo.total}
                </div>
              </div>
            </div>

            {/* Content Preview */}
            <div className="text-slate-700 leading-relaxed mb-3">
              <div
                dangerouslySetInnerHTML={{
                  __html: highlightText(result.content, result.highlights).substring(0, 300) + '...'
                }}
              />
            </div>

            {/* Tags */}
            {result.metadata.tags && result.metadata.tags.length > 0 && (
              <div className="flex items-center gap-2 mb-3">
                <Tag className="w-4 h-4 text-slate-400" />
                <div className="flex flex-wrap gap-1">
                  {result.metadata.tags.slice(0, 3).map((tag, tagIndex) => (
                    <span key={tagIndex} className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs">
                      {tag}
                    </span>
                  ))}
                  {result.metadata.tags.length > 3 && (
                    <span className="text-slate-500 text-xs">+{result.metadata.tags.length - 3} more</span>
                  )}
                </div>
              </div>
            )}

            {/* Source */}
            <div className="text-sm text-slate-500 truncate">
              Source: {result.source}
            </div>
          </div>
        ))}
      </div>

      {/* No Results */}
      {!loading && !error && results.length === 0 && query && (
        <div className="p-12 text-center">
          <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">No results found</h3>
          <p className="text-slate-500">
            Try adjusting your search terms or filters
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalResults > pageSize && (
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-600">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-2 border border-slate-300 rounded hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={`px-3 py-2 border rounded text-sm ${
                      pageNum === currentPage
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-300 hover:bg-white'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-2 border border-slate-300 rounded hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedSearch;
