export interface EmbeddingService {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
  getDimensions(): number;
}

export class OpenAIEmbeddingService implements EmbeddingService {
  private apiKey: string;
  private model: string;
  private dimensions: number;

  constructor(apiKey: string, model: string = 'text-embedding-ada-002') {
    this.apiKey = apiKey;
    this.model = model;
    this.dimensions = this.getModelDimensions(model);
  }

  async embed(text: string): Promise<number[]> {
    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: text,
          model: this.model,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.data[0].embedding;
    } catch (error) {
      throw new Error(`Embedding failed: ${error.message}`);
    }
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: texts,
          model: this.model,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.data.map((item: any) => item.embedding);
    } catch (error) {
      throw new Error(`Batch embedding failed: ${error.message}`);
    }
  }

  getDimensions(): number {
    return this.dimensions;
  }

  private getModelDimensions(model: string): number {
    const dimensions: { [key: string]: number } = {
      'text-embedding-ada-002': 1536,
      'text-embedding-3-small': 1536,
      'text-embedding-3-large': 3072,
    };
    return dimensions[model] || 1536;
  }
}

export class LocalEmbeddingService implements EmbeddingService {
  private modelPath: string;
  private dimensions: number;

  constructor(modelPath: string = './models/embedding-model', dimensions: number = 384) {
    this.modelPath = modelPath;
    this.dimensions = dimensions;
  }

  async embed(text: string): Promise<number[]> {
    // In a real implementation, this would use a local embedding model
    // For now, return a mock embedding
    return this.generateMockEmbedding(text);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return Promise.all(texts.map(text => this.embed(text)));
  }

  getDimensions(): number {
    return this.dimensions;
  }

  private generateMockEmbedding(text: string): number[] {
    // Generate a deterministic mock embedding based on text hash
    const hash = this.simpleHash(text);
    const embedding = new Array(this.dimensions).fill(0);
    
    for (let i = 0; i < this.dimensions; i++) {
      embedding[i] = Math.sin(hash + i) * 0.5 + 0.5;
    }
    
    // Normalize the embedding
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / norm);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash;
  }
}

export class OllamaEmbeddingService implements EmbeddingService {
  private baseUrl: string;
  private model: string;
  private dimensions: number;

  constructor(baseUrl: string, model: string = 'nomic-embed-text') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.model = model;
    this.dimensions = this.getModelDimensions(model);
  }

  async embed(text: string): Promise<number[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          prompt: text,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.embedding;
    } catch (error) {
      throw new Error(`Ollama embedding failed: ${error.message}`);
    }
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    // Ollama doesn't support batch embedding, so we'll do them individually
    return Promise.all(texts.map(text => this.embed(text)));
  }

  getDimensions(): number {
    return this.dimensions;
  }

  private getModelDimensions(model: string): number {
    const dimensions: { [key: string]: number } = {
      'nomic-embed-text': 768,
      'all-minilm': 384,
      'mxbai-embed-large': 1024,
    };
    return dimensions[model] || 768;
  }
}

export class EmbeddingServiceFactory {
  static create(type: 'openai' | 'local' | 'ollama', config: any): EmbeddingService {
    switch (type) {
      case 'openai':
        return new OpenAIEmbeddingService(config.apiKey, config.model);
      case 'local':
        return new LocalEmbeddingService(config.modelPath, config.dimensions);
      case 'ollama':
        return new OllamaEmbeddingService(config.baseUrl, config.model);
      default:
        throw new Error(`Unsupported embedding service type: ${type}`);
    }
  }
}
