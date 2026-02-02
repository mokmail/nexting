import { DocumentChunk } from './documentLoader';

export interface EmbeddingEngineConfig {
  // Model configuration
  modelType: 'openai' | 'ollama' | 'local' | 'huggingface' | 'cohere';
  modelName: string;
  dimensions: number;
  maxTokens: number;
  
  // Processing configuration
  batchSize: number;
  maxConcurrency: number;
  timeoutMs: number;
  retryAttempts: number;
  retryDelayMs: number;
  
  // Quality configuration
  normalizeEmbeddings: boolean;
  cacheEnabled: boolean;
  cacheSize: number;
  qualityThreshold: number;
  
  // API configuration
  apiKey?: string;
  baseUrl?: string;
  organizationId?: string;
  
  // Advanced configuration
  useQuantization: boolean;
  compressionEnabled: boolean;
  metadataExtraction: boolean;
}

export interface EmbeddingResult {
  success: boolean;
  embedding: number[];
  metadata: EmbeddingMetadata;
  processingTime: number;
  error?: string;
}

export interface EmbeddingMetadata {
  modelType: string;
  modelName: string;
  dimensions: number;
  tokenCount: number;
  chunkIndex?: number;
  processedAt: Date;
  cacheHit: boolean;
  quality: number;
}

export interface BatchEmbeddingResult {
  success: boolean;
  results: EmbeddingResult[];
  metadata: BatchEmbeddingMetadata;
  processingTime: number;
  errors: string[];
}

export interface BatchEmbeddingMetadata {
  totalChunks: number;
  successfulEmbeddings: number;
  failedEmbeddings: number;
  averageProcessingTime: number;
  cacheHits: number;
  modelUsed: string;
}

export abstract class EmbeddingEngine {
  protected config: EmbeddingEngineConfig;
  protected cache: Map<string, number[]> | null = null;

  constructor(config: Partial<EmbeddingEngineConfig> = {}) {
    this.config = {
      modelType: 'openai',
      modelName: 'text-embedding-ada-002',
      dimensions: 1536,
      maxTokens: 8192,
      batchSize: 100,
      maxConcurrency: 5,
      timeoutMs: 30000,
      retryAttempts: 3,
      retryDelayMs: 1000,
      normalizeEmbeddings: true,
      cacheEnabled: true,
      cacheSize: 10000,
      qualityThreshold: 0.8,
      useQuantization: false,
      compressionEnabled: false,
      metadataExtraction: true,
      ...config
    };

    if (this.config.cacheEnabled) {
      this.cache = new Map();
    }
  }

  /**
   * Generate embedding for a single chunk
   */
  async embed(chunk: DocumentChunk): Promise<EmbeddingResult> {
    const startTime = Date.now();
    const cacheKey = this.generateCacheKey(chunk);

    try {
      // Check cache first
      if (this.cache && this.cache.has(cacheKey)) {
        const cachedEmbedding = this.cache.get(cacheKey)!;
        return {
          success: true,
          embedding: cachedEmbedding,
          metadata: {
            modelType: this.config.modelType,
            modelName: this.config.modelName,
            dimensions: this.config.dimensions,
            tokenCount: this.estimateTokenCount(chunk.content),
            chunkIndex: chunk.metadata.chunkIndex,
            processedAt: new Date(),
            cacheHit: true,
            quality: 1.0
          },
          processingTime: Date.now() - startTime
        };
      }

      // Generate embedding
      const embedding = await this.generateEmbedding(chunk.content);
      
      // Validate embedding
      if (!this.validateEmbedding(embedding)) {
        throw new Error('Generated embedding is invalid');
      }

      // Normalize if enabled
      let finalEmbedding = embedding;
      if (this.config.normalizeEmbeddings) {
        finalEmbedding = this.normalizeEmbedding(embedding);
      }

      // Cache the result
      if (this.cache) {
        this.cache.set(cacheKey, finalEmbedding);
        this.manageCacheSize();
      }

      return {
        success: true,
        embedding: finalEmbedding,
        metadata: {
          modelType: this.config.modelType,
          modelName: this.config.modelName,
          dimensions: this.config.dimensions,
          tokenCount: this.estimateTokenCount(chunk.content),
          chunkIndex: chunk.metadata.chunkIndex,
          processedAt: new Date(),
          cacheHit: false,
          quality: this.calculateQuality(finalEmbedding)
        },
        processingTime: Date.now() - startTime
      };

    } catch (error) {
      return {
        success: false,
        embedding: [],
        metadata: {
          modelType: this.config.modelType,
          modelName: this.config.modelName,
          dimensions: this.config.dimensions,
          tokenCount: 0,
          processedAt: new Date(),
          cacheHit: false,
          quality: 0
        },
        processingTime: Date.now() - startTime,
        error: error.message
      };
    }
  }

  /**
   * Generate embeddings for multiple chunks
   */
  async embedBatch(chunks: DocumentChunk[]): Promise<BatchEmbeddingResult> {
    const startTime = Date.now();
    const results: EmbeddingResult[] = [];
    const errors: string[] = [];

    // Process in batches
    for (let i = 0; i < chunks.length; i += this.config.batchSize) {
      const batch = chunks.slice(i, i + this.config.batchSize);
      
      try {
        const batchResults = await Promise.all(
          batch.map(chunk => this.embed(chunk))
        );
        
        results.push(...batchResults);
        
        // Collect errors
        batchResults.forEach(result => {
          if (!result.success && result.error) {
            errors.push(`Chunk ${result.metadata?.chunkIndex}: ${result.error}`);
          }
        });

      } catch (error) {
        errors.push(`Batch ${i}-${i + this.config.batchSize}: ${error.message}`);
      }
    }

    const successfulEmbeddings = results.filter(r => r.success).length;
    const failedEmbeddings = results.length - successfulEmbeddings;
    const averageProcessingTime = results.reduce((sum, r) => sum + r.processingTime, 0) / results.length;
    const cacheHits = results.filter(r => r.metadata.cacheHit).length;

    return {
      success: failedEmbeddings === 0,
      results,
      metadata: {
        totalChunks: chunks.length,
        successfulEmbeddings,
        failedEmbeddings,
        averageProcessingTime,
        cacheHits,
        modelUsed: `${this.config.modelType}/${this.config.modelName}`
      },
      processingTime: Date.now() - startTime,
      errors
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<EmbeddingEngineConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Reinitialize cache if settings changed
    if (newConfig.cacheEnabled !== undefined || newConfig.cacheSize !== undefined) {
      if (this.config.cacheEnabled) {
        this.cache = new Map();
      } else {
        this.cache = null;
      }
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): EmbeddingEngineConfig {
    return { ...this.config };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    if (this.cache) {
      this.cache.clear();
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate?: number } {
    if (!this.cache) {
      return { size: 0, maxSize: 0 };
    }

    return {
      size: this.cache.size,
      maxSize: this.config.cacheSize
    };
  }

  // Abstract methods to be implemented by concrete engines
  protected abstract generateEmbedding(text: string): Promise<number[]>;
  protected abstract validateEmbedding(embedding: number[]): boolean;

  // Protected helper methods
  protected generateCacheKey(chunk: DocumentChunk): string {
    return `${chunk.source.id}-${chunk.metadata.chunkIndex}-${this.createHash(chunk.content)}`;
  }

  protected createHash(content: string): string {
    // Simple hash function - in production, use a proper hash function
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  protected estimateTokenCount(text: string): number {
    // Rough estimation - in production, use proper tokenizers
    return Math.ceil(text.length / 4);
  }

  protected normalizeEmbedding(embedding: number[]): number[] {
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / norm);
  }

  protected calculateQuality(embedding: number[]): number {
    // Simple quality metric based on embedding characteristics
    const sum = embedding.reduce((a, b) => a + b, 0);
    const avg = sum / embedding.length;
    const variance = embedding.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0) / embedding.length;
    
    // Higher quality for embeddings with reasonable variance
    return Math.min(1.0, Math.max(0.0, 1.0 - (variance / 0.1)));
  }

  protected manageCacheSize(): void {
    if (!this.cache) return;

    while (this.cache.size > this.config.cacheSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      } else {
        break;
      }
    }
  }

  protected async retryWithBackoff<T>(
    operation: () => Promise<T>,
    attempts: number = this.config.retryAttempts
  ): Promise<T> {
    let lastError: Error;
    
    for (let i = 0; i < attempts; i++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        if (i < attempts - 1) {
          const delay = this.config.retryDelayMs * Math.pow(2, i);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError;
  }
}

// OpenAI Embedding Engine
export class OpenAIEmbeddingEngine extends EmbeddingEngine {
  constructor(config: Partial<EmbeddingEngineConfig> = {}) {
    super({
      modelType: 'openai',
      modelName: 'text-embedding-ada-002',
      dimensions: 1536,
      maxTokens: 8191,
      ...config
    });
  }

  protected async generateEmbedding(text: string): Promise<number[]> {
    return this.retryWithBackoff(async () => {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Organization': this.config.organizationId
        },
        body: JSON.stringify({
          input: text,
          model: this.config.modelName,
          encoding_format: 'float'
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs)
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.data[0].embedding;
    });
  }

  protected validateEmbedding(embedding: number[]): boolean {
    return Array.isArray(embedding) && 
           embedding.length === this.config.dimensions &&
           embedding.every(val => typeof val === 'number' && !isNaN(val));
  }
}

// Ollama Embedding Engine
export class OllamaEmbeddingEngine extends EmbeddingEngine {
  constructor(config: Partial<EmbeddingEngineConfig> = {}) {
    super({
      modelType: 'ollama',
      modelName: 'nomic-embed-text',
      dimensions: 768,
      maxTokens: 2048,
      ...config
    });
  }

  protected async generateEmbedding(text: string): Promise<number[]> {
    return this.retryWithBackoff(async () => {
      const response = await fetch(`${this.config.baseUrl || 'http://localhost:11434'}/api/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: this.config.modelName,
          prompt: text
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs)
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.embedding;
    });
  }

  protected validateEmbedding(embedding: number[]): boolean {
    return Array.isArray(embedding) && 
           embedding.length === this.config.dimensions &&
           embedding.every(val => typeof val === 'number' && !isNaN(val));
  }
}

// Local Embedding Engine
export class LocalEmbeddingEngine extends EmbeddingEngine {
  constructor(config: Partial<EmbeddingEngineConfig> = {}) {
    super({
      modelType: 'local',
      modelName: 'all-MiniLM-L6-v2',
      dimensions: 384,
      maxTokens: 512,
      ...config
    });
  }

  protected async generateEmbedding(text: string): Promise<number[]> {
    // In a real implementation, this would use a local embedding model
    // For now, return a mock embedding
    return this.generateMockEmbedding(text);
  }

  protected validateEmbedding(embedding: number[]): boolean {
    return Array.isArray(embedding) && 
           embedding.length === this.config.dimensions &&
           embedding.every(val => typeof val === 'number' && !isNaN(val));
  }

  private generateMockEmbedding(text: string): number[] {
    // Generate a deterministic mock embedding based on text hash
    const hash = this.createHash(text);
    const hashNumber = parseInt(hash, 36) || 0;
    const embedding = new Array(this.config.dimensions).fill(0);
    
    for (let i = 0; i < this.config.dimensions; i++) {
      embedding[i] = Math.sin(hashNumber + i) * 0.5 + 0.5;
    }
    
    // Normalize the embedding
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / norm);
  }
}

// Hugging Face Embedding Engine
export class HuggingFaceEmbeddingEngine extends EmbeddingEngine {
  constructor(config: Partial<EmbeddingEngineConfig> = {}) {
    super({
      modelType: 'huggingface',
      modelName: 'sentence-transformers/all-MiniLM-L6-v2',
      dimensions: 384,
      maxTokens: 512,
      ...config
    });
  }

  protected async generateEmbedding(text: string): Promise<number[]> {
    // In a real implementation, this would use Hugging Face's transformers library
    // For now, return a mock embedding similar to local engine
    return this.generateMockEmbedding(text);
  }

  protected validateEmbedding(embedding: number[]): boolean {
    return Array.isArray(embedding) && 
           embedding.length === this.config.dimensions &&
           embedding.every(val => typeof val === 'number' && !isNaN(val));
  }

  private generateMockEmbedding(text: string): number[] {
    // Generate a deterministic mock embedding
    const hash = this.createHash(text);
    const hashNumber = parseInt(hash, 36) || 0;
    const embedding = new Array(this.config.dimensions).fill(0);
    
    for (let i = 0; i < this.config.dimensions; i++) {
      embedding[i] = Math.cos(hashNumber + i) * 0.5 + 0.5;
    }
    
    // Normalize the embedding
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / norm);
  }
}

// Embedding Engine Factory
export class EmbeddingEngineFactory {
  static create(type: string, config: Partial<EmbeddingEngineConfig> = {}): EmbeddingEngine {
    switch (type.toLowerCase()) {
      case 'openai':
        return new OpenAIEmbeddingEngine(config);
      case 'ollama':
        return new OllamaEmbeddingEngine(config);
      case 'local':
        return new LocalEmbeddingEngine(config);
      case 'huggingface':
        return new HuggingFaceEmbeddingEngine(config);
      default:
        throw new Error(`Unsupported embedding engine type: ${type}`);
    }
  }

  static getSupportedTypes(): string[] {
    return ['openai', 'ollama', 'local', 'huggingface'];
  }

  static getDefaultConfig(type: string): Partial<EmbeddingEngineConfig> {
    switch (type.toLowerCase()) {
      case 'openai':
        return {
          modelType: 'openai',
          modelName: 'text-embedding-ada-002',
          dimensions: 1536,
          maxTokens: 8191
        };
      case 'ollama':
        return {
          modelType: 'ollama',
          modelName: 'nomic-embed-text',
          dimensions: 768,
          maxTokens: 2048
        };
      case 'local':
        return {
          modelType: 'local',
          modelName: 'all-MiniLM-L6-v2',
          dimensions: 384,
          maxTokens: 512
        };
      case 'huggingface':
        return {
          modelType: 'huggingface',
          modelName: 'sentence-transformers/all-MiniLM-L6-v2',
          dimensions: 384,
          maxTokens: 512
        };
      default:
        return {};
    }
  }
}
