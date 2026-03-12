import { Client } from '@opensearch-project/opensearch';

export interface DocumentChunk {
  id: string;
  documentId: string;
  content: string;
  title?: string;
  source: string;
  sourceType: string;
  chunkIndex: number;
  totalChunks: number;
  metadata: {
    author?: string;
    createdAt?: string;
    modifiedAt?: string;
    fileType?: string;
    url?: string;
    tags?: string[];
    [key: string]: any;
  };
  embedding?: number[];
  score?: number;
}

export interface SearchResult {
  document: DocumentChunk;
  highlights?: string[];
  score: number;
}

export interface SearchFilters {
  sourceType?: string[];
  fileType?: string[];
  author?: string[];
  dateRange?: {
    from: string;
    to: string;
  };
  tags?: string[];
}

export interface SearchOptions {
  query: string;
  filters?: SearchFilters;
  from?: number;
  size?: number;
  sortBy?: 'relevance' | 'date' | 'source';
  sortOrder?: 'asc' | 'desc';
}

export class OpenSearchService {
  private client: Client;
  private readonly indexName: string;
  private readonly host: string;
  private readonly port: number;
  private readonly protocol: string;

  constructor(host: string = process.env.OPENSEARCH_HOST || 'opensearch', port: number = Number(process.env.OPENSEARCH_PORT || 9200), indexName: string = process.env.OPENSEARCH_INDEX || 'documents') {
    this.host = host;
    this.port = port;
    this.indexName = indexName;

    // Determine protocol (http or https) via env var for flexible Docker vs local dev setups
    this.protocol = (process.env.OPENSEARCH_PROTOCOL || 'https').toLowerCase();

    const nodeUrl = `${this.protocol}://${this.host}:${this.port}`;

    const clientOptions: any = {
      node: nodeUrl,
      maxRetries: 5,
      requestTimeout: 60000,
      pingTimeout: 3000,
    };

    // In development Docker envs OpenSearch often uses self-signed certificates.
    // Allow skipping certificate verification for local development via OPENSEARCH_SKIP_TLS_VERIFY=true
    if (this.protocol === 'https') {
      const skipVerify = (process.env.OPENSEARCH_SKIP_TLS_VERIFY || 'true') === 'true';
      clientOptions.ssl = { rejectUnauthorized: !skipVerify };
    }

    this.client = new Client(clientOptions);

    console.log(`OpenSearchService connecting to ${nodeUrl} (index: ${this.indexName})`);
  }

  /**
   * Initialize the OpenSearch index with proper mappings
   */
  async initializeIndex(): Promise<void> {
    try {
      // Check if index exists
      const exists = await this.client.indices.exists({ index: this.indexName });

      if (!exists.body) {
        // Create index with optimized mappings for document search
        await this.client.indices.create({
          index: this.indexName,
          body: {
            settings: {
              number_of_shards: 1,
              number_of_replicas: 0,
              analysis: {
                analyzer: {
                  custom_analyzer: {
                    type: 'custom',
                    tokenizer: 'standard',
                    filter: ['lowercase', 'stop', 'porter2']
                  }
                }
              }
            },
            mappings: {
              properties: {
                documentId: { type: 'keyword' },
                content: {
                  type: 'text',
                  analyzer: 'custom_analyzer',
                  fields: {
                    keyword: { type: 'keyword' }
                  }
                },
                title: {
                  type: 'text',
                  analyzer: 'custom_analyzer',
                  fields: {
                    keyword: { type: 'keyword' }
                  }
                },
                source: { type: 'keyword' },
                sourceType: { type: 'keyword' },
                chunkIndex: { type: 'integer' },
                totalChunks: { type: 'integer' },
                metadata: {
                  properties: {
                    author: { type: 'keyword' },
                    createdAt: { type: 'date' },
                    modifiedAt: { type: 'date' },
                    fileType: { type: 'keyword' },
                    url: { type: 'keyword' },
                    tags: { type: 'keyword' }
                  }
                },
                embedding: {
                  type: 'dense_vector',
                  dims: 768,
                  index: true,
                  similarity: 'cosine'
                },
                indexedAt: { type: 'date' }
              }
            }
          }
        });

        console.log(`✅ OpenSearch index '${this.indexName}' created successfully`);
      } else {
        console.log(`ℹ️  OpenSearch index '${this.indexName}' already exists`);
      }
    } catch (error) {
      console.error('❌ Failed to initialize OpenSearch index:', error);
      throw error;
    }
  }

  /**
   * Index a document chunk
   */
  async indexDocument(document: DocumentChunk): Promise<void> {
    try {
      const body = {
        documentId: document.documentId,
        content: document.content,
        title: document.title,
        source: document.source,
        sourceType: document.sourceType,
        chunkIndex: document.chunkIndex,
        totalChunks: document.totalChunks,
        metadata: document.metadata,
        embedding: document.embedding,
        indexedAt: new Date().toISOString()
      };

      await this.client.index({
        index: this.indexName,
        id: document.id,
        body,
        refresh: true // Make document immediately searchable
      });

      console.log(`✅ Document chunk indexed: ${document.id}`);
    } catch (error) {
      console.error('❌ Failed to index document:', error);
      throw error;
    }
  }

  /**
   * Index multiple document chunks in bulk
   */
  async indexDocuments(documents: DocumentChunk[]): Promise<void> {
    if (documents.length === 0) return;

    try {
      const body = documents.flatMap(doc => [
        { index: { _index: this.indexName, _id: doc.id } },
        {
          documentId: doc.documentId,
          content: doc.content,
          title: doc.title,
          source: doc.source,
          sourceType: doc.sourceType,
          chunkIndex: doc.chunkIndex,
          totalChunks: doc.totalChunks,
          metadata: doc.metadata,
          embedding: doc.embedding,
          indexedAt: new Date().toISOString()
        }
      ]);

      const response = await this.client.bulk({ body, refresh: true });

      if (response.body.errors) {
        const failedItems = response.body.items.filter((item: any) => item.index?.error);
        console.warn(`⚠️  ${failedItems.length} documents failed to index`);
      } else {
        console.log(`✅ ${documents.length} document chunks indexed successfully`);
      }
    } catch (error) {
      console.error('❌ Failed to bulk index documents:', error);
      throw error;
    }
  }

  /**
   * Perform advanced text search with filters
   */
  async searchDocuments(options: SearchOptions): Promise<{ results: SearchResult[]; total: number; took: number }> {
    try {
      const {
        query,
        filters = {},
        from = 0,
        size = 10,
        sortBy = 'relevance',
        sortOrder = 'desc'
      } = options;

      // Build the search query
      const must: any[] = [];
      const filter: any[] = [];

      // Main text search
      if (query.trim()) {
        must.push({
          multi_match: {
            query: query.trim(),
            fields: ['content^3', 'title^2', 'metadata.tags'],
            type: 'best_fields',
            tie_breaker: 0.3,
            minimum_should_match: '75%'
          }
        });
      }

      // Apply filters
      if (filters.sourceType?.length) {
        filter.push({
          terms: { sourceType: filters.sourceType }
        });
      }

      if (filters.fileType?.length) {
        filter.push({
          terms: { 'metadata.fileType': filters.fileType }
        });
      }

      if (filters.author?.length) {
        filter.push({
          terms: { 'metadata.author': filters.author }
        });
      }

      if (filters.dateRange) {
        filter.push({
          range: {
            'metadata.createdAt': {
              gte: filters.dateRange.from,
              lte: filters.dateRange.to
            }
          }
        });
      }

      if (filters.tags?.length) {
        filter.push({
          terms: { 'metadata.tags': filters.tags }
        });
      }

      // Build sort configuration
      let sort: any[] = [];
      switch (sortBy) {
        case 'date':
          sort.push({ 'metadata.createdAt': { order: sortOrder } });
          break;
        case 'source':
          sort.push({ source: { order: sortOrder } });
          break;
        default: // relevance
          sort.push({ _score: { order: sortOrder } });
      }

      const searchQuery = {
        query: {
          bool: {
            must,
            filter
          }
        },
        from,
        size,
        sort,
        highlight: {
          fields: {
            content: {
              fragment_size: 150,
              number_of_fragments: 3,
              pre_tags: ['<mark>'],
              post_tags: ['</mark>']
            },
            title: {
              pre_tags: ['<mark>'],
              post_tags: ['</mark>']
            }
          }
        }
      };

      const response = await this.client.search({
        index: this.indexName,
        body: searchQuery
      });

      // Process results
      const results: SearchResult[] = response.body.hits.hits.map((hit: any) => ({
        document: {
          id: hit._id,
          ...hit._source
        } as DocumentChunk,
        highlights: this.extractHighlights(hit.highlight),
        score: hit._score
      }));

      return {
        results,
        total: response.body.hits.total.value,
        took: response.body.took
      };
    } catch (error) {
      console.error('❌ Search failed:', error);
      throw error;
    }
  }

  /**
   * Perform vector similarity search (for hybrid search)
   */
  async searchByVector(vector: number[], limit: number = 10): Promise<SearchResult[]> {
    try {
      const response = await this.client.search({
        index: this.indexName,
        body: {
          query: {
            script_score: {
              query: { match_all: {} },
              script: {
                source: "cosineSimilarity(params.query_vector, 'embedding') + 1.0",
                params: { query_vector: vector }
              }
            }
          },
          size: limit,
          _source: ['documentId', 'content', 'title', 'source', 'sourceType', 'metadata']
        }
      });

      return response.body.hits.hits.map((hit: any) => ({
        document: {
          id: hit._id,
          ...hit._source
        } as DocumentChunk,
        score: hit._score
      }));
    } catch (error) {
      console.error('❌ Vector search failed:', error);
      throw error;
    }
  }

  /**
   * Delete a document by ID
   */
  async deleteDocument(documentId: string): Promise<void> {
    try {
      await this.client.delete({
        index: this.indexName,
        id: documentId,
        refresh: true
      });
      console.log(`✅ Document deleted: ${documentId}`);
    } catch (error) {
      console.error('❌ Failed to delete document:', error);
      throw error;
    }
  }

  /**
   * Delete all documents from a source
   */
  async deleteDocumentsBySource(source: string): Promise<void> {
    try {
      await this.client.deleteByQuery({
        index: this.indexName,
        body: {
          query: {
            term: { source }
          }
        },
        refresh: true
      });
      console.log(`✅ Documents deleted for source: ${source}`);
    } catch (error) {
      console.error('❌ Failed to delete documents by source:', error);
      throw error;
    }
  }

  /**
   * Get index statistics
   */
  async getIndexStats(): Promise<any> {
    try {
      const response = await this.client.indices.stats({ index: this.indexName });
      return {
        totalDocuments: response.body.indices[this.indexName].total.docs.count,
        deletedDocuments: response.body.indices[this.indexName].total.docs.deleted,
        indexSize: response.body.indices[this.indexName].total.store.size_in_bytes,
        lastModified: new Date(response.body.indices[this.indexName].total.store.size_in_bytes)
      };
    } catch (error) {
      console.error('❌ Failed to get index stats:', error);
      throw error;
    }
  }

  /**
   * Check if OpenSearch is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.cluster.health();
      return response.body.status === 'green' || response.body.status === 'yellow';
    } catch (error) {
      console.error('❌ Health check failed:', error);
      return false;
    }
  }

  private extractHighlights(highlight: any): string[] {
    if (!highlight) return [];

    const highlights: string[] = [];

    if (highlight.content) {
      highlights.push(...highlight.content);
    }

    if (highlight.title) {
      highlights.push(...highlight.title);
    }

    return highlights;
  }
}

export default OpenSearchService;
