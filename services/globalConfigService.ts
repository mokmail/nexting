import { VectorStoreConfig } from '../types';
import { dbService } from './localDb';

export interface GlobalConfig {
  aiProvider: string;
  aiModel: string;
  aiEndpoint: string;
  embeddingModel: string;
  vectorStoreConfig: VectorStoreConfig;
  embeddingDimensions: number;
  updatedAt: string;
  updatedBy: string;
}

const DEFAULT_GLOBAL_CONFIG: GlobalConfig = {
  aiProvider: 'openwebui',
  aiModel: 'llama3.2:latest',
  aiEndpoint: 'http://openwebui:3005',
  embeddingModel: 'nomic-embed-text:latest',
  vectorStoreConfig: {
    type: 'indexeddb',
    dimensions: 768,
    distanceMetric: 'cosine',
    batchSize: 100
  },
  embeddingDimensions: 768,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system'
};

export class GlobalConfigService {
  private static readonly CONFIG_KEY = 'global_config';
  private static readonly ADMIN_TOGGLE_KEY = 'admin_mode_enabled';

  // Save global configuration (admin only)
  async saveGlobalConfig(config: Partial<GlobalConfig>, userId: string): Promise<void> {
    const currentConfig = await this.getGlobalConfig();
    const updatedConfig: GlobalConfig = {
      ...currentConfig,
      ...config,
      updatedAt: new Date().toISOString(),
      updatedBy: userId
    };

    // Save to IndexedDB using localDb service
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('NexusKnowledgeDB', 6);
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('globalConfig')) {
          db.createObjectStore('globalConfig', { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        const transaction = db.transaction(['globalConfig'], 'readwrite');
        const store = transaction.objectStore('globalConfig');
        
        store.put({ ...updatedConfig, id: 'main' });
        
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject('Failed to save global config');
      };

      request.onerror = () => reject('Failed to open database');
    });
  }

  // Get global configuration
  async getGlobalConfig(): Promise<GlobalConfig> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('NexusKnowledgeDB', 6);
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('globalConfig')) {
          db.createObjectStore('globalConfig', { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Check if the globalConfig store exists
        if (!db.objectStoreNames.contains('globalConfig')) {
          console.warn('globalConfig store not found, returning default config');
          resolve(DEFAULT_GLOBAL_CONFIG);
          return;
        }
        
        const transaction = db.transaction(['globalConfig'], 'readonly');
        const store = transaction.objectStore('globalConfig');
        const getRequest = store.get('main');
        
        getRequest.onsuccess = () => {
          const result = getRequest.result;
          if (result) {
            resolve(result);
          } else {
            // Initialize with default config
            resolve(DEFAULT_GLOBAL_CONFIG);
            // Save asynchronously to avoid blocking
            this.saveGlobalConfig(DEFAULT_GLOBAL_CONFIG, 'system').catch(console.error);
          }
        };
        
        getRequest.onerror = () => reject('Failed to get global config');
      };

      request.onerror = () => reject('Failed to open database');
    });
  }

  // Check if user is admin
  async isAdmin(userId: string): Promise<boolean> {
    // Check if admin mode is enabled via toggle
    const adminModeEnabled = GlobalConfigService.isAdminModeEnabled();
    if (adminModeEnabled) {
      return true;
    }

    // For now, check if user ID contains 'admin' or role is 'Admin'
    // In a real system, this would check against a proper user management system
    try {
      const users = await dbService.getAllConfigs();
      const userConfig = users.find(u => u.sourceType === userId);
      return userConfig?.authToken === 'admin' || userId.includes('admin');
    } catch {
      return userId.includes('admin') || userId === 'system';
    }
  }

  // Toggle admin mode for testing/demonstration
  toggleAdminMode(): boolean {
    const current = GlobalConfigService.isAdminModeEnabled();
    const newState = !current;
    localStorage.setItem(GlobalConfigService.ADMIN_TOGGLE_KEY, newState.toString());
    return newState;
  }

  // Check if admin mode is enabled
  static isAdminModeEnabled(): boolean {
    return localStorage.getItem(GlobalConfigService.ADMIN_TOGGLE_KEY) === 'true';
  }

  // Get admin mode status
  getAdminModeStatus(): { enabled: boolean; isRealAdmin: boolean } {
    const enabled = GlobalConfigService.isAdminModeEnabled();
    const isRealAdmin = localStorage.getItem('real_admin_status') === 'true';
    return { enabled, isRealAdmin };
  }

  // Apply global configuration to user preferences
  async applyGlobalConfigToUser(user: any): Promise<any> {
    const globalConfig = await this.getGlobalConfig();
    
    return {
      ...user,
      preferences: {
        ...user.preferences,
        aiProvider: globalConfig.aiProvider as any,
        aiModel: globalConfig.aiModel,
        aiEndpoint: globalConfig.aiEndpoint,
        embeddingModel: globalConfig.embeddingModel,
        vectorStoreConfig: globalConfig.vectorStoreConfig
      }
    };
  }

  // Initialize global config if not exists
  async initializeGlobalConfig(): Promise<void> {
    try {
      await this.getGlobalConfig();
    } catch (error) {
      console.warn('Failed to initialize global config, using defaults:', error);
      await this.saveGlobalConfig(DEFAULT_GLOBAL_CONFIG, 'system');
    }
  }
}

export const globalConfigService = new GlobalConfigService();
