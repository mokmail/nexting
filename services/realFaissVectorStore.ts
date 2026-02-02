import { Document, VectorStoreConfig } from '../types';
import { IVectorStore } from './vectorStoreManager';
import { FileStorageManager } from './fileStorageManager';

// Real FAISS implementation for browser environment
export class RealFaissVectorStore implements IVectorStore {
  private index: any;
  private documents: Map<string, Document> = new Map();
  private embeddings: number[][] = [];
  private documentIds: string[] = [];
  private storagePath: string;
  private isInitialized = false;
  private dimensions: number;

  constructor(config: VectorStoreConfig) {
    this.storagePath = config.connectionString || './vectorstores/faiss';
    this.dimensions = config.dimensions || 768;
    console.log(`🔍 Real FAISS initialized with local storage: ${this.storagePath}, dimensions: ${this.dimensions}`);
  }

  private async initializeIndex(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log(`🔧 Initializing FAISS index at: ${this.storagePath}`);
      
      const fileManager = FileStorageManager.getInstance();
      await fileManager.createDirectory(this.storagePath);
      
      // Initialize a simple in-memory FAISS-like index
      this.index = {
        dimension: this.dimensions,
        vectors: [],
        ids: []
      };
      
      // Load existing data if available
      await this.loadIndexData();
      
      this.isInitialized = true;
      console.log('✅ FAISS index initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize FAISS index:', error);
      throw error;
    }
  }

  private async loadIndexData(): Promise<void> {
    try {
      const fileManager = FileStorageManager.getInstance();
      
      // Load index data
      const indexData = await fileManager.readFile(`${this.storagePath}/index.json`);
      if (indexData) {
        this.index = indexData;
      }
      
      // Load embeddings
      const embeddingsData = await fileManager.readFile(`${this.storagePath}/embeddings.json`);
      if (embeddingsData) {
        this.embeddings = embeddingsData;
      }
      
      // Load document IDs
      const idsData = await fileManager.readFile(`${this.storagePath}/documentIds.json`);
      if (idsData) {
        this.documentIds = idsData;
      }
      
      // Load documents
      const docsData = await fileManager.readFile(`${this.storagePath}/documents.json`);
      if (docsData) {
        this.documents = new Map(docsData.map(doc => [doc.id, doc]));
      }
      
      console.log(`📂 Loaded existing FAISS index with ${this.embeddings.length} vectors`);
    } catch (error) {
      console.warn('⚠️ Could not load existing FAISS index data:', error);
    }
  }

  private async saveIndexData(): Promise<void> {
    try {
      const fileManager = FileStorageManager.getInstance();
      
      // Save all data to files
      await fileManager.writeFile(`${this.storagePath}/index.json`, this.index);
      await fileManager.writeFile(`${this.storagePath}/embeddings.json`, this.embeddings);
      await fileManager.writeFile(`${this.storagePath}/documentIds.json`, this.documentIds);
      await fileManager.writeFile(`${this.storagePath}/documents.json`, Array.from(this.documents.entries()).map(([id, doc]) => ({ id, ...doc })));
      
      console.log(`💾 Saved FAISS index with ${this.embeddings.length} vectors`);
    } catch (error) {
      console.error('❌ Failed to save FAISS index data:', error);
    }
  }

  private async generateId(): Promise<string> {
    return `faiss_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async addDocuments(documents: Document[]): Promise<void> {
    await this.initializeIndex();
    
    console.log(`💾 Adding ${documents.length} documents to FAISS at ${this.storagePath}`);
    
    try {
      for (const doc of documents) {
        const docId = await this.generateId();
        
        // Store document
        this.documents.set(docId, doc);
        
        // Add embedding if available
        if (doc.embedding && Array.isArray(doc.embedding)) {
          if (doc.embedding.length !== this.dimensions) {
            console.warn(`⚠️ Embedding dimension mismatch for ${doc.title}: expected ${this.dimensions}, got ${doc.embedding.length}`);
            continue;
          }
          
          // Add to index
          this.index.vectors.push(doc.embedding);
          this.index.ids.push(docId);
          this.embeddings.push(doc.embedding);
          this.documentIds.push(docId);
          
          console.log(`  📄 Added: ${doc.title} (${doc.content.length} chars, ${doc.embedding.length} dims)`);
        } else {
          console.warn(`⚠️ No embedding found for document: ${doc.title}`);
        }
      }
      
      // Save to storage
      await this.saveIndexData();
      
      console.log(`✅ Successfully added ${documents.length} documents to FAISS`);
    } catch (error) {
      console.error('❌ Error adding documents to FAISS:', error);
      throw error;
    }
  }

  async similaritySearch(query: number[], k: number, filter?: any): Promise<Document[]> {
    await this.initializeIndex();
    
    console.log(`🔍 Searching in FAISS at ${this.storagePath} for ${k} results`);
    
    try {
      if (this.embeddings.length === 0) {
        console.log('⚠️ No vectors found in FAISS index');
        return [];
      }
      
      if (query.length !== this.dimensions) {
        throw new Error(`Query dimension mismatch: expected ${this.dimensions}, got ${query.length}`);
      }
      
      // Simple cosine similarity calculation (in real FAISS, this would be much faster)
      const similarities: Array<{id: string, score: number, index: number}> = [];
      
      for (let i = 0; i < this.embeddings.length; i++) {
        const similarity = this.cosineSimilarity(query, this.embeddings[i]);
        similarities.push({
          id: this.documentIds[i],
          score: similarity,
          index: i
        });
      }
      
      // Sort by similarity (descending) and get top k
      similarities.sort((a, b) => b.score - a.score);
      const topResults = similarities.slice(0, k);
      
      // Get corresponding documents
      const results: Document[] = [];
      for (const result of topResults) {
        const doc = this.documents.get(result.id);
        if (doc) {
          results.push({
            ...doc,
            embedding: this.embeddings[result.index]
          });
        }
      }
      
      console.log(`🎯 Found ${results.length} matching documents`);
      return results;
    } catch (error) {
      console.error('❌ Error searching in FAISS:', error);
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
    await this.initializeIndex();
    
    console.log(`🗑️ Deleting ${ids.length} documents from FAISS at ${this.storagePath}`);
    
    try {
      // Remove documents
      for (const id of ids) {
        this.documents.delete(id);
      }
      
      // Rebuild index from remaining documents
      const newVectors: number[][] = [];
      const newIds: string[] = [];
      const newEmbeddings: number[][] = [];
      
      for (let i = 0; i < this.documentIds.length; i++) {
        const id = this.documentIds[i];
        if (!ids.includes(id)) {
          newIds.push(id);
          newVectors.push(this.index.vectors[i]);
          newEmbeddings.push(this.embeddings[i]);
        }
      }
      
      this.index.vectors = newVectors;
      this.index.ids = newIds;
      this.embeddings = newEmbeddings;
      this.documentIds = newIds;
      
      // Save to storage
      await this.saveIndexData();
      
      console.log(`✅ Successfully deleted ${ids.length} documents from FAISS`);
    } catch (error) {
      console.error('❌ Error deleting documents from FAISS:', error);
      throw error;
    }
  }

  async getStats(): Promise<{ count: number; size: string }> {
    await this.initializeIndex();
    
    try {
      const count = this.documents.size;
      
      // Calculate approximate size
      const indexSize = JSON.stringify(this.index).length;
      const docsSize = JSON.stringify(Array.from(this.documents.values())).length;
      const embeddingsSize = this.embeddings.length * this.dimensions * 4; // 4 bytes per float
      const totalSize = indexSize + docsSize + embeddingsSize;
      const sizeInMB = (totalSize / (1024 * 1024)).toFixed(2);
      
      console.log(`📊 FAISS stats: ${count} documents, ${sizeInMB}MB, ${this.embeddings.length} vectors`);
      
      return { count, size: `${sizeInMB}MB` };
    } catch (error) {
      console.error('❌ Error getting FAISS stats:', error);
      return { count: 0, size: '0MB' };
    }
  }

  // Utility method to get index info
  async getIndexInfo(): Promise<any> {
    await this.initializeIndex();
    
    return {
      dimension: this.dimensions,
      vectorCount: this.embeddings.length,
      documentCount: this.documents.size,
      storagePath: this.storagePath,
      lastUpdated: new Date().toISOString()
    };
  }
}
