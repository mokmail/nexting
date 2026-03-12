const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

// Configure multer for file uploads
const upload = multer({
  dest: path.join(__dirname, '../uploads'),
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// In-memory storage for active jobs (in production, use database)
const activeJobs = new Map();
const { OpenSearchService } = require('../services/openSearchService.cjs');

const openSearchService = new OpenSearchService();

// Try to register ts-node so we can require TypeScript modules directly in dev
try {
  require('ts-node/register');
} catch (e) {
  // ts-node not installed, we'll fall back to compiled JS or the stub
}

// Provide a minimal stub Document Indexer when the TypeScript-based EnhancedDocumentIndexer
// is not available (e.g., running the CommonJS config server). This stub offers:
//  - healthCheck(): returns object { openSearch, localStorage, enabled, message }
//  - deleteDocument(id): no-op (resolves)
//  - indexDocument(filePath): returns a skipped result object
let documentIndexer;

// Quick synchronous attempt to load a CommonJS enhanced indexer implementation
try {
  const cjsIdx = require('../services/enhancedDocumentIndexer.cjs');
  if (cjsIdx && cjsIdx.EnhancedDocumentIndexer) {
    documentIndexer = new cjsIdx.EnhancedDocumentIndexer({ openSearchService, enableOpenSearchIndexing: true });
    (async () => {
      try { if (typeof documentIndexer.initializeSearchIndex === 'function') await documentIndexer.initializeSearchIndex(); console.log('✅ EnhancedDocumentIndexer (CJS) loaded (sync)'); } catch (e) { console.warn('CJS EnhancedDocumentIndexer initialization failed (sync):', e && e.message ? e.message : String(e)); }
    })();
  }
} catch (e) {
  // ignore, fallback logic will attempt dynamic loading later
}

// Try dynamic import for ESM TypeScript module so CommonJS server can load it when available
(async () => {
  try {
    // First try a small CommonJS wrapper that dynamically imports the TS ESM module
    try {
      const wrapper = require('../services/enhancedDocumentIndexer.cjs');
      // Prefer a native CommonJS export if present (fast path)
      if (wrapper && wrapper.EnhancedDocumentIndexer) {
        const EnhancedDocumentIndexer = wrapper.EnhancedDocumentIndexer;
        documentIndexer = new EnhancedDocumentIndexer({
          enableOpenSearchIndexing: true,
          openSearchConfig: {
            host: process.env.OPENSEARCH_HOST || 'localhost',
            port: Number(process.env.OPENSEARCH_PORT || 9200),
            indexName: process.env.OPENSEARCH_INDEX || 'documents'
          },
          enableVectorIndexing: false,
          vectorStoreType: 'duckdb',
          embeddingProvider: 'local',
          embeddingModel: 'default',
          embeddingDimensions: 1536
        });
        try {
          if (typeof documentIndexer.initializeSearchIndex === 'function') {
            await documentIndexer.initializeSearchIndex();
          }
          console.log('✅ EnhancedDocumentIndexer (CJS) loaded and initialized');
        } catch (initErr) {
          console.warn('EnhancedDocumentIndexer loaded but initialization failed:', initErr && initErr.message ? initErr.message : String(initErr));
        }
        return;
      }

      // If the wrapper only exposes a dynamic loader, try that next
      if (wrapper && typeof wrapper.getEnhancedIndexer === 'function') {
        const EnhancedDocumentIndexer = await wrapper.getEnhancedIndexer();
        if (EnhancedDocumentIndexer) {
          documentIndexer = new EnhancedDocumentIndexer({
              enableOpenSearchIndexing: true,
              openSearchService: openSearchService,
              openSearchConfig: {
                host: process.env.OPENSEARCH_HOST || 'opensearch',
                port: Number(process.env.OPENSEARCH_PORT || 9200),
                indexName: process.env.OPENSEARCH_INDEX || 'documents'
              },
            enableVectorIndexing: false,
            vectorStoreType: 'duckdb',
            embeddingProvider: 'local',
            embeddingModel: 'default',
            embeddingDimensions: 1536
          });
          try {
            if (typeof documentIndexer.initializeSearchIndex === 'function') {
              await documentIndexer.initializeSearchIndex();
            }
            console.log('✅ EnhancedDocumentIndexer (TS via wrapper) loaded and initialized');
          } catch (initErr) {
            console.warn('EnhancedDocumentIndexer loaded but initialization failed:', initErr && initErr.message ? initErr.message : String(initErr));
          }
          return;
        }
      }
    } catch (wrapErr) {
      // wrapper failed, fall back to attempting direct dynamic import
      console.warn('enhancedDocumentIndexer wrapper failed:', wrapErr && wrapErr.message ? wrapErr.message : String(wrapErr));
    }

    // Fallback: attempt dynamic import directly
    const mod = await import('../services/enhancedDocumentIndexer.ts');
    const EnhancedDocumentIndexer = mod.default || mod.EnhancedDocumentIndexer;
    if (EnhancedDocumentIndexer) {
      documentIndexer = new EnhancedDocumentIndexer({
        enableOpenSearchIndexing: true,
        openSearchConfig: {
          host: process.env.OPENSEARCH_HOST || 'opensearch',
          port: Number(process.env.OPENSEARCH_PORT || 9200),
          indexName: process.env.OPENSEARCH_INDEX || 'documents'
        },
        enableVectorIndexing: false,
        vectorStoreType: 'duckdb',
        embeddingProvider: 'local',
        embeddingModel: 'default',
        embeddingDimensions: 1536
      });
      try {
        if (typeof documentIndexer.initializeSearchIndex === 'function') {
          await documentIndexer.initializeSearchIndex();
        }
        console.log('✅ EnhancedDocumentIndexer (TS direct) loaded and initialized');
      } catch (initErr) {
        console.warn('EnhancedDocumentIndexer loaded but initialization failed:', initErr && initErr.message ? initErr.message : String(initErr));
      }
      return;
    }
  } catch (err) {
    console.warn('EnhancedDocumentIndexer not available via dynamic import:', err && err.message ? err.message : String(err));
  }

  // Fallback stub indexer
  documentIndexer = {
    async healthCheck() {
      try {
        await openSearchService.getIndexStats();
        return { openSearch: true, localStorage: false, enabled: false, message: 'Stub indexer: OpenSearch reachable, local indexing disabled' };
      } catch (e) {
        return { openSearch: false, localStorage: false, enabled: false, message: 'Stub indexer: OpenSearch unreachable' };
      }
    },
    async deleteDocument(documentId) {
      console.warn('Stub indexer deleteDocument called for', documentId);
      return;
    },
    async indexDocument(filePath) {
      try {
        const stat = await fs.stat(filePath);
        const fileName = path.basename(filePath);
        const ext = path.extname(filePath).toLowerCase();
        let content = '';
        if (['.txt', '.md', '.html', '.htm', '.json', '.csv'].includes(ext)) {
          content = await fs.readFile(filePath, 'utf8');
        }
        // Fallback: if file has no extension (uploads strip names) or content is empty, try to read as UTF-8
        if (!content) {
          try {
            const statSmall = stat && stat.size ? stat.size : 0;
            // Only attempt for reasonably small files to avoid binary reads of large files
            if (statSmall < 1024 * 1024) { // 1MB
              content = await fs.readFile(filePath, 'utf8');
            }
          } catch (e) {
            // binary or unreadable as UTF-8; leave content as empty string
          }
        }
        const { createHash } = require('crypto');
        const id = createHash('md5').update(filePath + String(stat.mtimeMs) + String(Date.now())).digest('hex');
        const doc = {
          id,
          documentId: id,
          title: fileName,
          content,
          source: filePath,
          sourceType: 'file',
          metadata: { fileName, fileSize: stat.size },
          indexedAt: new Date().toISOString()
        };
        await openSearchService.indexDocument(doc);
        return { success: true, documentId: id, operation: 'indexed', message: 'Indexed minimal metadata to OpenSearch', chunksIndexed: content ? 1 : 0 };
      } catch (err) {
        console.error('Stub indexing fallback failed:', err);
        return { success: false, documentId: null, operation: 'failed', message: err.message || String(err), chunksIndexed: 0 };
      }
    }
  };
})();

const router = express.Router();

// Initialize services
// (openSearchService already initialized above)

// Initialize search index on startup
(async () => {
  try {
    await openSearchService.initializeIndex();
    console.log('✅ Search API: OpenSearch index initialized');
  } catch (error) {
    console.error('❌ Search API: Failed to initialize OpenSearch index:', error);
  }
})();

/**
 * POST /api/search/documents
 * Advanced document search with full-text search, filters, and relevance scoring
 */
router.post('/documents', async (req, res) => {
  try {
    const {
      query,
      filters = {},
      from = 0,
      size = 10,
      sortBy = 'relevance',
      sortOrder = 'desc',
      useEmbeddings = false
    } = req.body;

    // Validate required parameters
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({
        error: 'Invalid query parameter',
        message: 'Query must be a non-empty string'
      });
    }

    // Validate pagination
    if (from < 0 || size < 1 || size > 100) {
      return res.status(400).json({
        error: 'Invalid pagination parameters',
        message: 'from must be >= 0 and size must be between 1 and 100'
      });
    }

    // Validate sort options
    const validSortBy = ['relevance', 'date', 'source'];
    const validSortOrder = ['asc', 'desc'];

    if (!validSortBy.includes(sortBy)) {
      return res.status(400).json({
        error: 'Invalid sort parameter',
        message: `sortBy must be one of: ${validSortBy.join(', ')}`
      });
    }

    if (!validSortOrder.includes(sortOrder)) {
      return res.status(400).json({
        error: 'Invalid sort parameter',
        message: `sortOrder must be one of: ${validSortOrder.join(', ')}`
      });
    }

    // Perform search
    const searchOptions = {
      query: query.trim(),
      filters,
      from,
      size,
      sortBy,
      sortOrder
    };

    const searchResults = await openSearchService.searchDocuments(searchOptions);

    // Transform results for API response
    const results = searchResults.results.map(result => ({
      documentId: result.document.documentId,
      chunkId: result.document.id,
      content: result.document.content,
      title: result.document.title,
      source: result.document.source,
      sourceType: result.document.sourceType,
      score: result.score,
      highlights: result.highlights,
      metadata: result.document.metadata,
      chunkInfo: {
        index: result.document.chunkIndex,
        total: result.document.totalChunks
      }
    }));

    // Return search results
    res.json({
      success: true,
      query: query.trim(),
      total: searchResults.total,
      took: searchResults.took,
      from,
      size,
      results,
      facets: await generateFacets(query.trim(), filters)
    });

  } catch (error) {
    console.error('Search API error:', error);
    res.status(500).json({
      error: 'Search failed',
      message: error.message
    });
  }
});

/**
 * POST /api/search/similar
 * Find similar documents using vector similarity
 */
router.post('/similar', async (req, res) => {
  try {
    const { vector, limit = 10 } = req.body;

    if (!Array.isArray(vector) || vector.length === 0) {
      return res.status(400).json({
        error: 'Invalid vector parameter',
        message: 'Vector must be a non-empty array of numbers'
      });
    }

    // Validate vector elements are numbers
    if (!vector.every(v => typeof v === 'number' && !isNaN(v))) {
      return res.status(400).json({
        error: 'Invalid vector parameter',
        message: 'All vector elements must be valid numbers'
      });
    }

    const results = await openSearchService.searchByVector(vector, limit);

    const transformedResults = results.map(result => ({
      documentId: result.document.documentId,
      chunkId: result.document.id,
      content: result.document.content,
      title: result.document.title,
      source: result.document.source,
      sourceType: result.document.sourceType,
      score: result.score,
      metadata: result.document.metadata,
      chunkInfo: {
        index: result.document.chunkIndex,
        total: result.document.totalChunks
      }
    }));

    res.json({
      success: true,
      vector: vector.slice(0, 5).map(v => Number(v.toFixed(4))), // Truncate for response
      total: transformedResults.length,
      results: transformedResults
    });

  } catch (error) {
    console.error('Vector search API error:', error);
    res.status(500).json({
      error: 'Vector search failed',
      message: error.message
    });
  }
});

/**
 * GET /api/search/stats
 * Get search index statistics
 */
router.get('/stats', async (req, res) => {
  try {
    const searchStats = await openSearchService.getIndexStats();

    // documentIndexer may be disabled in the CommonJS server (TypeScript service not loaded).
    // Safely call healthCheck only if the indexer is available.
    let healthStatus = {
      enabled: false,
      message: 'Document indexer not initialized'
    };

    if (typeof documentIndexer !== 'undefined' && documentIndexer && typeof documentIndexer.healthCheck === 'function') {
      try {
        healthStatus = await documentIndexer.healthCheck();
      } catch (err) {
        console.error('Document indexer health check failed:', err);
        healthStatus = {
          enabled: false,
          message: `Indexer health check failed: ${err.message || String(err)}`
        };
      }
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      searchIndex: searchStats,
      health: healthStatus
    });

  } catch (error) {
    console.error('Stats API error:', error);
    res.status(500).json({
      error: 'Failed to get statistics',
      message: error.message
    });
  }
});

/**
 * DELETE /api/search/documents/:documentId
 * Delete a document from the search index
 */
router.delete('/documents/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!documentId || documentId.length !== 32) {
      return res.status(400).json({
        error: 'Invalid document ID',
        message: 'Document ID must be a valid 32-character hash'
      });
    }

    // Delete from search index
    await openSearchService.deleteDocument(documentId);

    // Also delete from local indexer
    await documentIndexer.deleteDocument(documentId);

    res.json({
      success: true,
      message: `Document ${documentId} deleted from search index`,
      documentId
    });

  } catch (error) {
    console.error('Delete API error:', error);
    res.status(500).json({
      error: 'Failed to delete document',
      message: error.message
    });
  }
});

/**
 * POST /api/search/index
 * Index a document for search
 */
router.post('/index', async (req, res) => {
  try {
    const { filePath } = req.body;

    if (!filePath || typeof filePath !== 'string') {
      return res.status(400).json({
        error: 'Invalid file path',
        message: 'filePath must be a non-empty string'
      });
    }

    // Index the document
    const result = await documentIndexer.indexDocument(filePath);

    res.json({
      success: result.success,
      documentId: result.documentId,
      operation: result.operation,
      message: result.message,
      chunksIndexed: result.chunksIndexed
    });

  } catch (error) {
    console.error('Index API error:', error);
    res.status(500).json({
      error: 'Failed to index document',
      message: error.message
    });
  }
});

/**
 * POST /api/search/hybrid
 * Perform hybrid search combining text and vector similarity
 */
router.post('/hybrid', async (req, res) => {
  try {
    const {
      query,
      filters = {},
      limit = 10,
      textWeight = 0.6,
      vectorWeight = 0.4
    } = req.body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({
        error: 'Invalid query parameter',
        message: 'Query must be a non-empty string'
      });
    }

    // Perform text search
    const textSearchOptions = {
      query: query.trim(),
      filters,
      size: limit * 2,
      sortBy: 'relevance',
      sortOrder: 'desc'
    };

    const textResults = await openSearchService.searchDocuments(textSearchOptions);

    // Perform vector search (assuming we have embeddings)
    let vectorResults = [];
    try {
      // For now, we'll use a simple approach - in production you'd get embeddings from your ML service
      // This is a placeholder for vector search integration
      vectorResults = await openSearchService.searchByVector(
        generateQueryVector(query.trim()), // Placeholder function
        limit * 2
      );
    } catch (vectorError) {
      console.warn('Vector search failed, falling back to text search only:', vectorError);
    }

    // Combine and deduplicate results
    const combinedResults = new Map();
    const processedTextResults = textResults.results.map(result => ({
      ...result,
      searchType: 'text',
      weightedScore: result.score * textWeight
    }));

    const processedVectorResults = vectorResults.map(result => ({
      ...result,
      searchType: 'vector',
      weightedScore: result.score * vectorWeight
    }));

    // Add text results
    for (const result of processedTextResults) {
      combinedResults.set(result.document.documentId, result);
    }

    // Add or merge vector results
    for (const result of processedVectorResults) {
      const existing = combinedResults.get(result.document.documentId);
      if (existing) {
        // Merge results, keeping the higher weighted score
        existing.weightedScore = Math.max(existing.weightedScore, result.weightedScore);
        existing.combinedTypes = [existing.searchType, result.searchType];
      } else {
        combinedResults.set(result.document.documentId, result);
      }
    }

    // Convert to array and sort by weighted score
    const finalResults = Array.from(combinedResults.values())
      .sort((a, b) => b.weightedScore - a.weightedScore)
      .slice(0, limit)
      .map(result => ({
        documentId: result.document.documentId,
        chunkId: result.document.id,
        content: result.document.content,
        title: result.document.title,
        source: result.document.source,
        sourceType: result.document.sourceType,
        score: result.weightedScore,
        searchTypes: result.combinedTypes || [result.searchType],
        highlights: result.highlights,
        metadata: result.document.metadata,
        chunkInfo: {
          index: result.document.chunkIndex,
          total: result.document.totalChunks
        }
      }));

    res.json({
      success: true,
      query: query.trim(),
      searchType: 'hybrid',
      weights: { text: textWeight, vector: vectorWeight },
      total: finalResults.length,
      results: finalResults
    });

  } catch (error) {
    console.error('Hybrid search API error:', error);
    res.status(500).json({
      error: 'Hybrid search failed',
      message: error.message
    });
  }
});

/**
 * Placeholder function to generate query vectors
 * In production, this would call your embedding service
 */
function generateQueryVector(query) {
  // This is a simplified placeholder
  // In production, you would call your embedding model
  const vector = new Array(768).fill(0);
  const words = query.toLowerCase().split(' ');

  // Simple hash-based vector generation (not for production)
  words.forEach((word, index) => {
    const hash = word.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    vector[index % vector.length] = (hash % 200 - 100) / 100; // Normalize to -1 to 1
  });

  return vector;
}

// In-memory analytics storage (in production, use a proper database)
const searchAnalytics = {
  totalSearches: 0,
  searchTypes: { text: 0, vector: 0, hybrid: 0 },
  avgResponseTime: 0,
  popularQueries: new Map(),
  performanceMetrics: [],
  lastReset: new Date().toISOString()
};

/**
 * POST /api/search/analytics/track
 * Track search analytics
 */
router.post('/analytics/track', async (req, res) => {
  try {
    const {
      query,
      searchType,
      resultCount,
      responseTime,
      filters = {},
      userId = 'anonymous'
    } = req.body;

    // Update global metrics
    searchAnalytics.totalSearches++;
    searchAnalytics.searchTypes[searchType] = (searchAnalytics.searchTypes[searchType] || 0) + 1;

    // Update average response time
    const currentAvg = searchAnalytics.avgResponseTime;
    const newCount = searchAnalytics.totalSearches;
    searchAnalytics.avgResponseTime = ((currentAvg * (newCount - 1)) + responseTime) / newCount;

    // Track popular queries
    const queryKey = query.toLowerCase().trim();
    searchAnalytics.popularQueries.set(
      queryKey,
      (searchAnalytics.popularQueries.get(queryKey) || 0) + 1
    );

    // Store performance metrics (keep last 1000)
    searchAnalytics.performanceMetrics.push({
      timestamp: new Date().toISOString(),
      query: queryKey,
      searchType,
      resultCount,
      responseTime,
      filtersCount: Object.keys(filters).length,
      userId
    });

    if (searchAnalytics.performanceMetrics.length > 1000) {
      searchAnalytics.performanceMetrics = searchAnalytics.performanceMetrics.slice(-1000);
    }

    res.json({
      success: true,
      message: 'Analytics tracked successfully'
    });

  } catch (error) {
    console.error('Analytics tracking error:', error);
    res.status(500).json({
      error: 'Failed to track analytics',
      message: error.message
    });
  }
});

/**
 * GET /api/search/analytics
 * Get search analytics and performance metrics
 */
router.get('/analytics', async (req, res) => {
  try {
    const { period = '24h' } = req.query;

    // Filter performance metrics by time period
    const now = new Date();
    let periodMs;

    switch (period) {
      case '1h':
        periodMs = 60 * 60 * 1000;
        break;
      case '24h':
        periodMs = 24 * 60 * 60 * 1000;
        break;
      case '7d':
        periodMs = 7 * 24 * 60 * 60 * 1000;
        break;
      case '30d':
        periodMs = 30 * 24 * 60 * 60 * 1000;
        break;
      default:
        periodMs = 24 * 60 * 60 * 1000;
    }

    const periodStart = new Date(now.getTime() - periodMs);
    const periodMetrics = searchAnalytics.performanceMetrics.filter(
      metric => new Date(metric.timestamp) >= periodStart
    );

    // Calculate period-specific stats
    const periodStats = {
      totalSearches: periodMetrics.length,
      avgResponseTime: periodMetrics.length > 0
        ? periodMetrics.reduce((sum, m) => sum + m.responseTime, 0) / periodMetrics.length
        : 0,
      searchTypeBreakdown: {},
      topQueries: [],
      performanceDistribution: {
        fast: 0,    // < 100ms
        medium: 0,  // 100-500ms
        slow: 0,    // 500-2000ms
        verySlow: 0 // > 2000ms
      }
    };

    // Calculate search type breakdown
    periodMetrics.forEach(metric => {
      periodStats.searchTypeBreakdown[metric.searchType] =
        (periodStats.searchTypeBreakdown[metric.searchType] || 0) + 1;

      // Performance distribution
      if (metric.responseTime < 100) periodStats.performanceDistribution.fast++;
      else if (metric.responseTime < 500) periodStats.performanceDistribution.medium++;
      else if (metric.responseTime < 2000) periodStats.performanceDistribution.slow++;
      else periodStats.performanceDistribution.verySlow++;
    });

    // Get top queries
    const queryCounts = {};
    periodMetrics.forEach(metric => {
      queryCounts[metric.query] = (queryCounts[metric.query] || 0) + 1;
    });

    periodStats.topQueries = Object.entries(queryCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([query, count]) => ({ query, count }));

    // Overall analytics
    const overallStats = {
      totalSearches: searchAnalytics.totalSearches,
      searchTypes: searchAnalytics.searchTypes,
      avgResponseTime: Math.round(searchAnalytics.avgResponseTime),
      topQueries: Array.from(searchAnalytics.popularQueries.entries())
        .sort(([,a], [,b]) => b - a)
        .slice(0, 20)
        .map(([query, count]) => ({ query, count })),
      lastReset: searchAnalytics.lastReset
    };

    res.json({
      success: true,
      period,
      periodStart: periodStart.toISOString(),
      periodEnd: now.toISOString(),
      overall: overallStats,
      period: periodStats
    });

  } catch (error) {
    console.error('Analytics retrieval error:', error);
    res.status(500).json({
      error: 'Failed to retrieve analytics',
      message: error.message
    });
  }
});

/**
 * POST /api/search/analytics/reset
 * Reset search analytics (admin only)
 */
router.post('/analytics/reset', async (req, res) => {
  try {
    // Reset all analytics
    searchAnalytics.totalSearches = 0;
    searchAnalytics.searchTypes = { text: 0, vector: 0, hybrid: 0 };
    searchAnalytics.avgResponseTime = 0;
    searchAnalytics.popularQueries.clear();
    searchAnalytics.performanceMetrics = [];
    searchAnalytics.lastReset = new Date().toISOString();

    res.json({
      success: true,
      message: 'Analytics reset successfully',
      timestamp: searchAnalytics.lastReset
    });

  } catch (error) {
    console.error('Analytics reset error:', error);
    res.status(500).json({
      error: 'Failed to reset analytics',
      message: error.message
    });
  }
});

/**
 * GET /api/search/performance
 * Get real-time performance metrics
 */
router.get('/performance', async (req, res) => {
  try {
    // Get OpenSearch cluster stats
    let clusterStats = null;
    try {
      // This would normally call OpenSearch cluster stats
      clusterStats = {
        status: 'yellow', // placeholder
        nodes: 1,
        indices: 1
      };
    } catch (error) {
      console.warn('Failed to get cluster stats:', error);
    }

    // Get recent performance metrics (last hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentMetrics = searchAnalytics.performanceMetrics.filter(
      metric => new Date(metric.timestamp) >= oneHourAgo
    );

    const performanceStats = {
      searchesPerMinute: recentMetrics.length / 60,
      avgResponseTime: recentMetrics.length > 0
        ? recentMetrics.reduce((sum, m) => sum + m.responseTime, 0) / recentMetrics.length
        : 0,
      errorRate: recentMetrics.filter(m => m.responseTime > 5000).length / Math.max(recentMetrics.length, 1),
      peakConcurrentSearches: Math.max(...recentMetrics.map(m => 1), 0) // Simplified
    };

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      cluster: clusterStats,
      performance: performanceStats,
      uptime: process.uptime(),
      memory: process.memoryUsage()
    });

  } catch (error) {
    console.error('Performance metrics error:', error);
    res.status(500).json({
      error: 'Failed to get performance metrics',
      message: error.message
    });
  }
});

/**
 * POST /api/index/directory
 * Index all documents in a directory
 */
router.post('/index/directory', async (req, res) => {
  try {
    const { directoryPath, recursive = true, config } = req.body;

    if (!directoryPath || typeof directoryPath !== 'string') {
      return res.status(400).json({
        error: 'Invalid directory path',
        message: 'directoryPath must be a non-empty string'
      });
    }

    // Create indexing job
    const jobId = `dir_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const job = {
      id: jobId,
      type: 'directory',
      status: 'running',
      directoryPath,
      recursive,
      config,
      startedAt: new Date().toISOString(),
      documents: [],
      totalDocuments: 0,
      completedDocuments: 0,
      failedDocuments: 0
    };

    // Store job (in production, use database)
    activeJobs.set(jobId, job);

    // Start background indexing process
    processDirectoryIndexing(jobId, directoryPath, recursive, config);

    res.json(job);

  } catch (error) {
    console.error('Directory indexing API error:', error);
    res.status(500).json({
      error: 'Failed to start directory indexing',
      message: error.message
    });
  }
});

/**
 * POST /api/index/files
 * Index uploaded files
 */
router.post('/index/files', upload.array('files'), async (req, res) => {
  try {
    const files = req.files;
    const config = req.body.config ? JSON.parse(req.body.config) : {};

    if (!files || files.length === 0) {
      return res.status(400).json({
        error: 'No files provided',
        message: 'At least one file must be uploaded'
      });
    }

    // Create indexing job
    const jobId = `files_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const job = {
      id: jobId,
      type: 'files',
      status: 'running',
      files: files.map(f => f.originalname),
      config,
      startedAt: new Date().toISOString(),
      documents: [],
      totalDocuments: files.length,
      completedDocuments: 0,
      failedDocuments: 0
    };

    // Store job
    activeJobs.set(jobId, job);

    // Start background indexing process
    processFilesIndexing(jobId, files, config);

    res.json(job);

  } catch (error) {
    console.error('Files indexing API error:', error);
    res.status(500).json({
      error: 'Failed to start files indexing',
      message: error.message
    });
  }
});

/**
 * GET /api/index/job/:jobId
 * Get indexing job status
 */
router.get('/index/job/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = activeJobs.get(jobId);
    if (!job) {
      return res.status(404).json({
        error: 'Job not found',
        message: `No job found with ID: ${jobId}`
      });
    }

    res.json(job);

  } catch (error) {
    console.error('Job status API error:', error);
    res.status(500).json({
      error: 'Failed to get job status',
      message: error.message
    });
  }
});

/**
 * DELETE /api/index/job/:jobId
 * Cancel indexing job
 */
router.delete('/index/job/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    const job = activeJobs.get(jobId);
    if (!job) {
      return res.status(404).json({
        error: 'Job not found',
        message: `No job found with ID: ${jobId}`
      });
    }

    if (job.status === 'running') {
      job.status = 'cancelled';
      job.completedAt = new Date().toISOString();
    }

    res.json({
      success: true,
      message: 'Job cancelled successfully',
      job
    });

  } catch (error) {
    console.error('Job cancellation API error:', error);
    res.status(500).json({
      error: 'Failed to cancel job',
      message: error.message
    });
  }
});

/**
 * GET /api/index/jobs
 * Get all active indexing jobs
 */
router.get('/index/jobs', async (req, res) => {
  try {
    const jobs = Array.from(activeJobs.values());
    res.json({
      jobs,
      total: jobs.length,
      running: jobs.filter(j => j.status === 'running').length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length
    });

  } catch (error) {
    console.error('Jobs list API error:', error);
    res.status(500).json({
      error: 'Failed to get jobs list',
      message: error.message
    });
  }
});
router.get('/health', async (req, res) => {
  try {
    const health = await documentIndexer.healthCheck();

    const status = health.openSearch && health.localStorage ? 'healthy' : 'degraded';
    const statusCode = status === 'healthy' ? 200 : 503;

    res.status(statusCode).json({
      status,
      timestamp: new Date().toISOString(),
      services: health
    });

  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

/**
 * Helper function to generate search facets
 */
async function generateFacets(query, filters) {
  try {
    // Get aggregations for filters
    const aggregationQuery = {
      size: 0,
      query: {
        bool: {
          must: query ? [{ multi_match: { query, fields: ['content', 'title'] } }] : [],
          filter: []
        }
      },
      aggs: {
        sourceType: { terms: { field: 'sourceType', size: 10 } },
        fileType: { terms: { field: 'metadata.fileType', size: 10 } },
        author: { terms: { field: 'metadata.author', size: 10 } },
        tags: { terms: { field: 'metadata.tags', size: 10 } }
      }
    };

    const response = await openSearchService['client'].search({
      index: openSearchService['indexName'],
      body: aggregationQuery
    });

    return {
      sourceType: response.body.aggregations?.sourceType?.buckets || [],
      fileType: response.body.aggregations?.fileType?.buckets || [],
      author: response.body.aggregations?.author?.buckets || [],
      tags: response.body.aggregations?.tags?.buckets || []
    };

  } catch (error) {
    console.error('Facets generation error:', error);
    return {};
  }
}

// Background processing functions
async function processDirectoryIndexing(jobId, directoryPath, recursive, config) {
  try {
    const job = activeJobs.get(jobId);
    if (!job) return;

    // Simulate directory scanning and indexing
    // In production, this would use the actual document indexer
    console.log(`Starting directory indexing: ${directoryPath}`);

    // Simulate finding documents
    const mockDocuments = [
      'document1.pdf',
      'document2.docx',
      'notes.txt',
      'report.md'
    ];

    job.totalDocuments = mockDocuments.length;

    // Process each document
    for (let i = 0; i < mockDocuments.length; i++) {
      const docName = mockDocuments[i];
      const filePath = `${directoryPath}/${docName}`;
      const document = {
        documentId: `${jobId}_${i}`,
        fileName: docName,
        filePath,
        status: 'running',
        openSearchIndexed: false,
        vectorIndexed: false,
        chunksIndexed: 0
      };

      job.documents.push(document);

      try {
        // Try to index using the document indexer (may be stub)
        const idxResult = await documentIndexer.indexDocument(filePath);
        document.status = idxResult && idxResult.success ? 'completed' : 'failed';
        document.openSearchIndexed = idxResult && idxResult.operation === 'indexed';
        document.chunksIndexed = idxResult && idxResult.chunksIndexed ? idxResult.chunksIndexed : 0;
        document.message = idxResult && idxResult.message ? idxResult.message : undefined;
      } catch (err) {
        console.error('Error indexing document', filePath, err);
        document.status = 'failed';
        document.message = err && err.message ? err.message : String(err);
      }

      job.completedDocuments++;

      // Simulate a small processing delay
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    job.status = 'completed';
    job.completedAt = new Date().toISOString();

    console.log(`Directory indexing completed: ${jobId}`);

  } catch (error) {
    console.error('Directory indexing failed:', error);
    const job = activeJobs.get(jobId);
    if (job) {
      job.status = 'failed';
      job.completedAt = new Date().toISOString();
    }
  }
}

async function processFilesIndexing(jobId, files, config) {
  try {
    const job = activeJobs.get(jobId);
    if (!job) return;

    console.log(`Starting files indexing: ${files.length} files`);

    // Process each uploaded file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const document = {
        documentId: `${jobId}_${i}`,
        fileName: file.originalname,
        filePath: file.path,
        status: 'running',
        openSearchIndexed: false,
        vectorIndexed: false,
        chunksIndexed: 0
      };

      job.documents.push(document);

      try {
        // Try to index using the document indexer (may be stub)
        const idxResult = await documentIndexer.indexDocument(file.path);
        document.status = idxResult && idxResult.success ? 'completed' : 'failed';
        document.openSearchIndexed = idxResult && idxResult.operation === 'indexed';
        document.chunksIndexed = idxResult && idxResult.chunksIndexed ? idxResult.chunksIndexed : 0;
        document.message = idxResult && idxResult.message ? idxResult.message : undefined;
      } catch (err) {
        console.error('Error indexing file', file.path, err);
        document.status = 'failed';
        document.message = err && err.message ? err.message : String(err);
      }

      job.completedDocuments++;

      // Simulate a small processing delay
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    job.status = 'completed';
    job.completedAt = new Date().toISOString();

    console.log(`Files indexing completed: ${jobId}`);

  } catch (error) {
    console.error('Files indexing failed:', error);
    const job = activeJobs.get(jobId);
    if (job) {
      job.status = 'failed';
      job.completedAt = new Date().toISOString();
    }
  }
}

module.exports = router;
