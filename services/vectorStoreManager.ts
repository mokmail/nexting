import { Document, VectorStoreType, VectorStoreConfig } from '../types';
import { RealChromaVectorStore } from './realChromaVectorStore';
import { RealFaissVectorStore } from './realFaissVectorStore';
import { DuckDBVectorStore, createDuckDBVectorStore } from './duckDBVectorStore';
import OllamaEmbeddings from './ollamaEmbeddings';
import { QuadrantVectorStore } from './quadrantVectorStore';
import { Neo4jVectorStore } from './neo4jVectorStore';

export interface VectorStore {
  name: string;
  type: VectorStoreType;
  description: string;
  features: string[];
  deployment: 'local' | 'cloud' | 'both';
  pricing: 'free' | 'freemium' | 'paid';
  browserCompatible: boolean;
  setupComplexity: 'easy' | 'medium' | 'hard';
}

// Vector Store Registry
export const VECTOR_STORES: Record<VectorStoreType, VectorStore> = {
  indexeddb: {
    name: 'IndexedDB',
    type: 'indexeddb',
    description: 'Built-in browser storage, no setup required',
    features: ['Browser-native', 'Persistent', 'No external dependencies', 'Secure'],
    deployment: 'local',
    pricing: 'free',
    browserCompatible: true,
    setupComplexity: 'easy'
  },
  chroma: {
    name: 'ChromaDB',
    type: 'chroma',
    description: 'Open-source vector database for AI applications',
    features: ['Local-first', 'In-memory + persistent', 'Python/JS client', 'Filtering'],
    deployment: 'local',
    pricing: 'free',
    browserCompatible: false,
    setupComplexity: 'medium'
  },
  faiss: {
    name: 'FAISS',
    type: 'faiss',
    description: 'Facebook AI Similarity Search, high-performance',
    features: ['Fastest search', 'In-memory', 'Multiple indexes', 'GPU support'],
    deployment: 'local',
    pricing: 'free',
    browserCompatible: false,
    setupComplexity: 'hard'
  },
  pinecone: {
    name: 'Pinecone',
    type: 'pinecone',
    description: 'Fully managed vector database service',
    features: ['Serverless', 'Auto-scaling', 'Managed service', 'Fast'],
    deployment: 'cloud',
    pricing: 'freemium',
    browserCompatible: false,
    setupComplexity: 'easy'
  },
  qdrant: {
    name: 'Qdrant',
    type: 'qdrant',
    description: 'Vector similarity search engine',
    features: ['Local + cloud', 'Rust-based', 'Advanced filtering', 'Quantization'],
    deployment: 'both',
    pricing: 'free',
    browserCompatible: false,
    setupComplexity: 'medium'
  },
  weaviate: {
    name: 'Weaviate',
    type: 'weaviate',
    description: 'Knowledge graph-based vector database',
    features: ['GraphQL API', 'Schema validation', 'Hybrid search', 'Modules'],
    deployment: 'both',
    pricing: 'freemium',
    browserCompatible: false,
    setupComplexity: 'medium'
  },
  supabase: {
    name: 'Supabase (pgvector)',
    type: 'supabase',
    description: 'PostgreSQL with pgvector extension',
    features: ['PostgreSQL', 'SQL queries', 'Real-time', 'Open source'],
    deployment: 'cloud',
    pricing: 'freemium',
    browserCompatible: false,
    setupComplexity: 'medium'
  },
  redis: {
    name: 'Redis (Redis Stack)',
    type: 'redis',
    description: 'In-memory data structure store with vector search',
    features: ['Fast', 'In-memory', 'Real-time', 'Cloud managed'],
    deployment: 'both',
    pricing: 'freemium',
    browserCompatible: false,
    setupComplexity: 'medium'
  },
  milvus: {
    name: 'Milvus',
    type: 'milvus',
    description: 'Open-source vector database for massive scale',
    features: ['Distributed', 'Cloud-native', 'Multiple indexes', 'GPU support'],
    deployment: 'both',
    pricing: 'free',
    browserCompatible: false,
    setupComplexity: 'hard'
  },
  elasticsearch: {
    name: 'Elasticsearch',
    type: 'elasticsearch',
    description: 'Search and analytics engine with vector support',
    features: ['Full-text search', 'Vector search', 'Scalable', 'Enterprise'],
    deployment: 'both',
    pricing: 'freemium',
    browserCompatible: false,
    setupComplexity: 'medium'
  }
};

// Vector Store Interface
export interface IVectorStore {
  addDocuments(documents: Document[]): Promise<void>;
  similaritySearch(query: number[], k: number, filter?: any): Promise<Document[]>;
  deleteDocuments(ids: string[]): Promise<void>;
  getStats(): Promise<{ count: number; size: string }>;
}

// IndexedDB Implementation (Current)
export class IndexedDBVectorStore implements IVectorStore {
  private dbName = 'NexusKnowledgeDB';
  private storeName = 'documents';
  
  async addDocuments(documents: Document[]): Promise<void> {
    // Use existing localDb service
    const { dbService } = await import('./localDb');
    await dbService.saveDocuments(documents);
  }

  async similaritySearch(query: number[], k: number, filter?: any): Promise<Document[]> {
    const { dbService } = await import('./localDb');
    const allDocs = await dbService.getAllDocuments();
    
    // Filter documents with embeddings
    const docsWithEmbeddings = allDocs.filter(doc => doc.embedding && doc.embedding.length > 0);
    
    // Apply filters if provided
    const filteredDocs = filter ? this.applyFilters(docsWithEmbeddings, filter) : docsWithEmbeddings;
    
    // Calculate cosine similarity
    const similarities = filteredDocs.map(doc => {
      if (!doc.embedding) return { doc, similarity: 0 };
      
      let dotProduct = 0;
      let normA = 0;
      let normB = 0;
      
      for (let i = 0; i < Math.min(query.length, doc.embedding.length); i++) {
        dotProduct += query[i] * doc.embedding[i];
        normA += query[i] * query[i];
        normB += doc.embedding[i] * doc.embedding[i];
      }
      
      normA = Math.sqrt(normA);
      normB = Math.sqrt(normB);
      const similarity = normA === 0 || normB === 0 ? 0 : dotProduct / (normA * normB);
      
      return { doc, similarity };
    });
    
    // Sort by similarity and return top k
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k)
      .map(item => item.doc);
  }

  async deleteDocuments(ids: string[]): Promise<void> {
    // Implementation for deleting documents by IDs
    console.log('Deleting documents:', ids);
  }

  async getStats(): Promise<{ count: number; size: string }> {
    const { dbService } = await import('./localDb');
    const docs = await dbService.getAllDocuments();
    const docsWithEmbeddings = docs.filter(doc => doc.embedding);
    
    return {
      count: docsWithEmbeddings.length,
      size: `${(JSON.stringify(docsWithEmbeddings).length / 1024 / 1024).toFixed(2)}MB`
    };
  }

  private applyFilters(documents: Document[], filter: any): Document[] {
    return documents.filter(doc => {
      if (filter.siloId && doc.siloId !== filter.siloId) return false;
      if (filter.sourceType && doc.sourceType !== filter.sourceType) return false;
      if (filter.department && doc.department !== filter.department) return false;
      return true;
    });
  }
}

// Real vector store implementations
export class ChromaVectorStore extends RealChromaVectorStore {
  constructor(config: VectorStoreConfig) {
    super(config);
  }
}

export class FaissVectorStore extends RealFaissVectorStore {
  constructor(config: VectorStoreConfig) {
    super(config);
  }
}

// Factory function to create vector store instances
export function createVectorStore(config: VectorStoreConfig): IVectorStore {
  switch (config.type) {
    case 'indexeddb':
      return new IndexedDBVectorStore();
    case 'chroma':
      return new ChromaVectorStore(config);
    case 'faiss':
      return new FaissVectorStore(config);
    case 'duckdb':
      // Create DuckDB vector store backed by Ollama embeddings by default
      try {
        const embeddings = new OllamaEmbeddings({ endpoint: (config.connectionString || undefined) });
        // Use connectionString as siloId when available
        const siloId = (config.indexName || config.connectionString || 'default').toString();
        return createDuckDBVectorStore(embeddings as any, siloId, { databasePath: config.connectionString || `./vectorstores/duckdb/${siloId}.duckdb` });
      } catch (e) {
        console.warn('Failed to initialize DuckDB vector store with Ollama embeddings:', e);
        // Fallback to in-memory DuckDBVectorStore without embeddings
        return new DuckDBVectorStore({ embedQuery: async () => [], embedDocuments: async () => [] } as any, { databasePath: config.connectionString || './vectorstores/duckdb/default.duckdb' });
      }
    case 'quadrant':
      return new QuadrantVectorStore(config);
    case 'neo4j':
      return new Neo4jVectorStore(config);
    case 'pinecone':
      throw new Error('Pinecone not implemented yet');
    case 'qdrant':
      throw new Error('Qdrant not implemented yet');
    case 'weaviate':
      throw new Error('Weaviate not implemented yet');
    case 'supabase':
      throw new Error('Supabase not implemented yet');
    case 'redis':
      throw new Error('Redis not implemented yet');
    case 'milvus':
      throw new Error('Milvus not implemented yet');
    case 'elasticsearch':
      throw new Error('Elasticsearch not implemented yet');
    default:
      throw new Error(`Unknown vector store type: ${config.type}`);
  }
}

// Vector Store Manager
export class VectorStoreManager {
  private currentStore: IVectorStore;
  private config: VectorStoreConfig;
  
  constructor(config: VectorStoreConfig) {
    this.config = config;
    this.currentStore = createVectorStore(config);
  }
  
  async addDocuments(documents: Document[]): Promise<void> {
    return this.currentStore.addDocuments(documents);
  }
  
  async similaritySearch(query: number[], k: number = 10, filter?: any): Promise<Document[]> {
    return this.currentStore.similaritySearch(query, k, filter);
  }
  
  async deleteDocuments(ids: string[]): Promise<void> {
    return this.currentStore.deleteDocuments(ids);
  }
  
  async getStats(): Promise<{ count: number; size: string }> {
    return this.currentStore.getStats();
  }
  
  getConfig(): VectorStoreConfig {
    return this.config;
  }
  
  async switchStore(newConfig: VectorStoreConfig): Promise<void> {
    this.config = newConfig;
    this.currentStore = createVectorStore(newConfig);
  }
}

// Default configurations for popular vector stores
export const DEFAULT_CONFIGS: Record<VectorStoreType, VectorStoreConfig> = {
  indexeddb: {
    type: 'indexeddb',
    dimensions: 768,
    distanceMetric: 'cosine',
    batchSize: 100
  },
  chroma: {
    type: 'chroma',
    connectionString: './vectorstores/chroma',  // Local storage path
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  faiss: {
    type: 'faiss',
    connectionString: './vectorstores/faiss',  // Local storage path
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  pinecone: {
    type: 'pinecone',
    apiKey: '',
    indexName: 'cio-knowledge',
    dimensions: 768,
    distanceMetric: 'cosine'
  },
  qdrant: {
    type: 'qdrant',
    connectionString: 'http://localhost:6333',
    indexName: 'cio-knowledge',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  weaviate: {
    type: 'weaviate',
    connectionString: 'http://localhost:8080',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  supabase: {
    type: 'supabase',
    connectionString: '',
    apiKey: '',
    dimensions: 768,
    distanceMetric: 'cosine'
  },
  redis: {
    type: 'redis',
    connectionString: 'redis://localhost:6379',
    dimensions: 768,
    distanceMetric: 'cosine'
  },
  milvus: {
    type: 'milvus',
    connectionString: 'http://localhost:19530',
    indexName: 'cio-knowledge',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  elasticsearch: {
    type: 'elasticsearch',
    connectionString: 'http://localhost:9200',
    indexName: 'cio-knowledge',
    dimensions: 768,
    distanceMetric: 'cosine'
  }
  ,
  duckdb: {
    type: 'duckdb',
    connectionString: './vectorstores/duckdb',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  quadrant: {
    type: 'quadrant',
    connectionString: 'http://localhost:8000',
    indexName: 'cio-knowledge',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  },
  neo4j: {
    type: 'neo4j',
    connectionString: 'http://localhost:7474',
    username: '',
    password: '',
    dimensions: 768,
    distanceMetric: 'cosine',
    local: true
  }
};
