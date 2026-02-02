
import { Document, SearchAnalytic, SourceConfiguration, SourceType, Silo } from '../types';

const DB_NAME = 'NexusKnowledgeDB';
const DB_VERSION = 6; // Version 6 for updated schema with silo statistics
const STORE_DOCS = 'documents';
const STORE_ANALYTICS = 'searchAnalytics';
const STORE_CONFIGS = 'sourceConfigs';
const STORE_SILOS = 'silos';
const STORE_GLOBAL_CONFIG = 'globalConfig';

export class LocalDB {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ANALYTICS)) {
          db.createObjectStore(STORE_ANALYTICS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CONFIGS)) {
          db.createObjectStore(STORE_CONFIGS, { keyPath: 'sourceType' });
        }
        if (!db.objectStoreNames.contains(STORE_SILOS)) {
          db.createObjectStore(STORE_SILOS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_GLOBAL_CONFIG)) {
          db.createObjectStore(STORE_GLOBAL_CONFIG, { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        resolve();
      };

      request.onerror = () => reject('Failed to open IndexedDB');
    });
  }

  async saveDocuments(docs: Document[]): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_DOCS], 'readwrite');
      const store = transaction.objectStore(STORE_DOCS);
      docs.forEach(doc => store.put(doc));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject('Failed to save documents');
    });
  }

  async getAllDocuments(): Promise<Document[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_DOCS], 'readonly');
      const store = transaction.objectStore(STORE_DOCS);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject('Failed to fetch documents');
    });
  }

  async saveAnalytic(entry: SearchAnalytic): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ANALYTICS], 'readwrite');
      const store = transaction.objectStore(STORE_ANALYTICS);
      store.put(entry);
      transaction.oncomplete = () => resolve();
    });
  }

  async getAnalytics(): Promise<SearchAnalytic[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ANALYTICS], 'readonly');
      const store = transaction.objectStore(STORE_ANALYTICS);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
    });
  }

  async saveConfig(config: SourceConfiguration): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_CONFIGS], 'readwrite');
      const store = transaction.objectStore(STORE_CONFIGS);
      store.put(config);
      transaction.oncomplete = () => resolve();
    });
  }

  async getAllConfigs(): Promise<SourceConfiguration[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_CONFIGS], 'readonly');
      const store = transaction.objectStore(STORE_CONFIGS);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
    });
  }

  async saveSilo(silo: Silo): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_SILOS], 'readwrite');
      const store = transaction.objectStore(STORE_SILOS);
      store.put(silo);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject('Failed to save silo');
    });
  }

  async getSilo(id: string): Promise<Silo | undefined> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_SILOS], 'readonly');
      const store = transaction.objectStore(STORE_SILOS);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject('Failed to fetch silo');
    });
  }

  async getAllSilos(): Promise<Silo[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_SILOS], 'readonly');
      const store = transaction.objectStore(STORE_SILOS);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject('Failed to fetch silos');
    });
  }

  async deleteSilo(id: string): Promise<void> {
    await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_SILOS], 'readwrite');
      const store = transaction.objectStore(STORE_SILOS);
      store.delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject('Failed to delete silo');
    });
  }

  async deleteSiloDocuments(siloId: string): Promise<void> {
    await this.init();
    const allDocs = await this.getAllDocuments();
    const siloDocs = allDocs.filter(doc => doc.siloId === siloId);
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_DOCS], 'readwrite');
      const store = transaction.objectStore(STORE_DOCS);
      
      siloDocs.forEach(doc => store.delete(doc.id));
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject('Failed to delete silo documents');
    });
  }

  async clearAllData(): Promise<void> {
    await this.init();
    const transaction = this.db!.transaction([STORE_DOCS, STORE_ANALYTICS, STORE_SILOS], 'readwrite');
    transaction.objectStore(STORE_DOCS).clear();
    transaction.objectStore(STORE_ANALYTICS).clear();
    transaction.objectStore(STORE_SILOS).clear();
    return new Promise((resolve) => {
      transaction.oncomplete = () => resolve();
    });
  }

  async deleteBySource(sourceType: string): Promise<void> {
    await this.init();
    const all = await this.getAllDocuments();
    const toDelete = all.filter(doc => doc.sourceType === sourceType);
    const transaction = this.db!.transaction([STORE_DOCS], 'readwrite');
    const store = transaction.objectStore(STORE_DOCS);
    toDelete.forEach(doc => store.delete(doc.id));
  }
}

export const dbService = new LocalDB();
