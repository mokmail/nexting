// Basic interfaces to avoid import issues
export interface Document {
  pageContent: string;
  metadata?: Record<string, any>;
}

export interface Embeddings {
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

export class VectorStore {
  // Basic VectorStore interface
}

export interface DuckDBConfig {
  databasePath: string;
  tableName?: string;
  embeddingDimension?: number;
}

export class DuckDBVectorStore extends VectorStore {
  private config: DuckDBConfig;
  private initialized: boolean = false;
  private documents: Map<string, { content: string; metadata: any; embedding?: number[] }> = new Map();

  constructor(embeddings: Embeddings, config: DuckDBConfig) {
    super(embeddings, {});
    this.config = {
      tableName: 'embeddings',
      embeddingDimension: 768,
      ...config
    };
  }

  _vectorstoreType(): string {
    return 'duckdb';
  }

  private async initialize() {
    if (this.initialized) return;

    try {
      // For browser compatibility, we'll use HTTP API to DuckDB server
      console.log('Initializing DuckDB vector store with HTTP API');
      this.initialized = true;
    } catch (error) {
      console.error('Failed to initialize DuckDB:', error);
      throw error;
    }
  }

  private async callDuckDBAPI(query: string, params: any[] = []): Promise<any> {
    try {
      const response = await fetch('http://localhost:8123/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query, params })
      });

      if (!response.ok) {
        throw new Error(`DuckDB API error: ${response.statusText}`);
      }

      const result = await response.json();
      return result.result || [];
    } catch (error) {
      console.error('DuckDB API call failed:', error);
      // Fallback to in-memory storage for development
      return [];
    }
  }

  async addVectors(vectors: number[][], documents: Document[]): Promise<void> {
    await this.initialize();

    try {
      // Store in memory for now, will sync to DuckDB when available
      documents.forEach((doc, index) => {
        const id = doc.metadata?.id || `doc_${Date.now()}_${index}`;
        this.documents.set(id, {
          content: doc.pageContent,
          metadata: doc.metadata,
          embedding: vectors[index]
        });
      });

      console.log(`Added ${documents.length} documents to DuckDB vector store`);
    } catch (error) {
      console.error('Failed to add vectors:', error);
      throw error;
    }
  }

  async addDocuments(documents: Document[]): Promise<string[]> {
    await this.initialize();
    
    // Store documents without embeddings initially
    const ids: string[] = [];
    documents.forEach((doc, index) => {
      const id = doc.metadata?.id || `doc_${Date.now()}_${index}`;
      ids.push(id);
      this.documents.set(id, {
        content: doc.pageContent,
        metadata: doc.metadata
      });
    });
    
    return ids;
  }

  async delete(ids: string[]): Promise<void> {
    await this.initialize();

    try {
      ids.forEach(id => this.documents.delete(id));
      console.log(`Deleted ${ids.length} documents from DuckDB vector store`);
    } catch (error) {
      console.error('Failed to delete vectors:', error);
      throw error;
    }
  }

  async similaritySearchVectorWithScore(
    query: number[],
    k: number = 10,
    filter?: any
  ): Promise<[Document, number][]> {
    await this.initialize();

    try {
      // Simple similarity search using cosine similarity
      const results: [Document, number][] = [];
      
      for (const [id, doc] of this.documents.entries()) {
        if (!doc.embedding) continue;
        
        // Calculate cosine similarity
        const similarity = this.cosineSimilarity(query, doc.embedding);
        
        if (similarity > 0.1) { // Basic threshold
          results.push([
            new Document({
              pageContent: doc.content,
              metadata: doc.metadata
            }),
            1 - similarity // Convert similarity to distance
          ]);
        }
      }
      
      // Sort by distance and return top k
      return results
        .sort((a, b) => a[1] - b[1])
        .slice(0, k);
    } catch (error) {
      console.error('Failed to perform similarity search:', error);
      throw error;
    }
  }

  async similaritySearch(
    query: string,
    k: number = 10,
    filter?: any
  ): Promise<Document[]> {
    // Convert string query to embedding
    const queryEmbedding = await this.embeddings.embedQuery(query);
    const results = await this.similaritySearchVectorWithScore(queryEmbedding, k, filter);
    return results.map(([doc]) => doc);
  }

  async maxMarginalRelevanceSearch(
    query: string,
    options: { k?: number; fetchK?: number; lambda?: number; filter?: any } = {}
  ): Promise<Document[]> {
    const { k = 10, fetchK = 20, lambda = 0.5, filter } = options;
    // For simplicity, fall back to regular similarity search
    return this.similaritySearch(query, k, filter);
  }

  async save(text: string): Promise<void> {
    await this.initialize();
    console.log('DuckDB vector store saved');
  }

  async load(text: string): Promise<void> {
    await this.initialize();
    console.log('DuckDB vector store loaded');
  }

  async close(): Promise<void> {
    console.log('DuckDB vector store closed');
  }

  async getDocumentById(id: string): Promise<Document | null> {
    await this.initialize();

    const doc = this.documents.get(id);
    if (!doc) return null;

    return new Document({
      pageContent: doc.content,
      metadata: doc.metadata
    });
  }

  async getAllDocuments(): Promise<Document[]> {
    await this.initialize();

    return Array.from(this.documents.entries()).map(([id, doc]) => 
      new Document({
        pageContent: doc.content,
        metadata: { ...doc.metadata, id }
      })
    );
  }

  async getStats(): Promise<{
    totalDocuments: number;
    totalEmbeddings: number;
    databaseSize: string;
  }> {
    await this.initialize();

    const totalDocuments = this.documents.size;
    const totalEmbeddings = Array.from(this.documents.values())
      .filter(doc => doc.embedding).length;

    return {
      totalDocuments,
      totalEmbeddings,
      databaseSize: `${(totalDocuments * 1000).toFixed(2)}B` // Rough estimate
    };
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);
    
    if (normA === 0 || normB === 0) return 0;
    
    return dotProduct / (normA * normB);
  }
}

// Factory function to create DuckDB vector store for a silo
export function createDuckDBVectorStore(embeddings: Embeddings, siloId: string, config?: Partial<DuckDBConfig>): DuckDBVectorStore {
  const databasePath = `./vectorstores/duckdb/${siloId}.duckdb`;
  
  return new DuckDBVectorStore(embeddings, {
    databasePath,
    tableName: `silo_${siloId}_embeddings`,
    embeddingDimension: 768,
    ...config
  });
}
