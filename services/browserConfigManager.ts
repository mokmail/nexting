export interface AIEngineConfig {
  version: string;
  lastUpdated: string;
  updatedBy: string;
  aiProviders: {
    active: Record<string, boolean>;
    configurations: Record<string, ProviderConfig>;
  };
  embeddingEngines: {
    active: Record<string, boolean>;
    configurations: Record<string, EmbeddingEngineConfig>;
  };
  vectorStores: {
    active: Record<string, boolean>;
    configurations: Record<string, VectorStoreConfig>;
  };
  documentLoaders: {
    active: Record<string, boolean>;
    configurations: Record<string, DocumentLoaderConfig>;
  };
  sources: {
    enabled: string[];
    configurations: Record<string, SourceConfig>;
  };
  globalSettings: {
    defaultAIProvider: string;
    defaultAIModel: string;
    defaultEmbeddingProvider: string;
    defaultEmbeddingModel: string;
    defaultVectorStore: string;
    searchSettings: SearchSettings;
    uiSettings: UISettings;
    securitySettings: SecuritySettings;
  };
  metadata: {
    schemaVersion: string;
    compatibility: CompatibilityInfo;
    backup: BackupConfig;
    migration: MigrationInfo;
  };
}

export interface ProviderConfig {
  enabled: boolean;
  endpoint: string;
  models: string[];
  defaultModel: string;
  requiresAuth: boolean;
  apiKey?: string;
  status: 'connected' | 'disconnected' | 'testing';
  lastTested: string | null;
}

export interface EmbeddingEngineConfig {
  enabled: boolean;
  endpoint: string;
  models: ModelInfo[];
  defaultModel: string;
  requiresAuth: boolean;
  apiKey?: string;
  status: 'connected' | 'disconnected' | 'testing';
  lastTested: string | null;
}

export interface ModelInfo {
  id: string;
  name: string;
  dimensions: number;
  maxTokens: number;
  description: string;
}

export interface VectorStoreConfig {
  enabled: boolean;
  type: string;
  connection: Record<string, any>;
  settings: Record<string, any>;
  status: 'connected' | 'disconnected' | 'testing';
  lastTested: string | null;
}

export interface DocumentLoaderConfig {
  enabled: boolean;
  endpoint: string;
  auth: Record<string, any>;
  settings: Record<string, any>;
}

export interface SourceConfig {
  sourceType: string;
  endpoint: string;
  syncFrequency: string;
  indexingDepth: string;
  authToken: string;
  isActive: boolean;
  [key: string]: any; // For source-specific fields
}

export interface SearchSettings {
  maxResults: number;
  similarityThreshold: number;
  includeMetadata: boolean;
  enableHybridSearch: boolean;
}

export interface UISettings {
  theme: string;
  language: string;
  timezone: string;
  dateFormat: string;
}

export interface SecuritySettings {
  enableAuditLog: boolean;
  sessionTimeout: number;
  maxLoginAttempts: number;
  enableTwoFactor: boolean;
}

export interface CompatibilityInfo {
  minAppVersion: string;
  maxAppVersion: string;
}

export interface BackupConfig {
  enabled: boolean;
  frequency: string;
  retention: number;
  location: string;
}

export interface MigrationInfo {
  lastMigration: string;
  version: string;
}

class AIEngineConfigManager {
  private configKey = 'ai-engine-config';
  private config: AIEngineConfig | null = null;
  private defaultConfig: AIEngineConfig = {
    version: '1.0.0',
    lastUpdated: new Date().toISOString(),
    updatedBy: 'admin',
    aiProviders: {
      active: {
        ollama: true,
        openwebui: true,
        openai: false,
        anthropic: false,
        gemini: false,
        llmstudio: false,
        llamacpp: false
      },
      configurations: {
        ollama: {
          enabled: true,
          endpoint: 'http://localhost:11434',
          models: ['llama3.2:latest', 'bev-ai', 'nomic-embed-text:latest'],
          defaultModel: 'llama3.2:latest',
          requiresAuth: false,
          status: 'connected',
          lastTested: new Date().toISOString()
        },
        openwebui: {
          enabled: true,
          endpoint: 'http://localhost:3005',
          models: ['llama3.2:latest', 'bev-ai'],
          defaultModel: 'bev-ai',
          requiresAuth: true,
          apiKey: 'sk-29b9af13a02f499cbaad9db7bd2d7dc2',
          status: 'connected',
          lastTested: new Date().toISOString()
        },
        openai: {
          enabled: false,
          endpoint: 'https://api.openai.com/v1',
          models: ['gpt-4', 'gpt-3.5-turbo'],
          defaultModel: 'gpt-4',
          requiresAuth: true,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        },
        anthropic: {
          enabled: false,
          endpoint: 'https://api.anthropic.com',
          models: ['claude-3-opus', 'claude-3-sonnet'],
          defaultModel: 'claude-3-sonnet',
          requiresAuth: true,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        },
        gemini: {
          enabled: false,
          endpoint: 'https://generativelanguage.googleapis.com',
          models: ['gemini-pro'],
          defaultModel: 'gemini-pro',
          requiresAuth: true,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        },
        llmstudio: {
          enabled: false,
          endpoint: 'http://localhost:1234',
          models: [],
          defaultModel: '',
          requiresAuth: false,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        },
        llamacpp: {
          enabled: false,
          endpoint: 'http://localhost:8080',
          models: [],
          defaultModel: '',
          requiresAuth: false,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        }
      }
    },
    embeddingEngines: {
      active: {
        ollama: true,
        openwebui: true,
        openai: false,
        local: false
      },
      configurations: {
        ollama: {
          enabled: true,
          endpoint: 'http://localhost:11434',
          models: [
            {
              id: 'nomic-embed-text:latest',
              name: 'nomic-embed-text:latest',
              dimensions: 768,
              maxTokens: 2048,
              description: 'General purpose local embedding model'
            },
            {
              id: 'all-minilm:latest',
              name: 'all-minilm:latest',
              dimensions: 384,
              maxTokens: 512,
              description: 'Compact, fast embedding model'
            },
            {
              id: 'snowflake-arctic-embed2',
              name: 'snowflake-arctic-embed2',
              dimensions: 1024,
              maxTokens: 512,
              description: 'High-quality embedding model'
            },
            {
              id: 'mxbai-embed-large',
              name: 'mxbai-embed-large',
              dimensions: 1024,
              maxTokens: 512,
              description: 'Large local embedding model'
            },
            {
              id: 'embeddinggemma:latest',
              name: 'embeddinggemma:latest',
              dimensions: 768,
              maxTokens: 2048,
              description: 'Gemma-based embedding model'
            }
          ],
          defaultModel: 'nomic-embed-text:latest',
          requiresAuth: false,
          status: 'connected',
          lastTested: new Date().toISOString()
        },
        openwebui: {
          enabled: true,
          endpoint: 'http://localhost:3005',
          models: [],
          defaultModel: 'nomic-embed-text:latest',
          requiresAuth: true,
          apiKey: 'sk-29b9af13a02f499cbaad9db7bd2d7dc2',
          status: 'connected',
          lastTested: new Date().toISOString()
        },
        openai: {
          enabled: false,
          endpoint: 'https://api.openai.com/v1',
          models: [
            {
              id: 'text-embedding-ada-002',
              name: 'text-embedding-ada-002',
              dimensions: 1536,
              maxTokens: 8191,
              description: 'General purpose embedding model'
            },
            {
              id: 'text-embedding-3-small',
              name: 'text-embedding-3-small',
              dimensions: 1536,
              maxTokens: 8191,
              description: 'Smaller, faster embedding model'
            },
            {
              id: 'text-embedding-3-large',
              name: 'text-embedding-3-large',
              dimensions: 3072,
              maxTokens: 8191,
              description: 'Large, high-quality embedding model'
            }
          ],
          defaultModel: 'text-embedding-ada-002',
          requiresAuth: true,
          apiKey: '',
          status: 'disconnected',
          lastTested: null
        },
        local: {
          enabled: false,
          endpoint: 'local',
          models: [
            {
              id: 'all-MiniLM-L6-v2',
              name: 'all-MiniLM-L6-v2',
              dimensions: 384,
              maxTokens: 512,
              description: 'Compact local embedding model'
            },
            {
              id: 'sentence-transformers/all-mpnet-base-v2',
              name: 'all-mpnet-base-v2',
              dimensions: 768,
              maxTokens: 514,
              description: 'High-quality local embedding model'
            }
          ],
          defaultModel: 'all-MiniLM-L6-v2',
          requiresAuth: false,
          status: 'disconnected',
          lastTested: null
        }
      }
    },
    vectorStores: {
      active: {
        duckdb: true,
        chroma: false,
        neo4j: false,
        quadrant: false
      },
      configurations: {
        duckdb: {
          enabled: true,
          type: 'duckdb',
          connection: {
            database: './data/vector_store.duckdb',
            host: '',
            port: 0,
            username: '',
            password: ''
          },
          settings: {
            dimensions: 768,
            distanceMetric: 'cosine',
            indexType: 'ivf_flat',
            indexParameters: {
              nlist: 100
            }
          },
          status: 'connected',
          lastTested: new Date().toISOString()
        },
        chroma: {
          enabled: false,
          type: 'chroma',
          connection: {
            host: 'localhost',
            port: 8000,
            username: '',
            password: ''
          },
          settings: {
            dimensions: 768,
            distanceMetric: 'cosine',
            collection: 'documents'
          },
          status: 'disconnected',
          lastTested: null
        },
        neo4j: {
          enabled: false,
          type: 'neo4j',
          connection: {
            uri: 'bolt://localhost:7687',
            username: 'neo4j',
            password: ''
          },
          settings: {
            dimensions: 768,
            indexName: 'document_embeddings'
          },
          status: 'disconnected',
          lastTested: null
        },
        quadrant: {
          enabled: false,
          type: 'quadrant',
          connection: {
            endpoint: 'http://localhost:8080',
            apiKey: ''
          },
          settings: {
            dimensions: 768,
            distanceMetric: 'cosine'
          },
          status: 'disconnected',
          lastTested: null
        }
      }
    },
    documentLoaders: {
      active: {
        sharepoint: true,
        github: true,
        internalwiki: true,
        confluence: false,
        googledrive: false,
        onedrive: false,
        dropbox: false,
        slack: false,
        jira: false,
        notion: false
      },
      configurations: {
        sharepoint: {
          enabled: true,
          endpoint: 'https://company.sharepoint.com',
          auth: {
            type: 'oauth2',
            clientId: '',
            clientSecret: '',
            tenantId: ''
          },
          settings: {
            syncFrequency: 'hourly',
            indexingDepth: 'deep',
            fileTypes: ['pdf', 'docx', 'xlsx', 'pptx', 'txt']
          }
        },
        github: {
          enabled: true,
          endpoint: 'https://api.github.com',
          auth: {
            type: 'token',
            token: ''
          },
          settings: {
            syncFrequency: 'daily',
            indexingDepth: 'shallow',
            includePrivate: false
          }
        },
        internalwiki: {
          enabled: true,
          endpoint: 'https://wiki.company.com',
          auth: {
            type: 'basic',
            username: '',
            password: ''
          },
          settings: {
            syncFrequency: 'hourly',
            indexingDepth: 'deep'
          }
        }
      }
    },
    sources: {
      enabled: ['SharePoint', 'GitHub', 'InternalWiki', 'GitLab', 'DokuServer'],
      configurations: {
        SharePoint: {
          sourceType: 'SharePoint',
          endpoint: 'https://company.sharepoint.com',
          syncFrequency: 'hourly',
          indexingDepth: 'deep',
          authToken: '',
          isActive: true
        },
        GitHub: {
          sourceType: 'GitHub',
          endpoint: 'https://api.github.com',
          syncFrequency: 'daily',
          indexingDepth: 'shallow',
          authToken: '',
          isActive: true
        },
        InternalWiki: {
          sourceType: 'InternalWiki',
          endpoint: 'https://wiki.company.com',
          syncFrequency: 'hourly',
          indexingDepth: 'deep',
          authToken: '',
          isActive: true
        },
        GitLab: {
          sourceType: 'GitLab',
          endpoint: 'https://gitlab.com',
          syncFrequency: 'daily',
          indexingDepth: 'shallow',
          authToken: '',
          gitlabHost: 'https://gitlab.com',
          gitlabGroup: '',
          gitlabProjects: [],
          isActive: true
        },
        DokuServer: {
          sourceType: 'DokuServer',
          endpoint: 'https://wiki.company.com',
          syncFrequency: 'hourly',
          indexingDepth: 'deep',
          authToken: '',
          dokuNamespace: '',
          isActive: true
        }
      }
    },
    globalSettings: {
      defaultAIProvider: 'openwebui',
      defaultAIModel: 'bev-ai',
      defaultEmbeddingProvider: 'ollama',
      defaultEmbeddingModel: 'nomic-embed-text:latest',
      defaultVectorStore: 'duckdb',
      searchSettings: {
        maxResults: 10,
        similarityThreshold: 0.7,
        includeMetadata: true,
        enableHybridSearch: true
      },
      uiSettings: {
        theme: 'light',
        language: 'English',
        timezone: 'UTC',
        dateFormat: 'YYYY-MM-DD'
      },
      securitySettings: {
        enableAuditLog: true,
        sessionTimeout: 3600,
        maxLoginAttempts: 5,
        enableTwoFactor: false
      }
    },
    metadata: {
      schemaVersion: '1.0.0',
      compatibility: {
        minAppVersion: '2.0.0',
        maxAppVersion: '3.0.0'
      },
      backup: {
        enabled: true,
        frequency: 'daily',
        retention: 30,
        location: './backups/'
      },
      migration: {
        lastMigration: new Date().toISOString(),
        version: '1.0.0'
      }
    }
  };

  /**
   * Load configuration from localStorage or create default
   */
  async loadConfig(): Promise<AIEngineConfig> {
    try {
      // First, try to load from the JSON file (if available via API)
      try {
        const response = await fetch('./ai-engine-config.json');
        if (response.ok) {
          const fileConfig = await response.json();
          console.log('AI Engine configuration loaded from JSON file');
          
          // Validate and save to localStorage as backup
          if (this.validateConfig(fileConfig)) {
            localStorage.setItem(this.configKey, JSON.stringify(fileConfig));
            this.config = fileConfig;
            return fileConfig;
          }
        }
      } catch (fileError) {
        console.log('JSON file not available, using localStorage');
      }
      
      // Fallback to localStorage
      const savedConfig = localStorage.getItem(this.configKey);
      if (savedConfig) {
        const config = JSON.parse(savedConfig) as AIEngineConfig;
        console.log('AI Engine configuration loaded from localStorage');
        this.config = config;
        return config;
      } else {
        // Use default configuration if none exists
        this.config = { ...this.defaultConfig };
        await this.saveConfig(this.config);
        console.log('Using default AI Engine configuration');
        return this.config;
      }
    } catch (error) {
      console.error('Error loading AI Engine configuration:', error);
      // Fallback to default configuration
      this.config = { ...this.defaultConfig };
      return this.config;
    }
  }

  /**
   * Save configuration to localStorage and trigger server save
   */
  async saveConfig(config: Partial<AIEngineConfig>, updatedBy: string = 'admin'): Promise<void> {
    try {
      // Load existing config or use default
      const existingConfig = this.config || await this.loadConfig();
      
      // Merge with existing config
      const mergedConfig = {
        ...existingConfig,
        ...config,
        lastUpdated: new Date().toISOString(),
        updatedBy
      };

      // Save to localStorage immediately
      localStorage.setItem(this.configKey, JSON.stringify(mergedConfig));
      this.config = mergedConfig;
      
      // Trigger server-side save to JSON file
      try {
        const response = await fetch('/api/save-config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(mergedConfig)
        });
        
        if (response.ok) {
          console.log('Configuration saved to server JSON file');
        } else {
          console.warn('Failed to save to server, but localStorage is updated');
        }
      } catch (serverError) {
        console.warn('Server save failed, but localStorage is updated:', serverError);
      }
      
      console.log('AI Engine configuration saved successfully');
    } catch (error) {
      console.error('Error saving AI Engine configuration:', error);
      throw new Error(`Failed to save configuration: ${error}`);
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): AIEngineConfig | null {
    return this.config;
  }

  /**
   * Update AI provider configuration
   */
  async updateAIProvider(providerId: string, config: Partial<ProviderConfig>): Promise<void> {
    if (!this.config) {
      await this.loadConfig();
    }

    if (this.config) {
      const currentConfig = this.config.aiProviders.configurations[providerId] || {
        enabled: false,
        endpoint: '',
        models: [],
        defaultModel: '',
        requiresAuth: false,
        status: 'disconnected' as const,
        lastTested: null
      };
      
      this.config.aiProviders.configurations[providerId] = {
        ...currentConfig,
        ...config
      };
      
      await this.saveConfig(this.config);
    }
  }

  /**
   * Update embedding engine configuration
   */
  async updateEmbeddingEngine(engineId: string, config: Partial<EmbeddingEngineConfig>): Promise<void> {
    if (!this.config) {
      await this.loadConfig();
    }

    if (this.config) {
      const currentConfig = this.config.embeddingEngines.configurations[engineId] || {
        enabled: false,
        endpoint: '',
        models: [],
        defaultModel: '',
        requiresAuth: false,
        status: 'disconnected' as const,
        lastTested: null
      };
      
      this.config.embeddingEngines.configurations[engineId] = {
        ...currentConfig,
        ...config
      };
      
      await this.saveConfig(this.config);
    }
  }

  /**
   * Update vector store configuration
   */
  async updateVectorStore(storeId: string, config: Partial<VectorStoreConfig>): Promise<void> {
    if (!this.config) {
      await this.loadConfig();
    }

    if (this.config) {
      const currentConfig = this.config.vectorStores.configurations[storeId] || {
        enabled: false,
        type: '',
        connection: {},
        settings: {},
        status: 'disconnected' as const,
        lastTested: null
      };
      
      this.config.vectorStores.configurations[storeId] = {
        ...currentConfig,
        ...config
      };
      
      await this.saveConfig(this.config);
    }
  }

  /**
   * Update global settings
   */
  async updateGlobalSettings(settings: Partial<AIEngineConfig['globalSettings']>): Promise<void> {
    if (!this.config) {
      await this.loadConfig();
    }

    if (this.config) {
      this.config.globalSettings = {
        ...this.config.globalSettings,
        ...settings
      };
      
      await this.saveConfig(this.config);
    }
  }

  /**
   * Get active AI providers
   */
  getActiveAIProviders(): Record<string, boolean> {
    return this.config?.aiProviders.active || {};
  }

  /**
   * Get active embedding engines
   */
  getActiveEmbeddingEngines(): Record<string, boolean> {
    return this.config?.embeddingEngines.active || {};
  }

  /**
   * Get provider configuration
   */
  getProviderConfig(providerId: string): ProviderConfig | null {
    return this.config?.aiProviders.configurations[providerId] || null;
  }

  /**
   * Get embedding engine configuration
   */
  getEmbeddingEngineConfig(engineId: string): EmbeddingEngineConfig | null {
    return this.config?.embeddingEngines.configurations[engineId] || null;
  }

  /**
   * Get global settings
   */
  getGlobalSettings(): AIEngineConfig['globalSettings'] | null {
    return this.config?.globalSettings || null;
  }

  /**
   * Create backup of current configuration (browser version)
   */
  async createBackup(): Promise<string> {
    if (!this.config) {
      await this.loadConfig();
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupKey = `${this.configKey}-backup-${timestamp}`;
    
    try {
      // Save backup to localStorage
      localStorage.setItem(backupKey, JSON.stringify(this.config));
      console.log(`Configuration backup created: ${backupKey}`);
      return backupKey;
    } catch (error) {
      console.error('Error creating backup:', error);
      throw new Error(`Failed to create backup: ${error}`);
    }
  }

  /**
   * Restore configuration from backup (browser version)
   */
  async restoreFromBackup(backupKey: string): Promise<void> {
    try {
      const backupData = localStorage.getItem(backupKey);
      if (!backupData) {
        throw new Error('Backup not found');
      }
      
      const restoredConfig = JSON.parse(backupData) as AIEngineConfig;
      
      await this.saveConfig(restoredConfig);
      console.log(`Configuration restored from: ${backupKey}`);
    } catch (error) {
      console.error('Error restoring from backup:', error);
      throw new Error(`Failed to restore from backup: ${error}`);
    }
  }

  /**
   * Validate configuration schema
   */
  validateConfig(config: any): boolean {
    try {
      // Basic validation - check required fields
      const requiredFields = ['version', 'aiProviders', 'embeddingEngines', 'vectorStores', 'globalSettings'];
      
      for (const field of requiredFields) {
        if (!config[field]) {
          console.error(`Missing required field: ${field}`);
          return false;
        }
      }
      
      return true;
    } catch (error) {
      console.error('Configuration validation error:', error);
      return false;
    }
  }

  /**
   * List all available backups
   */
  listBackups(): string[] {
    const backups: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${this.configKey}-backup-`)) {
        backups.push(key);
      }
    }
    return backups.sort().reverse(); // Most recent first
  }

  /**
   * Clear all backups
   */
  clearBackups(): void {
    const backups = this.listBackups();
    backups.forEach(backupKey => {
      localStorage.removeItem(backupKey);
    });
    console.log(`Cleared ${backups.length} backups`);
  }
}

// Export singleton instance
export const aiEngineConfigManager = new AIEngineConfigManager();

// Export types for use in other components
export type { AIEngineConfig as AIEngineConfiguration };
