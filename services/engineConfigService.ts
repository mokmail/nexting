import { DocumentLoaderConfig } from '../engines/documentLoader';
import { EmbeddingEngineConfig } from '../engines/embeddingEngine';

export interface EngineConfigService {
  // Configuration management
  getConfiguration(): Promise<{ loader: DocumentLoaderConfig; embedding: EmbeddingEngineConfig }>;
  saveConfiguration(config: { loader: DocumentLoaderConfig; embedding: EmbeddingEngineConfig }): Promise<void>;
  
  // Default configurations
  getDefaultLoaderConfig(): DocumentLoaderConfig;
  getDefaultEmbeddingConfig(type?: string): EmbeddingEngineConfig;
  
  // Validation
  validateLoaderConfig(config: DocumentLoaderConfig): { isValid: boolean; errors: string[] };
  validateEmbeddingConfig(config: EmbeddingEngineConfig): { isValid: boolean; errors: string[] };
  
  // Presets
  getLoaderPresets(): { name: string; description: string; config: DocumentLoaderConfig }[];
  getEmbeddingPresets(): { name: string; description: string; config: EmbeddingEngineConfig }[];
  
  // User preferences
  getUserPreferences(): Promise<{ preferredLoaderConfig?: DocumentLoaderConfig; preferredEmbeddingConfig?: EmbeddingEngineConfig }>;
  saveUserPreferences(prefs: { preferredLoaderConfig?: DocumentLoaderConfig; preferredEmbeddingConfig?: EmbeddingEngineConfig }): Promise<void>;
}

export class EngineConfigServiceImpl implements EngineConfigService {
  private readonly STORAGE_KEY = 'engine-configuration';
  private readonly USER_PREFS_KEY = 'engine-user-preferences';

  async getConfiguration(): Promise<{ loader: DocumentLoaderConfig; embedding: EmbeddingConfig }> {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      
      // Return defaults if no stored configuration
      return {
        loader: this.getDefaultLoaderConfig(),
        embedding: this.getDefaultEmbeddingConfig()
      };
    } catch (error) {
      console.error('Failed to load engine configuration:', error);
      return {
        loader: this.getDefaultLoaderConfig(),
        embedding: this.getDefaultEmbeddingConfig()
      };
    }
  }

  async saveConfiguration(config: { loader: DocumentLoaderConfig; embedding: EmbeddingConfig }): Promise<void> {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(config));
    } catch (error) {
      console.error('Failed to save engine configuration:', error);
      throw new Error('Failed to save configuration');
    }
  }

  getDefaultLoaderConfig(): DocumentLoaderConfig {
    return {
      maxFileSize: 50 * 1024 * 1024, // 50MB
      supportedExtensions: ['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf', '.xml', '.yaml', '.yml'],
      chunkSize: 1000,
      chunkOverlap: 200,
      extractMetadata: true,
      extractTables: true,
      extractImages: false,
      extractLinks: true,
      enableParallelProcessing: true,
      maxConcurrency: 5,
      timeoutMs: 30000,
      excludePatterns: ['*.tmp', '*.log', '*.cache', 'node_modules/*', '.git/*'],
      includePatterns: [],
      minChunkLength: 50,
      normalizeText: true,
      removeWhitespace: true,
      filterEmptyChunks: true
    };
  }

  getDefaultEmbeddingConfig(type: string = 'local'): EmbeddingEngineConfig {
    const configs: Record<string, EmbeddingEngineConfig> = {
      local: {
        modelType: 'local',
        modelName: 'all-MiniLM-L6-v2',
        dimensions: 384,
        maxTokens: 512,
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
        metadataExtraction: true
      },
      openai: {
        modelType: 'openai',
        modelName: 'text-embedding-ada-002',
        dimensions: 1536,
        maxTokens: 8191,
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
        metadataExtraction: true
      },
      ollama: {
        modelType: 'ollama',
        modelName: 'nomic-embed-text',
        dimensions: 768,
        maxTokens: 2048,
        batchSize: 50,
        maxConcurrency: 3,
        timeoutMs: 60000,
        retryAttempts: 2,
        retryDelayMs: 2000,
        normalizeEmbeddings: true,
        cacheEnabled: true,
        cacheSize: 5000,
        qualityThreshold: 0.7,
        useQuantization: false,
        compressionEnabled: false,
        metadataExtraction: true
      },
      huggingface: {
        modelType: 'huggingface',
        modelName: 'sentence-transformers/all-MiniLM-L6-v2',
        dimensions: 384,
        maxTokens: 512,
        batchSize: 50,
        maxConcurrency: 3,
        timeoutMs: 60000,
        retryAttempts: 2,
        retryDelayMs: 2000,
        normalizeEmbeddings: true,
        cacheEnabled: true,
        cacheSize: 5000,
        qualityThreshold: 0.7,
        useQuantization: false,
        compressionEnabled: false,
        metadataExtraction: true
      }
    };
    
    return configs[type] || configs.local;
  }

  validateLoaderConfig(config: DocumentLoaderConfig): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate file size
    if (config.maxFileSize <= 0) {
      errors.push('Max file size must be greater than 0');
    }

    // Validate chunk size
    if (config.chunkSize <= 0) {
      errors.push('Chunk size must be greater than 0');
    }

    // Validate chunk overlap
    if (config.chunkOverlap < 0) {
      errors.push('Chunk overlap cannot be negative');
    }

    if (config.chunkOverlap >= config.chunkSize) {
      errors.push('Chunk overlap must be less than chunk size');
    }

    // Validate concurrency
    if (config.maxConcurrency <= 0) {
      errors.push('Max concurrency must be greater than 0');
    }

    // Validate timeout
    if (config.timeoutMs <= 0) {
      errors.push('Timeout must be greater than 0');
    }

    // Validate min chunk length
    if (config.minChunkLength < 0) {
      errors.push('Min chunk length cannot be negative');
    }

    // Validate extensions
    if (!config.supportedExtensions || config.supportedExtensions.length === 0) {
      errors.push('At least one supported extension must be specified');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateEmbeddingConfig(config: EmbeddingConfig): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate model type
    const validTypes = ['openai', 'ollama', 'local', 'huggingface'];
    if (!validTypes.includes(config.modelType)) {
      errors.push(`Invalid model type. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate dimensions
    if (config.dimensions <= 0) {
      errors.push('Dimensions must be greater than 0');
    }

    // Validate max tokens
    if (config.maxTokens <= 0) {
      errors.push('Max tokens must be greater than 0');
    }

    // Validate batch size
    if (config.batchSize <= 0) {
      errors.push('Batch size must be greater than 0');
    }

    // Validate max concurrency
    if (config.maxConcurrency <= 0) {
      errors.push('Max concurrency must be greater than 0');
    }

    // Validate timeout
    if (config.timeoutMs <= 0) {
      errors.push('Timeout must be greater than 0');
    }

    // Validate retry attempts
    if (config.retryAttempts < 0) {
      errors.push('Retry attempts must be non-negative');
    }

    // Validate cache size
    if (config.cacheEnabled && config.cacheSize <= 0) {
      errors.push('Cache size must be greater than 0 when cache is enabled');
    }

    // Validate quality threshold
    if (config.qualityThreshold < 0 || config.qualityThreshold > 1) {
      errors.push('Quality threshold must be between 0 and 1');
    }

    // API key validation for cloud providers
    if ((config.modelType === 'openai' || config.modelType === 'huggingface') && !config.apiKey) {
      errors.push(`API key is required for ${config.modelType} provider`);
    }

    // Base URL validation for Ollama
    if (config.modelType === 'ollama' && !config.baseUrl) {
      errors.push('Base URL is required for Ollama provider');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  getLoaderPresets(): { name: string; description: string; config: DocumentLoaderConfig }[] {
    return [
      {
        name: 'Default',
        description: 'Balanced configuration for general use',
        config: this.getDefaultLoaderConfig()
      },
      {
        name: 'High Performance',
        description: 'Optimized for speed with larger chunks and concurrency',
        config: {
          ...this.getDefaultLoaderConfig(),
          chunkSize: 2000,
          chunkOverlap: 400,
          maxConcurrency: 10,
          enableParallelProcessing: true,
          minChunkLength: 100
        }
      },
      {
        name: 'Memory Efficient',
        description: 'Reduced memory usage with smaller chunks',
        config: {
          ...this.getDefaultLoaderConfig(),
          chunkSize: 500,
          chunkOverlap: 100,
          maxConcurrency: 2,
          minChunkLength: 25
        }
      },
      {
        name: 'Large Documents',
        description: 'Optimized for processing large files',
        config: {
          ...this.getDefaultLoaderConfig(),
          maxFileSize: 100 * 1024 * 1024, // 100MB
          chunkSize: 1500,
          chunkOverlap: 300,
          timeoutMs: 60000
        }
      }
    ];
  }

  getEmbeddingPresets(): { name: string; description: string; config: EmbeddingEngineConfig }[] {
    return [
      {
        name: 'Local Fast',
        description: 'Fast local embedding with minimal resource usage',
        config: this.getDefaultEmbeddingConfig('local')
      },
      {
        name: 'OpenAI Standard',
        description: 'Standard OpenAI embeddings with good quality',
        config: this.getDefaultEmbeddingConfig('openai')
      },
      {
        name: 'OpenAI Large',
        description: 'High-quality OpenAI embeddings for accuracy',
        config: {
          ...this.getDefaultEmbeddingConfig('openai'),
          modelName: 'text-embedding-3-large',
          dimensions: 3072
        }
      },
      {
        name: 'Ollama Local',
        description: 'Local Ollama embeddings for privacy',
        config: this.getDefaultEmbeddingConfig('ollama')
      },
      {
        name: 'Hugging Face Compact',
        description: 'Compact Hugging Face models for efficiency',
        config: this.getDefaultEmbeddingConfig('huggingface')
      }
    ];
  }

  async getUserPreferences(): Promise<{ preferredLoaderConfig?: DocumentLoaderConfig; preferredEmbeddingConfig?: EmbeddingConfig }> {
    try {
      const stored = localStorage.getItem(this.USER_PREFS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      return {};
    } catch (error) {
      console.error('Failed to load user preferences:', error);
      return {};
    }
  }

  async saveUserPreferences(prefs: { preferredLoaderConfig?: DocumentLoaderConfig; preferredEmbeddingConfig?: EmbeddingConfig }): Promise<void> {
    try {
      localStorage.setItem(this.USER_PREFS_KEY, JSON.stringify(prefs));
    } catch (error) {
      console.error('Failed to save user preferences:', error);
      throw new Error('Failed to save user preferences');
    }
  }
}

// Singleton instance
export const engineConfigService = new EngineConfigServiceImpl();
