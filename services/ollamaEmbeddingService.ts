import { OllamaEmbeddings } from '@langchain/ollama';

export interface OllamaEmbeddingConfig {
  model: string;
  baseUrl: string;
  dimensions?: number;
}

export class OllamaEmbeddingService {
  private embeddings: OllamaEmbeddings;
  private config: OllamaEmbeddingConfig;

  constructor(config: OllamaEmbeddingConfig) {
    this.config = config;
    this.embeddings = new OllamaEmbeddings({
      model: config.model,
      baseUrl: config.baseUrl,
    });
  }

  /**
   * Create embeddings for a single text
   */
  async embedText(text: string): Promise<number[]> {
    try {
      const embedding = await this.embeddings.embedQuery(text);
      return embedding;
    } catch (error) {
      console.error('Error creating embedding with Ollama:', error);
      throw new Error(`Failed to create embedding: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Create embeddings for multiple texts (batch processing)
   */
  async embedTexts(texts: string[]): Promise<number[][]> {
    try {
      const embeddings = await this.embeddings.embedDocuments(texts);
      return embeddings;
    } catch (error) {
      console.error('Error creating batch embeddings with Ollama:', error);
      throw new Error(`Failed to create batch embeddings: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Test the connection to Ollama
   */
  async testConnection(): Promise<{ success: boolean; message: string; modelInfo?: any }> {
    try {
      // Try to embed a simple test text
      const testText = "This is a test to verify Ollama embeddings are working.";
      const embedding = await this.embedText(testText);
      
      // Get model information
      const modelInfo = await this.getModelInfo();
      
      return {
        success: true,
        message: `Successfully connected to Ollama. Model: ${this.config.model}, Dimensions: ${embedding.length}`,
        modelInfo: {
          model: this.config.model,
          dimensions: embedding.length,
          baseUrl: this.config.baseUrl,
          ...modelInfo
        }
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to connect to Ollama: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Get model information from Ollama
   */
  private async getModelInfo(): Promise<any> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/show`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: this.config.model,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const modelData = await response.json();
      return modelData;
    } catch (error) {
      console.warn('Could not fetch model info:', error);
      return null;
    }
  }

  /**
   * Get available embedding models from Ollama
   */
  static async getAvailableModels(baseUrl: string): Promise<string[]> {
    try {
      const response = await fetch(`${baseUrl}/api/tags`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Filter models that support embeddings
      const embeddingModels = data.models
        .filter((model: any) => {
          // Check if model name suggests embedding capability
          const modelName = model.name.toLowerCase();
          return modelName.includes('embed') || 
                 modelName.includes('nomic') || 
                 modelName.includes('all-minilm') ||
                 modelName.includes('bge') ||
                 modelName.includes('e5');
        })
        .map((model: any) => model.name);

      return embeddingModels;
    } catch (error) {
      console.error('Error fetching Ollama models:', error);
      throw new Error(`Failed to fetch models: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<OllamaEmbeddingConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.embeddings = new OllamaEmbeddings({
      model: this.config.model,
      baseUrl: this.config.baseUrl,
    });
  }

  /**
   * Get current configuration
   */
  getConfig(): OllamaEmbeddingConfig {
    return { ...this.config };
  }

  /**
   * Calculate similarity between two embeddings
   */
  static cosineSimilarity(embedding1: number[], embedding2: number[]): number {
    if (embedding1.length !== embedding2.length) {
      throw new Error('Embeddings must have the same dimensions');
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i];
      norm1 += embedding1[i] * embedding1[i];
      norm2 += embedding2[i] * embedding2[i];
    }

    norm1 = Math.sqrt(norm1);
    norm2 = Math.sqrt(norm2);

    if (norm1 === 0 || norm2 === 0) {
      return 0;
    }

    return dotProduct / (norm1 * norm2);
  }

  /**
   * Find most similar embedding from a list
   */
  static findMostSimilar(
    queryEmbedding: number[], 
    candidateEmbeddings: number[][]
  ): { index: number; similarity: number } {
    let maxSimilarity = -1;
    let bestIndex = -1;

    for (let i = 0; i < candidateEmbeddings.length; i++) {
      const similarity = this.cosineSimilarity(queryEmbedding, candidateEmbeddings[i]);
      if (similarity > maxSimilarity) {
        maxSimilarity = similarity;
        bestIndex = i;
      }
    }

    return { index: bestIndex, similarity: maxSimilarity };
  }
}
