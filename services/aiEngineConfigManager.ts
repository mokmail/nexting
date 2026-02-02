import { promises as fs } from 'fs';
import path from 'path';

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
  private configPath: string;
  private config: AIEngineConfig | null = null;

  constructor(configPath: string = './ai-engine-config.json') {
    this.configPath = path.resolve(configPath);
  }

  /**
   * Load configuration from file
   */
  async loadConfig(): Promise<AIEngineConfig> {
    try {
      const configData = await fs.readFile(this.configPath, 'utf-8');
      this.config = JSON.parse(configData) as AIEngineConfig;
      console.log('AI Engine configuration loaded successfully');
      return this.config;
    } catch (error) {
      console.error('Error loading AI Engine configuration:', error);
      throw new Error(`Failed to load configuration: ${error}`);
    }
  }

  /**
   * Save configuration to file
   */
  async saveConfig(config: Partial<AIEngineConfig>, updatedBy: string = 'admin'): Promise<void> {
    try {
      // Load existing config or create default
      const existingConfig = this.config || await this.loadConfig();
      
      // Merge with existing config
      const mergedConfig = {
        ...existingConfig,
        ...config,
        lastUpdated: new Date().toISOString(),
        updatedBy
      };

      // Write to file
      await fs.writeFile(this.configPath, JSON.stringify(mergedConfig, null, 2));
      this.config = mergedConfig;
      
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
      const currentConfig = this.config.aiProviders.configurations[providerId] || {};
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
      const currentConfig = this.config.embeddingEngines.configurations[engineId] || {};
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
      const currentConfig = this.config.vectorStores.configurations[storeId] || {};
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
   * Create backup of current configuration
   */
  async createBackup(): Promise<string> {
    if (!this.config) {
      await this.loadConfig();
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = `./backups/ai-engine-config-backup-${timestamp}.json`;
    
    try {
      await fs.mkdir(path.dirname(backupPath), { recursive: true });
      await fs.writeFile(backupPath, JSON.stringify(this.config, null, 2));
      console.log(`Configuration backup created: ${backupPath}`);
      return backupPath;
    } catch (error) {
      console.error('Error creating backup:', error);
      throw new Error(`Failed to create backup: ${error}`);
    }
  }

  /**
   * Restore configuration from backup
   */
  async restoreFromBackup(backupPath: string): Promise<void> {
    try {
      const backupData = await fs.readFile(backupPath, 'utf-8');
      const restoredConfig = JSON.parse(backupData) as AIEngineConfig;
      
      await this.saveConfig(restoredConfig);
      console.log(`Configuration restored from: ${backupPath}`);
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
}

// Export singleton instance
export const aiEngineConfigManager = new AIEngineConfigManager();

// Export types for use in other components
export type { AIEngineConfig as AIEngineConfiguration };
