import { Embeddings } from '@langchain/core/embeddings';

export interface OllamaEmbeddingsConfig {
  endpoint?: string; // e.g. http://ollama:11434 or proxied /api/ollama
  model?: string;
}

export class OllamaEmbeddings implements Embeddings {
  private config: OllamaEmbeddingsConfig;

  constructor(config: OllamaEmbeddingsConfig = {}) {
    this.config = {
      endpoint: config.endpoint || '/api/ollama',
      model: config.model || 'text-embedding-3-small',
      ...config
    };
  }

  private async callEmbeddingsAPI(input: string | string[]) {
    const endpoint = this.config.endpoint || '/api/ollama';
    const url = endpoint.endsWith('/') ? `${endpoint}api/embeddings` : `${endpoint}/api/embeddings`;

    try {
      const body = typeof input === 'string' ? { model: this.config.model, input } : { model: this.config.model, input };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => '<no body>');
        throw new Error(`Ollama embeddings API error: ${res.status} ${res.statusText} - ${txt}`);
      }

      const data = await res.json();

      // Support both single and batched responses
      if (Array.isArray(data) && data.length && data[0].embedding) {
        return data.map((d: any) => d.embedding as number[]);
      }

      if (data.embedding) return [data.embedding as number[]];

      // If response shape differs, try to find embedding field
      if (data.result && Array.isArray(data.result) && data.result[0] && data.result[0].embedding) {
        return data.result.map((r: any) => r.embedding as number[]);
      }

      throw new Error('Unexpected Ollama embeddings response format');
    } catch (err) {
      console.warn('Ollama embeddings call failed, returning empty vectors:', err);
      // Fallback: return zero vectors (length 768)
      const zeros = (n: number) => new Array(n).fill(0);
      if (typeof input === 'string') return [zeros(768)];
      return (input as string[]).map(() => zeros(768));
    }
  }

  async embedQuery(text: string): Promise<number[]> {
    const out = await this.callEmbeddingsAPI(text);
    return out[0];
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return this.callEmbeddingsAPI(texts) as Promise<number[][]>;
  }

}

export default OllamaEmbeddings;
