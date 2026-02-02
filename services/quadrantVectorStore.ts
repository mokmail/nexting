import { Document } from '@langchain/core/documents';
import { VectorStoreConfig } from '../types';

export class QuadrantVectorStore {
  private config: VectorStoreConfig;
  private baseUrl: string;

  constructor(config: VectorStoreConfig) {
    this.config = config;
    this.baseUrl = config.connectionString || 'http://localhost:8080';
  }

  private async postJson(path: string, body: any) {
    const url = this.baseUrl.endsWith('/') ? `${this.baseUrl}${path}` : `${this.baseUrl}/${path}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Quadrant API error ${res.status}: ${txt}`);
    }
    return res.json();
  }

  async addDocuments(documents: Document[]): Promise<void> {
    try {
      const payload = documents.map(d => ({ id: d.metadata?.id || `${Date.now()}_${Math.random()}`, text: d.pageContent, metadata: d.metadata }));
      await this.postJson('collections/upsert', { collection: this.config.indexName || 'default', items: payload });
    } catch (err) {
      console.error('Quadrant addDocuments failed:', err);
      throw err;
    }
  }

  async similaritySearch(queryEmbedding: number[], k: number = 10, filter?: any): Promise<Document[]> {
    try {
      const body: any = { collection: this.config.indexName || 'default', vector: queryEmbedding, topK: k };
      if (filter) body.filter = filter;
      const res = await this.postJson('collections/query', body);
      // Expecting results.items with id, text, metadata
      const items = res.items || [];
      return items.map((it: any) => new Document({ pageContent: it.text || it.payload || '', metadata: it.metadata || { id: it.id } }));
    } catch (err) {
      console.error('Quadrant similaritySearch failed:', err);
      return [];
    }
  }

  async deleteDocuments(ids: string[]): Promise<void> {
    try {
      await this.postJson('collections/delete', { collection: this.config.indexName || 'default', ids });
    } catch (err) {
      console.error('Quadrant delete failed:', err);
    }
  }

  async getStats(): Promise<{ count: number; size: string }> {
    try {
      const res = await fetch(this.baseUrl.endsWith('/') ? `${this.baseUrl}collections/stats` : `${this.baseUrl}/collections/stats`);
      if (!res.ok) return { count: 0, size: '0MB' };
      const data = await res.json();
      return { count: data.total || 0, size: data.size || '0MB' };
    } catch (err) {
      return { count: 0, size: '0MB' };
    }
  }
}

export default QuadrantVectorStore;
