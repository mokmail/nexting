
export type SourceType = 'SharePoint' | 'Confluence' | 'GitHub' | 'GitLab' | 'Slack' | 'InternalWiki' | 'DokuServer' | 'PDF' | 'LocalFiles';

export type VectorStoreType = 
  | 'indexeddb'           
  | 'chroma'              
  | 'faiss'               
  | 'pinecone'            
  | 'qdrant'              
  | 'weaviate'            
  | 'supabase'            
  | 'redis'               
  | 'milvus'              
  | 'elasticsearch';

export interface VectorStoreConfig {
  type: VectorStoreType;
  connectionString?: string;
  apiKey?: string;
  indexName?: string;
  dimensions?: number;
  distanceMetric?: 'cosine' | 'euclidean' | 'dotproduct';
  batchSize?: number;
  local?: boolean;
  embeddingEngine?: {
    provider: string;
    model: string;
    endpoint?: string;
    dimensions: number;
  };
}

export interface UserVectorStore {
  id: string;
  name: string;
  description?: string;
  config: VectorStoreConfig;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  documentCount?: number;
  size?: string;
  siloIds?: string[]; // Array of silo IDs that use this vector store
}

export interface VectorStoreManager {
  stores: UserVectorStore[];
  defaultStoreId?: string;
}

export type IndexingStep = 'Idle' | 'Fetching' | 'Processing' | 'Vectorizing' | 'Storing' | 'Completed' | 'Error';

export type AIProvider = 'openai' | 'anthropic' | 'gemini' | 'ollama' | 'lmstudio' | 'openwebui';

export interface IndexingStats {
  docsAdded: number;
  timeTakenMs: number;
  totalSizeChars: number;
  vectorsGenerated?: number;
  chunksCreated?: number;
  avgChunkSize?: number;
  sourceType?: SourceType;
  sourceUrl?: string;
  embeddingModel?: string;
  vectorStoreType?: string;
  siloName?: string;
  department?: string;
  fileSizeMB?: number;
  processingSpeed?: number; // chars per second
  embeddingSpeed?: number; // vectors per second
  successRate?: number; // percentage
  errors?: string[];
}

export interface IndexingJob {
  sourceType: SourceType;
  step: IndexingStep;
  progress: number;
  message: string;
  stats?: IndexingStats;
  targetSiloId?: string;
  startTime?: number;
  elapsedTime?: number;
}

export interface DataPackage {
  id: string;
  name: string;
  description: string;
  sourceType: SourceType;
  sourceUrl?: string;
  department: string;
  keywords: string[];
  documentCount: number;
  totalSize: string;
  createdAt: string;
  updatedAt: string;
  siloId: string;
  status: 'active' | 'archived' | 'processing';
  metadata?: Record<string, any>;
}

export interface Silo {
  id: string;
  name: string;
  category: string; 
  description: string;
  color: string;
  sources: SourceType[];
  departments: string[];
  keywords: string[];
  isGlobal?: boolean; // Global silo cannot be modified
  createdAt?: string;
  updatedAt?: string;
  // Container-focused statistics
  dataPackageCount?: number;
  totalDocuments?: number;
  totalSize?: string;
  lastUpdated?: string;
  // Content diversity metrics
  sourceTypeDistribution?: Record<SourceType, number>;
  departmentDistribution?: Record<string, number>;
  // DuckDB Database Configuration
  duckDBConfig?: {
    databasePath: string;
    tableName: string;
    embeddingDimension: number;
    isActive: boolean;
  };
  // Legacy vector store config for backward compatibility
  vectorStoreConfig?: VectorStoreConfig;
  vectorStoreId?: string;
  embeddingModel?: string;
  embeddingDimensions?: number;
}

export interface SourceConfiguration {
  sourceType: SourceType;
  endpoint: string;
  authToken: string;
  syncFrequency: 'hourly' | 'daily' | 'weekly' | 'manual';
  indexingDepth: number;
  lastIndexed?: string;
  githubOwner?: string;
  githubRepos?: string[];
  gitlabHost?: string;
  gitlabGroup?: string;
  gitlabProjects?: string[];
  dokuNamespace?: string;
  isEmbeddingEnabled: boolean;
  localFiles?: File[]; // Support for holding file references during the session
}

export interface Document {
  id: string;
  title: string;
  content: string;
  sourceType: SourceType;
  sourceUrl: string;
  department: string;
  lastUpdated: string;
  relevance?: number;
  siloId?: string;
  embedding?: number[]; 
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'User' | 'Manager';
  department: string;
  preferences: {
    summaryDetail: 'brief' | 'detailed' | 'technical';
    language: string;
    favoriteSources: SourceType[];
    aiProvider: AIProvider;
    aiModel: string;
    aiEndpoint: string;
    masterColor: string; 
    embeddingModel: string;
    vectorStoreConfig?: VectorStoreConfig;
    openWebUiApiKey?: string;
  };
}

export interface Group {
  id: string;
  name: string;
  members: number;
  permissions: string[];
  allowedSources: SourceType[];
}

export interface Department {
  id: string;
  name: string;
  headCount: number;
}

export interface CitationInfo {
  documentId: string;
  snippet: string;
  document: Document;
}

export interface TestResponseInfo {
  ok: boolean;
  status?: number;
  statusText?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface DiagnosticInfo {
  provider: AIProvider;
  status?: number;
  statusText?: string;
  body?: string;
  hint?: string;
  model?: string;
  version?: string;
  models?: any[];
  modelAccessible?: boolean;
  // Direct and proxy generate test responses (helps distinguish proxy vs server issues)
  directGenerate?: TestResponseInfo;
  proxyGenerate?: TestResponseInfo;
}

export interface SearchResult {
  answer: string;
  citations: CitationInfo[];
  suggestedFollowUps: string[];
  provider: AIProvider;
  model: string;
  diagnostics?: DiagnosticInfo;
} 

export interface SearchAnalytic {
  id: string;
  query: string;
  timestamp: string;
  sourcesUsed: SourceType[];
  resultCount: number;
  isSuccessful: boolean;
  siloId?: string;
}
