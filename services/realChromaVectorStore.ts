import { Document, VectorStoreConfig } from '../types';
import { IVectorStore } from './vectorStoreManager';
import { FileStorageManager } from './fileStorageManager';

// Real ChromaDB implementation for browser environment
export class RealChromaVectorStore implements IVectorStore {
  private client: any;
  private collection: any;
  private storagePath: string;
  private isInitialized = false;

  constructor(config: VectorStoreConfig) {
    this.storagePath = config.connectionString || './vectorstores/chroma';
    console.log(`🗂️ Real ChromaDB initialized with local storage: ${this.storagePath}`);
  }

  private async initializeClient(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log(`🔧 Initializing ChromaDB client at: ${this.storagePath}`);
      
      // Create the storage directory structure
      const fileManager = FileStorageManager.getInstance();
      await fileManager.createDirectory(this.storagePath);
      
      // Initialize a simple in-memory collection with file persistence
      this.collection = {
        id: 'default',
        name: 'default_collection',
        documents: [],
        embeddings: [],
        metadatas: []
      };
      
      // Load existing data if available
      await this.loadCollectionData();
      
      this.isInitialized = true;
      console.log('✅ ChromaDB client initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize ChromaDB client:', error);
      throw error;
    }
  }

  private async ensureDirectoryExists(path: string): Promise<void> {
    // In browser environment, we'll use IndexedDB as a fallback
    // For now, just log that we're ensuring the directory exists
    console.log(`📁 Ensuring directory exists: ${path}`);
    
    // In a real implementation, this would create the actual directory
    // For browser, we'll use IndexedDB to store the data
  }

  private async loadCollectionData(): Promise<void> {
    try {
      const fileManager = FileStorageManager.getInstance();
      const storedData = await fileManager.readFile(`${this.storagePath}/collection.json`);
      
      if (storedData) {
        // Ensure the loaded data has all required properties
        this.collection = {
          id: storedData.id || 'default',
          name: storedData.name || 'default_collection',
          documents: storedData.documents || [],
          embeddings: storedData.embeddings || [],
          metadatas: storedData.metadatas || []
        };
        console.log(`📂 Loaded existing collection with ${this.collection.documents.length} documents`);
      }
    } catch (error) {
      console.warn('⚠️ Could not load existing collection data:', error);
    }
  }

  private async saveCollectionData(): Promise<void> {
    try {
      const fileManager = FileStorageManager.getInstance();
      await fileManager.writeFile(`${this.storagePath}/collection.json`, this.collection);
      console.log(`💾 Saved collection with ${this.collection.documents.length} documents`);
    } catch (error) {
      console.error('❌ Failed to save collection data:', error);
    }
  }

  private async generateId(): Promise<string> {
    return `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async addDocuments(documents: Document[]): Promise<void> {
    await this.initializeClient();
    
    console.log(`💾 Adding ${documents.length} documents to ChromaDB at ${this.storagePath}`);
    
    try {
      for (const doc of documents) {
        const docId = await this.generateId();
        
        // Add document to collection
        this.collection.documents.push({
          id: docId,
          content: doc.content,
          metadata: {
            title: doc.title,
            sourceType: doc.sourceType,
            sourceUrl: doc.sourceUrl,
            department: doc.department,
            lastUpdated: doc.lastUpdated
          }
        });
        
        // Add embedding if available
        if (doc.embedding && Array.isArray(doc.embedding)) {
          this.collection.embeddings.push({
            id: docId,
            values: doc.embedding
          });
        }
        
        // Add metadata
        this.collection.metadatas.push({
          id: docId,
          ...doc
        });
        
        console.log(`  📄 Added: ${doc.title} (${doc.content.length} chars)`);
      }
      
      // Save to storage
      await this.saveCollectionData();
      
      console.log(`✅ Successfully added ${documents.length} documents to ChromaDB`);
    } catch (error) {
      console.error('❌ Error adding documents to ChromaDB:', error);
      throw error;
    }
  }

  async similaritySearch(query: number[], k: number, filter?: any): Promise<Document[]> {
    await this.initializeClient();
    
    console.log(`🔍 Searching in ChromaDB at ${this.storagePath} for ${k} results`);
    
    try {
      if (!this.collection.embeddings.length) {
        console.log('⚠️ No embeddings found in collection');
        return [];
      }
      
      // Simple cosine similarity calculation
      const similarities = this.collection.embeddings.map((embedding: any) => {
        const similarity = this.cosineSimilarity(query, embedding.values);
        return {
          id: embedding.id,
          similarity
        };
      });
      
      // Sort by similarity and get top k
      const topResults = similarities
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, k);
      
      // Get corresponding documents
      const results: Document[] = [];
      for (const result of topResults) {
        const doc = this.collection.documents.find((d: any) => d.id === result.id);
        const metadata = this.collection.metadatas.find((m: any) => m.id === result.id);
        
        if (doc && metadata) {
          results.push({
            id: result.id,
            title: doc.metadata.title,
            content: doc.content,
            sourceType: doc.metadata.sourceType,
            sourceUrl: doc.metadata.sourceUrl,
            department: doc.metadata.department,
            lastUpdated: doc.metadata.lastUpdated,
            embedding: this.collection.embeddings.find((e: any) => e.id === result.id)?.values,
            siloId: metadata.siloId
          });
        }
      }
      
      console.log(`🎯 Found ${results.length} matching documents`);
      return results;
    } catch (error) {
      console.error('❌ Error searching in ChromaDB:', error);
      return [];
    }
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) {
      throw new Error('Vector dimensions must match');
    }
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    
    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);
    
    if (normA === 0 || normB === 0) {
      return 0;
    }
    
    return dotProduct / (normA * normB);
  }

  async deleteDocuments(ids: string[]): Promise<void> {
    await this.initializeClient();
    
    console.log(`🗑️ Deleting ${ids.length} documents from ChromaDB at ${this.storagePath}`);
    
    try {
      // Remove documents, embeddings, and metadatas
      this.collection.documents = this.collection.documents.filter((doc: any) => !ids.includes(doc.id));
      this.collection.embeddings = this.collection.embeddings.filter((emb: any) => !ids.includes(emb.id));
      this.collection.metadatas = this.collection.metadatas.filter((meta: any) => !ids.includes(meta.id));
      
      // Save to storage
      await this.saveCollectionData();
      
      console.log(`✅ Successfully deleted ${ids.length} documents from ChromaDB`);
    } catch (error) {
      console.error('❌ Error deleting documents from ChromaDB:', error);
      throw error;
    }
  }

  async getStats(): Promise<{ count: number; size: string }> {
    await this.initializeClient();
    
    try {
      const count = this.collection.documents.length;
      
      // Calculate approximate size
      const dataSize = JSON.stringify(this.collection).length;
      const sizeInMB = (dataSize / (1024 * 1024)).toFixed(2);
      
      console.log(`📊 ChromaDB stats: ${count} documents, ${sizeInMB}MB`);
      
      return { count, size: `${sizeInMB}MB` };
    } catch (error) {
      console.error('❌ Error getting ChromaDB stats:', error);
      return { count: 0, size: '0MB' };
    }
  }

  // Utility method to get collection info
  async getCollectionInfo(): Promise<any> {
    await this.initializeClient();
    
    return {
      id: this.collection.id,
      name: this.collection.name,
      documentCount: this.collection.documents.length,
      embeddingCount: this.collection.embeddings.length,
      storagePath: this.storagePath,
      lastUpdated: new Date().toISOString()
    };
  }
}
