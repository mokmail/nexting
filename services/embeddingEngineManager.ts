export interface EmbeddingEngineConfig {
  id: string;
  name: string;
  description?: string;
  provider: string;
  model: string;
  endpoint?: string;
  dimensions: number;
  apiKey?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  testResults?: {
    success: boolean;
    message: string;
    details: any;
    timestamp: number;
  }[];
}

export class EmbeddingEngineManager {
  private static instance: EmbeddingEngineManager;
  private engines: EmbeddingEngineConfig[] = [];
  private readonly STORAGE_KEY = 'embedding_engines';

  private constructor() {
    this.loadEngines();
    this.initializeDefaultEngines();
  }

  static getInstance(): EmbeddingEngineManager {
    if (!EmbeddingEngineManager.instance) {
      EmbeddingEngineManager.instance = new EmbeddingEngineManager();
    }
    return EmbeddingEngineManager.instance;
  }

  /**
   * Load embedding engines from localStorage
   */
  private loadEngines(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.engines = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Error loading embedding engines:', error);
      this.engines = [];
    }
  }

  /**
   * Save embedding engines to localStorage
   */
  private saveEngines(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.engines));
    } catch (error) {
      console.error('Error saving embedding engines:', error);
    }
  }

  /**
   * Initialize default embedding engines
   */
  private initializeDefaultEngines(): void {
    const defaultEngines: EmbeddingEngineConfig[] = [
      {
        id: 'openai-ada-002',
        name: 'OpenAI Ada-002',
        description: 'OpenAI\'s reliable text-embedding-ada-002 model',
        provider: 'openai',
        model: 'text-embedding-ada-002',
        endpoint: 'https://api.openai.com/v1',
        dimensions: 1536,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'ollama-nomic',
        name: 'Ollama Nomic Embed',
        description: 'Local Nomic embed text model via Ollama',
        provider: 'ollama',
        model: 'nomic-embed-text:latest',
        endpoint: 'http://localhost:11434',
        dimensions: 768,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'openwebui-nomic',
        name: 'OpenWebUI Nomic Embed',
        description: 'Nomic embed text model via OpenWebUI',
        provider: 'openwebui',
        model: 'nomic-embed-text:latest',
        endpoint: 'http://localhost:3005',
        dimensions: 768,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];

    // Only add defaults if no engines exist
    if (this.engines.length === 0) {
      this.engines = defaultEngines;
      this.saveEngines();
    }
  }

  /**
   * Get all embedding engines
   */
  getEngines(): EmbeddingEngineConfig[] {
    return this.engines;
  }

  /**
   * Get active embedding engines
   */
  getActiveEngines(): EmbeddingEngineConfig[] {
    return this.engines.filter(engine => engine.isActive);
  }

  /**
   * Get embedding engine by ID
   */
  getEngine(id: string): EmbeddingEngineConfig | undefined {
    return this.engines.find(engine => engine.id === id);
  }

  /**
   * Create a new embedding engine
   */
  createEngine(config: Omit<EmbeddingEngineConfig, 'id' | 'createdAt' | 'updatedAt'>): EmbeddingEngineConfig {
    const newEngine: EmbeddingEngineConfig = {
      ...config,
      id: `engine-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.engines.push(newEngine);
    this.saveEngines();
    return newEngine;
  }

  /**
   * Update an existing embedding engine
   */
  updateEngine(id: string, updates: Partial<Omit<EmbeddingEngineConfig, 'id' | 'createdAt'>>): EmbeddingEngineConfig | null {
    const engineIndex = this.engines.findIndex(engine => engine.id === id);
    if (engineIndex === -1) return null;

    this.engines[engineIndex] = {
      ...this.engines[engineIndex],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.saveEngines();
    return this.engines[engineIndex];
  }

  /**
   * Delete an embedding engine
   */
  deleteEngine(id: string): boolean {
    const engineIndex = this.engines.findIndex(engine => engine.id === id);
    if (engineIndex === -1) return false;

    this.engines.splice(engineIndex, 1);
    this.saveEngines();
    return true;
  }

  /**
   * Toggle engine active status
   */
  toggleEngineActive(id: string): boolean {
    const engine = this.getEngine(id);
    if (!engine) return false;

    engine.isActive = !engine.isActive;
    engine.updatedAt = new Date().toISOString();
    this.saveEngines();
    return engine.isActive;
  }

  /**
   * Add test result to an engine
   */
  addTestResult(id: string, result: EmbeddingEngineConfig['testResults'][0]): void {
    const engine = this.getEngine(id);
    if (!engine) return;

    if (!engine.testResults) {
      engine.testResults = [];
    }

    // Keep only the last 10 test results
    engine.testResults.push(result);
    if (engine.testResults.length > 10) {
      engine.testResults = engine.testResults.slice(-10);
    }

    engine.updatedAt = new Date().toISOString();
    this.saveEngines();
  }

  /**
   * Get engines by provider
   */
  getEnginesByProvider(provider: string): EmbeddingEngineConfig[] {
    return this.engines.filter(engine => engine.provider === provider);
  }

  /**
   * Export engines to JSON
   */
  exportEngines(): string {
    return JSON.stringify(this.engines, null, 2);
  }

  /**
   * Import engines from JSON
   */
  importEngines(jsonData: string): { success: number; errors: string[] } {
    try {
      const importedEngines = JSON.parse(jsonData);
      let successCount = 0;
      const errors: string[] = [];

      if (!Array.isArray(importedEngines)) {
        errors.push('Invalid format: Expected array of engines');
        return { success: 0, errors };
      }

      for (const engineData of importedEngines) {
        try {
          // Validate required fields
          if (!engineData.name || !engineData.provider || !engineData.model) {
            errors.push(`Invalid engine data: Missing required fields for ${engineData.name || 'unnamed'}`);
            continue;
          }

          // Create new engine with fresh ID and timestamps
          const newEngine = this.createEngine({
            name: engineData.name,
            description: engineData.description,
            provider: engineData.provider,
            model: engineData.model,
            endpoint: engineData.endpoint,
            dimensions: engineData.dimensions || 768,
            apiKey: engineData.apiKey,
            isActive: engineData.isActive !== false // Default to true
          });

          successCount++;
        } catch (error) {
          errors.push(`Failed to import engine ${engineData.name || 'unnamed'}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      return { success: successCount, errors };
    } catch (error) {
      return { success: 0, errors: [`Failed to parse JSON: ${error instanceof Error ? error.message : 'Unknown error'}`] };
    }
  }

  /**
   * Clear all engines
   */
  clearAllEngines(): void {
    this.engines = [];
    this.saveEngines();
  }
}
