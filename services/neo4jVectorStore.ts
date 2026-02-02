import { Document } from '@langchain/core/documents';
import { VectorStoreConfig } from '../types';

export class Neo4jVectorStore {
  private config: VectorStoreConfig;
  private baseUrl: string;
  private authHeader?: string;

  constructor(config: VectorStoreConfig) {
    this.config = config;
    this.baseUrl = config.connectionString || 'http://localhost:7474';
    if (config.username && config.password) {
      const creds = `${config.username}:${config.password}`;
      this.authHeader = `Basic ${typeof btoa !== 'undefined' ? btoa(creds) : Buffer.from(creds).toString('base64')}`;
    }
  }

  private async runCypher(cypher: string, params: any = {}) {
    const url = this.baseUrl.endsWith('/') ? `${this.baseUrl}db/neo4j/tx/commit` : `${this.baseUrl}/db/neo4j/tx/commit`;
    const body = { statements: [{ statement: cypher, parameters: params }] };
    const headers: Record<string,string> = { 'Content-Type': 'application/json' };
    if (this.authHeader) headers['Authorization'] = this.authHeader;

    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Neo4j HTTP error ${res.status}: ${txt}`);
    }
    return res.json();
  }

  async addDocuments(documents: Document[]): Promise<void> {
    try {
      // Create nodes with vector property and metadata
      for (const d of documents) {
        const id = d.metadata?.id || `${Date.now()}_${Math.random()}`;
        // store as node with label Document and properties text, vector, metadata
        const cypher = `MERGE (n:Document {id: $id}) SET n.text = $text, n.metadata = $meta, n.vector = $vector`;
        await this.runCypher(cypher, { id, text: d.pageContent, meta: d.metadata || {}, vector: d.embedding || [] });
      }
    } catch (err) {
      console.error('Neo4j addDocuments failed:', err);
      throw err;
    }
  }

  async similaritySearch(queryEmbedding: number[], k: number = 10, filter?: any): Promise<Document[]> {
    try {
      // Use a simple cosine similarity computation in Cypher if server supports it via APOC or a plugin.
      // Fallback: retrieve all vectors and compute similarity client-side.
      const cypher = `MATCH (n:Document) RETURN n.id as id, n.text as text, n.metadata as metadata, n.vector as vector`;
      const resp = await this.runCypher(cypher);
      const rows = ((resp.results && resp.results[0] && resp.results[0].data) || []).map((r: any) => r.row[0] ? r.row[0] : r.row);

      const items = rows.map((r: any) => ({ id: r.id || r[0], text: r.text || r[1], metadata: r.metadata || r[2], vector: r.vector || r[3] }));

      // compute cosine similarities client-side
      const scored = items.map((it: any) => {
        const v = it.vector || [];
        let dot = 0, na = 0, nb = 0;
        for (let i=0;i<Math.min(v.length, queryEmbedding.length);i++) { dot += v[i]*queryEmbedding[i]; na += queryEmbedding[i]*queryEmbedding[i]; nb += v[i]*v[i]; }
        na = Math.sqrt(na); nb = Math.sqrt(nb);
        const sim = (na===0||nb===0)?0: dot/(na*nb);
        return { item: it, score: sim };
      });

      const top = scored.sort((a:any,b:any)=>b.score-a.score).slice(0,k);
      return top.map((t:any)=> new Document({ pageContent: t.item.text || '', metadata: t.item.metadata || { id: t.item.id } }));
    } catch (err) {
      console.error('Neo4j similaritySearch failed:', err);
      return [];
    }
  }

  async deleteDocuments(ids: string[]): Promise<void> {
    try {
      const cypher = `UNWIND $ids as id MATCH (n:Document {id: id}) DETACH DELETE n`;
      await this.runCypher(cypher, { ids });
    } catch (err) {
      console.error('Neo4j deleteDocuments failed:', err);
    }
  }

  async getStats(): Promise<{ count: number; size: string }> {
    try {
      const res = await this.runCypher('MATCH (n:Document) RETURN count(n) as c');
      const count = (res.results && res.results[0] && res.results[0].data && res.results[0].data[0] && res.results[0].data[0].row && res.results[0].data[0].row[0]) || 0;
      return { count, size: 'unknown' };
    } catch (err) {
      return { count: 0, size: '0MB' };
    }
  }
}

export default Neo4jVectorStore;
