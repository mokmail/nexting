import EnhancedDocumentIndexer, { DualIndexingConfig, LoadResult } from './enhancedDocumentIndexer';
import OpenSearchService from './openSearchService';

export interface IndexingStatus {
  documentId: string;
  fileName: string;
  filePath: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number; // 0-100
  openSearchIndexed: boolean;
  vectorIndexed: boolean;
  chunksIndexed: number;
  totalChunks: number;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
}

export interface IndexingJob {
  id: string;
  type: 'single' | 'batch' | 'directory';
  status: 'queued' | 'running' | 'completed' | 'failed';
  documents: IndexingStatus[];
  totalDocuments: number;
  completedDocuments: number;
  failedDocuments: number;
  startedAt: Date;
  completedAt?: Date;
  config: DualIndexingConfig;
}

export interface IndexingStats {
  totalDocuments: number;
  openSearchIndexed: number;
  vectorIndexed: number;
  dualIndexed: number;
  totalChunks: number;
  averageProcessingTime: number;
  recentJobs: IndexingJob[];
}

export class DualIndexingService {
  private documentIndexer: EnhancedDocumentIndexer;
  private openSearchService: OpenSearchService;
  private activeJobs = new Map<string, IndexingJob>();
  private indexingQueue: IndexingJob[] = [];
  private isProcessing = false;

  constructor(config: DualIndexingConfig) {
    this.documentIndexer = new EnhancedDocumentIndexer(config);
    this.openSearchService = new OpenSearchService(
      config.openSearchConfig?.host,
      config.openSearchConfig?.port,
      config.openSearchConfig?.indexName
    );
  }

  /**
   * Initialize both indexing services
   */
  async initialize(): Promise<void> {
    await Promise.all([
      this.documentIndexer.initializeSearchIndex(),
      this.documentIndexer.initializeVectorStore()
    ]);
    console.log('✅ Dual indexing service initialized');
  }

  /**
   * Index a single document with dual indexing
   */
  async indexDocument(filePath: string): Promise<IndexingStatus> {
    const jobId = `single_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fileName = filePath.split('/').pop() || 'unknown';
    const documentId = filePath; // Use file path as document ID

    const status: IndexingStatus = {
      documentId,
      fileName,
      filePath,
      status: 'processing',
      progress: 0,
      openSearchIndexed: false,
      vectorIndexed: false,
      chunksIndexed: 0,
      totalChunks: 0,
      startedAt: new Date()
    };

    try {
      // Create document source
      const source = {
        id: documentId,
        type: 'file' as const,
        location: filePath,
        metadata: {},
        lastModified: new Date()
      };

      status.progress = 10;

      // Load and index document
      const result: LoadResult = await this.documentIndexer.loadDocument(source);

      status.progress = 50;
      status.totalChunks = result.chunks.length;

      if (result.success) {
        status.openSearchIndexed = result.searchIndexed || false;
        status.vectorIndexed = result.vectorIndexed || false;
        status.chunksIndexed = result.chunksIndexed || 0;
        status.progress = 100;
        status.status = 'completed';
        status.completedAt = new Date();
      } else {
        status.status = 'failed';
        status.error = result.errors.join('; ');
        status.completedAt = new Date();
      }

    } catch (error) {
      status.status = 'failed';
      status.error = error.message;
      status.completedAt = new Date();
      console.error('❌ Document indexing failed:', error);
    }

    return status;
  }

  /**
   * Index multiple documents in batch
   */
  async indexDocuments(filePaths: string[]): Promise<IndexingJob> {
    const jobId = `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const job: IndexingJob = {
      id: jobId,
      type: 'batch',
      status: 'running',
      documents: [],
      totalDocuments: filePaths.length,
      completedDocuments: 0,
      failedDocuments: 0,
      startedAt: new Date(),
      config: this.documentIndexer.getConfig()
    };

    this.activeJobs.set(jobId, job);

    // Process documents
    for (let i = 0; i < filePaths.length; i++) {
      const filePath = filePaths[i];
      try {
        const status = await this.indexDocument(filePath);
        job.documents.push(status);

        if (status.status === 'completed') {
          job.completedDocuments++;
        } else {
          job.failedDocuments++;
        }

        // Update job progress
        job.documents = [...job.documents]; // Trigger reactivity if needed

      } catch (error) {
        console.error(`Failed to index document ${filePath}:`, error);
        job.failedDocuments++;
      }
    }

    job.status = job.failedDocuments === 0 ? 'completed' : 'failed';
    job.completedAt = new Date();

    return job;
  }

  /**
   * Index all documents in a directory
   */
  async indexDirectory(directoryPath: string, recursive: boolean = true): Promise<IndexingJob> {
    const jobId = `dir_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const job: IndexingJob = {
      id: jobId,
      type: 'directory',
      status: 'running',
      documents: [],
      totalDocuments: 0,
      completedDocuments: 0,
      failedDocuments: 0,
      startedAt: new Date(),
      config: this.documentIndexer.getConfig()
    };

    this.activeJobs.set(jobId, job);

    try {
      // Scan directory for documents
      const filePaths = await this.documentIndexer.scanDirectory(directoryPath, recursive);
      job.totalDocuments = filePaths.length;

      // Index all documents
      const batchJob = await this.indexDocuments(filePaths);

      // Copy results to directory job
      job.documents = batchJob.documents;
      job.completedDocuments = batchJob.completedDocuments;
      job.failedDocuments = batchJob.failedDocuments;
      job.status = batchJob.status;
      job.completedAt = batchJob.completedAt;

    } catch (error) {
      job.status = 'failed';
      job.completedAt = new Date();
      console.error('❌ Directory indexing failed:', error);
    }

    return job;
  }

  /**
   * Get indexing statistics
   */
  async getIndexingStats(): Promise<IndexingStats> {
    const stats: IndexingStats = {
      totalDocuments: 0,
      openSearchIndexed: 0,
      vectorIndexed: 0,
      dualIndexed: 0,
      totalChunks: 0,
      averageProcessingTime: 0,
      recentJobs: Array.from(this.activeJobs.values()).slice(-10)
    };

    // Get stats from OpenSearch
    try {
      const searchStats = await this.openSearchService.getIndexStats();
      stats.totalDocuments = searchStats.totalDocuments;
      stats.totalChunks = searchStats.indexSize; // Approximation
    } catch (error) {
      console.warn('Failed to get OpenSearch stats:', error);
    }

    return stats;
  }

  /**
   * Get active indexing jobs
   */
  getActiveJobs(): IndexingJob[] {
    return Array.from(this.activeJobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): IndexingJob | undefined {
    return this.activeJobs.get(jobId);
  }

  /**
   * Cancel indexing job
   */
  cancelJob(jobId: string): boolean {
    const job = this.activeJobs.get(jobId);
    if (job && job.status === 'running') {
      job.status = 'failed';
      job.completedAt = new Date();
      return true;
    }
    return false;
  }

  /**
   * Delete document from both indexes
   */
  async deleteDocument(documentId: string): Promise<boolean> {
    try {
      await this.documentIndexer.deleteDocument(documentId);
      return true;
    } catch (error) {
      console.error('❌ Failed to delete document:', error);
      return false;
    }
  }

  /**
   * Health check for dual indexing services
   */
  async healthCheck(): Promise<{
    openSearch: boolean;
    vectorStore: boolean;
    documentIndexer: boolean;
  }> {
    try {
      const [openSearchHealth, indexerHealth] = await Promise.all([
        this.openSearchService.healthCheck(),
        this.documentIndexer.healthCheck()
      ]);

      return {
        openSearch: openSearchHealth,
        vectorStore: true, // TODO: Implement proper vector store health check
        documentIndexer: indexerHealth.localStorage
      };
    } catch (error) {
      console.error('❌ Health check failed:', error);
      return {
        openSearch: false,
        vectorStore: false,
        documentIndexer: false
      };
    }
  }

  /**
   * Update indexing configuration
   */
  updateConfig(newConfig: Partial<DualIndexingConfig>): void {
    // Update document indexer config
    const currentConfig = this.documentIndexer.getConfig();
    this.documentIndexer.updateConfig({ ...currentConfig, ...newConfig });

    // Reinitialize services if needed
    if (newConfig.openSearchConfig || newConfig.vectorStoreConfig) {
      this.initialize().catch(console.error);
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): DualIndexingConfig {
    return this.documentIndexer.getConfig();
  }
}

export default DualIndexingService;
