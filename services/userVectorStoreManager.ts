import { UserVectorStore, VectorStoreConfig, VectorStoreType, VectorStoreManager } from '../types';
import { DEFAULT_CONFIGS } from './vectorStoreManager';
import { FileStorageManager } from './fileStorageManager';

export type { UserVectorStore } from '../types';

export class UserVectorStoreManager {
  private static instance: UserVectorStoreManager;
  private vectorStores: UserVectorStore[] = [];
  private readonly STORAGE_KEY = 'user_vector_stores';

  private constructor() {
    this.loadVectorStores();
  }

  static getInstance(): UserVectorStoreManager {
    if (!UserVectorStoreManager.instance) {
      UserVectorStoreManager.instance = new UserVectorStoreManager();
    }
    return UserVectorStoreManager.instance;
  }

  /**
   * Load vector stores from localStorage
   */
  private loadVectorStores(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.vectorStores = JSON.parse(stored);
      } else {
        // Initialize with default stores
        this.initializeDefaultStores();
      }
    } catch (error) {
      console.error('Error loading vector stores:', error);
      this.initializeDefaultStores();
    }
  }

  /**
   * Initialize default vector stores
   */
  private initializeDefaultStores(): void {
    const defaultStores: UserVectorStore[] = [
      {
        id: 'default-indexeddb',
        name: 'Default IndexedDB',
        description: 'Built-in browser storage, no setup required',
        config: DEFAULT_CONFIGS.indexeddb,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        documentCount: 0,
        size: '0MB'
      },
      {
        id: 'default-chroma',
        name: 'Default ChromaDB',
        description: 'Local ChromaDB instance for advanced features',
        config: DEFAULT_CONFIGS.chroma,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        documentCount: 0,
        size: '0MB'
      },
      {
        id: 'default-faiss',
        name: 'Default FAISS',
        description: 'High-performance local vector search',
        config: DEFAULT_CONFIGS.faiss,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        documentCount: 0,
        size: '0MB'
      }
    ];

    this.vectorStores = defaultStores;
    this.saveVectorStores();
  }

  /**
   * Save vector stores to localStorage
   */
  saveVectorStores(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.vectorStores));
    } catch (error) {
      console.error('Error saving vector stores:', error);
    }
  }

  /**
   * Get all vector stores
   */
  getVectorStores(): UserVectorStore[] {
    return [...this.vectorStores];
  }

  /**
   * Get vector store by ID
   */
  getVectorStore(id: string): UserVectorStore | undefined {
    return this.vectorStores.find(store => store.id === id);
  }

  /**
   * Create a new vector store with actual database files
   */
  async createVectorStore(name: string, description: string, config: VectorStoreConfig): Promise<UserVectorStore> {
    // Check if name already exists
    if (this.vectorStores.some(store => store.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Vector store with name "${name}" already exists`);
    }

    // Generate unique ID first
    const storeId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const newStore: UserVectorStore = {
      id: storeId,
      name,
      description,
      config: {
        ...config,
        connectionString: `./vectorstores/${config.type}/${name}`
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true,
      documentCount: 0,
      size: '0MB'
    };

    // Create actual database files
    await this.createVectorStoreFiles(newStore);

    this.vectorStores.push(newStore);
    this.saveVectorStores();

    console.log(`✅ Created vector store: ${name} with actual database files`);
    return newStore;
  }

  /**
   * Create actual database files for a vector store
   */
  private async createVectorStoreFiles(store: UserVectorStore): Promise<void> {
    const fileManager = FileStorageManager.getInstance();
    
    try {
      if (store.config.type === 'chroma') {
        // Use the connectionString from config instead of hardcoded path
        const chromaPath = store.config.connectionString || `./vectorstores/chroma/${store.name}`;
        await fileManager.createDirectory(chromaPath);
        
        // Create empty collection file
        const collectionData = {
          id: store.id,
          name: store.name,
          description: store.description,
          documents: [],
          embeddings: [],
          metadatas: [],
          createdAt: store.createdAt,
          updatedAt: store.updatedAt
        };
        
        await fileManager.writeFile(`${chromaPath}/collection.json`, collectionData);
        console.log(`📁 Created ChromaDB files: ${chromaPath}/collection.json`);
        
      } else if (store.config.type === 'faiss') {
        // Use the connectionString from config instead of hardcoded path
        const faissPath = store.config.connectionString || `./vectorstores/faiss/${store.name}`;
        await fileManager.createDirectory(faissPath);
        
        // Create empty index file
        const indexData = {
          id: store.id,
          name: store.name,
          description: store.description,
          dimension: store.config.dimensions || 768,
          vectors: [],
          ids: [],
          createdAt: store.createdAt,
          updatedAt: store.updatedAt
        };
        
        // Create empty files
        await fileManager.writeFile(`${faissPath}/index.json`, indexData);
        await fileManager.writeFile(`${faissPath}/embeddings.json`, []);
        await fileManager.writeFile(`${faissPath}/documentIds.json`, []);
        await fileManager.writeFile(`${faissPath}/documents.json`, []);
        
        console.log(`📁 Created FAISS files: ${faissPath}/{index,embeddings,documentIds,documents}.json`);
      }
      
      console.log(`✅ Database files created for vector store: ${store.name}`);
    } catch (error) {
      console.error(`❌ Failed to create database files for ${store.name}:`, error);
      throw new Error(`Failed to create database files: ${error.message}`);
    }
  }

  /**
   * Update vector store
   */
  updateVectorStore(id: string, updates: Partial<Pick<UserVectorStore, 'name' | 'description' | 'config' | 'isActive'>>): UserVectorStore {
    const storeIndex = this.vectorStores.findIndex(store => store.id === id);
    if (storeIndex === -1) {
      throw new Error(`Vector store with ID "${id}" not found`);
    }

    // Check name uniqueness if updating name
    if (updates.name && updates.name !== this.vectorStores[storeIndex].name) {
      if (this.vectorStores.some(store => store.name.toLowerCase() === updates.name!.toLowerCase())) {
        throw new Error(`Vector store with name "${updates.name}" already exists`);
      }
    }

    this.vectorStores[storeIndex] = {
      ...this.vectorStores[storeIndex],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.saveVectorStores();
    console.log(`✅ Updated vector store: ${this.vectorStores[storeIndex].name}`);
    return this.vectorStores[storeIndex];
  }

  /**
   * Delete vector store
   */
  deleteVectorStore(id: string): boolean {
    const storeIndex = this.vectorStores.findIndex(store => store.id === id);
    if (storeIndex === -1) {
      return false;
    }

    const storeName = this.vectorStores[storeIndex].name;
    
    // Don't allow deletion of default stores
    if (storeName.startsWith('Default ')) {
      throw new Error('Cannot delete default vector stores');
    }

    this.vectorStores.splice(storeIndex, 1);
    this.saveVectorStores();
    console.log(`✅ Deleted vector store: ${storeName}`);
    return true;
  }

  /**
   * Get active vector stores
   */
  getActiveVectorStores(): UserVectorStore[] {
    return this.vectorStores.filter(store => store.isActive);
  }

  /**
   * Update vector store statistics
   */
  updateStoreStats(id: string, stats: { documentCount?: number; size?: string }): void {
    const store = this.getVectorStore(id);
    if (store) {
      if (stats.documentCount !== undefined) {
        store.documentCount = stats.documentCount;
      }
      if (stats.size !== undefined) {
        store.size = stats.size;
      }
      store.updatedAt = new Date().toISOString();
      this.saveVectorStores();
    }
  }

  /**
   * Get vector store manager state
   */
  getManagerState(): VectorStoreManager {
    return {
      stores: this.getVectorStores(),
      defaultStoreId: this.vectorStores.find(store => store.name.includes('Default IndexedDB'))?.id
    };
  }
}

// Export singleton instance
export const userVectorStoreManager = UserVectorStoreManager.getInstance();
