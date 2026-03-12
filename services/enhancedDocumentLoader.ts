import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import OpenSearchService, { DocumentChunk as OpenSearchDocumentChunk } from '../services/openSearchService';

export interface DocumentLoaderConfig {
  // File processing settings
  maxFileSize: number; // bytes
  supportedExtensions: string[];
  chunkSize: number; // characters per chunk
  chunkOverlap: number; // characters overlap between chunks

  // Content extraction settings
  extractMetadata: boolean;
  extractTables: boolean;
  extractImages: boolean;
  extractLinks: boolean;

  // Processing settings
  enableParallelProcessing: boolean;
  maxConcurrency: number;
  timeoutMs: number;

  // Filtering settings
  excludePatterns: string[];
  includePatterns: string[];
  minChunkLength: number;

  // Quality settings
  normalizeText: boolean;
  removeWhitespace: boolean;
  filterEmptyChunks: boolean;

  // OpenSearch settings
  enableOpenSearchIndexing: boolean;
  openSearchConfig?: {
    host?: string;
    port?: number;
    indexName?: string;
  };
}

export interface DocumentChunk {
  id: string;
  content: string;
  metadata: ChunkMetadata;
  source: DocumentSource;
}

export interface DocumentSource {
  id: string;
  type: 'file' | 'url' | 'api' | 'database';
  location: string;
  metadata: Record<string, any>;
  lastModified?: Date;
  checksum?: string;
}

export interface ChunkMetadata {
  chunkIndex: number;
  totalChunks: number;
  charStart: number;
  charEnd: number;
  wordCount: number;
  sentenceCount: number;
  hasTables?: boolean;
  hasImages?: boolean;
  hasLinks?: boolean;
  language?: string;
  confidence?: number;
}

export interface LoadResult {
  success: boolean;
  documentId: string;
  chunks: DocumentChunk[];
  metadata: Record<string, any>;
  errors: string[];
  processingTime: number;
  searchIndexed?: boolean;
  chunksIndexed?: number;
}

export class EnhancedDocumentLoader {
  private openSearchService?: OpenSearchService;

  constructor(private config: DocumentLoaderConfig) {
    if (config.enableOpenSearchIndexing && config.openSearchConfig) {
      this.openSearchService = new OpenSearchService(
        config.openSearchConfig.host,
        config.openSearchConfig.port,
        config.openSearchConfig.indexName
      );
    }
  }

  /**
   * Initialize OpenSearch index
   */
  async initializeSearchIndex(): Promise<void> {
    if (this.openSearchService) {
      await this.openSearchService.initializeIndex();
      console.log('✅ Enhanced Document Loader: OpenSearch index initialized');
    }
  }

  /**
   * Load document from various sources with OpenSearch indexing
   */
  async loadDocument(source: DocumentSource): Promise<LoadResult> {
    const startTime = Date.now();
    const result: LoadResult = {
      success: false,
      documentId: source.id,
      chunks: [],
      metadata: {},
      errors: [],
      processingTime: 0,
      searchIndexed: false,
      chunksIndexed: 0
    };

    try {
      // Validate source
      const validationError = this.validateSource(source);
      if (validationError) {
        result.errors.push(validationError);
        return result;
      }

      // Get appropriate processor
      const processor = this.getProcessor(source.type);
      if (!processor) {
        result.errors.push(`No processor found for source type: ${source.type}`);
        return result;
      }

      // Extract content
      const content = await processor.extractContent(source, this.config);
      if (!content) {
        result.errors.push('Failed to extract content from source');
        return result;
      }

      // Process content
      const processedContent = this.processContent(content);

      // Create chunks
      const chunks = this.createChunks(processedContent, source);

      // Filter chunks
      const filteredChunks = this.filterChunks(chunks);

      // Extract metadata
      const metadata = this.config.extractMetadata
        ? await this.extractDocumentMetadata(source, processedContent)
        : {};

      result.success = true;
      result.chunks = filteredChunks;
      result.metadata = metadata;

      // Index in OpenSearch if enabled
      if (this.openSearchService && filteredChunks.length > 0) {
        try {
          const chunksIndexed = await this.indexChunksInOpenSearch(filteredChunks, source, metadata);
          result.searchIndexed = true;
          result.chunksIndexed = chunksIndexed;
          console.log(`✅ Indexed ${chunksIndexed} chunks for document ${source.id}`);
        } catch (indexError) {
          console.error('❌ Failed to index document in OpenSearch:', indexError);
          result.errors.push(`Search indexing failed: ${indexError.message}`);
        }
      }

    } catch (error) {
      result.errors.push(`Document loading failed: ${error.message}`);
    } finally {
      result.processingTime = Date.now() - startTime;
    }

    return result;
  }

  /**
   * Index document chunks in OpenSearch
   */
  private async indexChunksInOpenSearch(
    chunks: DocumentChunk[],
    source: DocumentSource,
    docMetadata: Record<string, any>
  ): Promise<number> {
    if (!this.openSearchService) {
      throw new Error('OpenSearch service not configured');
    }

    const openSearchChunks: OpenSearchDocumentChunk[] = chunks.map(chunk => ({
      id: chunk.id,
      documentId: source.id,
      content: chunk.content,
      title: docMetadata.title || source.location.split('/').pop() || 'Untitled',
      source: source.location,
      sourceType: source.type,
      chunkIndex: chunk.metadata.chunkIndex,
      totalChunks: chunk.metadata.totalChunks,
      metadata: {
        author: docMetadata.author,
        createdAt: source.lastModified?.toISOString(),
        modifiedAt: source.lastModified?.toISOString(),
        fileType: this.getFileTypeFromSource(source),
        tags: docMetadata.tags || [],
        language: chunk.metadata.language,
        wordCount: chunk.metadata.wordCount,
        sentenceCount: chunk.metadata.sentenceCount,
        hasTables: chunk.metadata.hasTables,
        hasImages: chunk.metadata.hasImages,
        hasLinks: chunk.metadata.hasLinks
      }
    }));

    await this.openSearchService.indexDocuments(openSearchChunks);
    return openSearchChunks.length;
  }

  /**
   * Load multiple documents in parallel with OpenSearch indexing
   */
  async loadDocuments(sources: DocumentSource[]): Promise<LoadResult[]> {
    if (!this.config.enableParallelProcessing) {
      return this.loadDocumentsSequential(sources);
    }

    const concurrency = Math.min(this.config.maxConcurrency, sources.length);
    const results: LoadResult[] = [];

    // Process in batches
    for (let i = 0; i < sources.length; i += concurrency) {
      const batch = sources.slice(i, i + concurrency);
      const batchResults = await Promise.all(
        batch.map(source => this.loadDocument(source))
      );
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Load documents sequentially
   */
  private async loadDocumentsSequential(sources: DocumentSource[]): Promise<LoadResult[]> {
    const results: LoadResult[] = [];

    for (const source of sources) {
      const result = await this.loadDocument(source);
      results.push(result);
    }

    return results;
  }

  /**
   * Delete document from OpenSearch
   */
  async deleteDocument(documentId: string): Promise<boolean> {
    if (this.openSearchService) {
      try {
        await this.openSearchService.deleteDocument(documentId);
        console.log(`✅ Document deleted from OpenSearch: ${documentId}`);
        return true;
      } catch (error) {
        console.error('❌ Failed to delete document from OpenSearch:', error);
        return false;
      }
    }
    return true;
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<DocumentLoaderConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Reinitialize OpenSearch service if config changed
    if (newConfig.enableOpenSearchIndexing !== undefined ||
        newConfig.openSearchConfig !== undefined) {
      if (this.config.enableOpenSearchIndexing && this.config.openSearchConfig) {
        this.openSearchService = new OpenSearchService(
          this.config.openSearchConfig.host,
          this.config.openSearchConfig.port,
          this.config.openSearchConfig.indexName
        );
      } else {
        this.openSearchService = undefined;
      }
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): DocumentLoaderConfig {
    return { ...this.config };
  }

  // Private helper methods (existing implementation)
  private validateSource(source: DocumentSource): string | null {
    if (!source.id || !source.location) {
      return 'Source must have id and location';
    }

    if (!['file', 'url', 'api', 'database'].includes(source.type)) {
      return 'Invalid source type';
    }

    return null;
  }

  private getProcessor(sourceType: string) {
    return {
      extractContent: this.extractContent.bind(this)
    };
  }

  private async extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null> {
    try {
      switch (source.type) {
        case 'file':
          return this.extractFileContent(source.location);

        case 'url':
          return await this.extractUrlContent(source.location);

        case 'api':
          return await this.extractApiContent(source.location);

        case 'database':
          return await this.extractDatabaseContent(source.location);

        default:
          throw new Error(`Unsupported source type: ${source.type}`);
      }
    } catch (error) {
      console.error(`Failed to extract content from ${source.location}:`, error);
      return null;
    }
  }

  private extractFileContent(filePath: string): string | null {
    try {
      const ext = path.extname(filePath).toLowerCase();

      if (!this.config.supportedExtensions.includes(ext)) {
        throw new Error(`Unsupported file type: ${ext}`);
      }

      const stat = fs.statSync(filePath);
      if (stat.size > this.config.maxFileSize) {
        throw new Error(`File too large: ${stat.size} bytes (max: ${this.config.maxFileSize})`);
      }

      switch (ext) {
        case '.txt':
        case '.md':
        case '.csv':
        case '.json':
        case '.yaml':
        case '.yml':
          return fs.readFileSync(filePath, 'utf-8');

        case '.html':
        case '.htm':
          return this.extractHTMLContent(filePath);

        case '.pdf':
          return this.extractPDFContent(filePath);

        case '.docx':
          return this.extractDocxContent(filePath);

        case '.doc':
          return this.extractDocContent(filePath);

        case '.rtf':
          return this.extractRTFContent(filePath);

        default:
          throw new Error(`Unsupported file type: ${ext}`);
      }
    } catch (error) {
      console.error(`Failed to extract content from ${filePath}:`, error);
      return null;
    }
  }

  private async extractUrlContent(url: string): Promise<string> {
    // TODO: Implement URL content extraction
    return `URL content from ${url} - URL extraction not implemented`;
  }

  private async extractApiContent(apiUrl: string): Promise<string> {
    // TODO: Implement API content extraction
    return `API content from ${apiUrl} - API extraction not implemented`;
  }

  private async extractDatabaseContent(query: string): Promise<string> {
    // TODO: Implement database content extraction
    return `Database content from ${query} - Database extraction not implemented`;
  }

  private processContent(content: string): string {
    let processed = content;

    if (this.config.normalizeText) {
      // Normalize unicode characters
      processed = processed.normalize('NFKC');
    }

    if (this.config.removeWhitespace) {
      // Remove extra whitespace
      processed = processed.replace(/\s+/g, ' ').trim();
    }

    return processed;
  }

  private createChunks(content: string, source: DocumentSource): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    const sentences = content.split(/[.!?]+/);
    const chunkSize = this.config.chunkSize;
    const overlap = this.config.chunkOverlap;

    let currentChunk = '';
    let chunkIndex = 0;
    let charStart = 0;

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i].trim();
      if (!sentence) continue;

      const newChunk = currentChunk ? currentChunk + '. ' + sentence : sentence;

      if (newChunk.length > chunkSize && currentChunk) {
        // Create chunk
        const chunk: DocumentChunk = {
          id: `${source.id}_chunk_${chunkIndex}`,
          content: currentChunk.trim(),
          metadata: {
            chunkIndex,
            totalChunks: 0, // Will be updated later
            charStart,
            charEnd: charStart + currentChunk.length,
            wordCount: currentChunk.split(/\s+/).length,
            sentenceCount: currentChunk.split(/[.!?]+/).length - 1,
            language: 'en', // TODO: Detect language
            confidence: 1.0
          },
          source
        };

        chunks.push(chunk);
        chunkIndex++;

        // Start new chunk with overlap
        const overlapWords = currentChunk.split(/\s+/).slice(-Math.ceil(overlap / 6));
        currentChunk = overlapWords.join(' ') + '. ' + sentence;
        charStart = charStart + currentChunk.length - overlap;
      } else {
        currentChunk = newChunk;
      }
    }

    // Add final chunk
    if (currentChunk.trim()) {
      const chunk: DocumentChunk = {
        id: `${source.id}_chunk_${chunkIndex}`,
        content: currentChunk.trim(),
        metadata: {
          chunkIndex,
          totalChunks: chunks.length + 1,
          charStart,
          charEnd: charStart + currentChunk.length,
          wordCount: currentChunk.split(/\s+/).length,
          sentenceCount: currentChunk.split(/[.!?]+/).length - 1,
          language: 'en',
          confidence: 1.0
        },
        source
      };

      chunks.push(chunk);
    }

    // Update total chunks count
    chunks.forEach(chunk => {
      chunk.metadata.totalChunks = chunks.length;
    });

    return chunks;
  }

  private filterChunks(chunks: DocumentChunk[]): DocumentChunk[] {
    return chunks.filter(chunk => {
      // Check minimum length
      if (chunk.content.length < this.config.minChunkLength) {
        return false;
      }

      // Filter empty chunks
      if (this.config.filterEmptyChunks && !chunk.content.trim()) {
        return false;
      }

      // Apply include patterns
      if (this.config.includePatterns.length > 0) {
        const matchesInclude = this.config.includePatterns.some(pattern =>
          new RegExp(pattern, 'i').test(chunk.content)
        );
        if (!matchesInclude) return false;
      }

      // Apply exclude patterns
      if (this.config.excludePatterns.length > 0) {
        const matchesExclude = this.config.excludePatterns.some(pattern =>
          new RegExp(pattern, 'i').test(chunk.content)
        );
        if (matchesExclude) return false;
      }

      return true;
    });
  }

  private async extractDocumentMetadata(source: DocumentSource, content: string): Promise<Record<string, any>> {
    const metadata: Record<string, any> = {
      title: source.location.split('/').pop() || 'Untitled',
      wordCount: content.split(/\s+/).length,
      sentenceCount: content.split(/[.!?]+/).length,
      characterCount: content.length,
      language: 'en', // TODO: Detect language
      createdAt: source.lastModified?.toISOString(),
      checksum: source.checksum
    };

    // Extract additional metadata based on source type
    if (source.type === 'file') {
      const filePath = source.location;
      const stat = fs.statSync(filePath);

      metadata.fileSize = stat.size;
      metadata.fileType = path.extname(filePath);
      metadata.lastModified = stat.mtime.toISOString();
      metadata.createdAt = stat.birthtime.toISOString();
    }

    return metadata;
  }

  // File content extraction methods
  private extractHTMLContent(filePath: string): string {
    const content = fs.readFileSync(filePath, 'utf-8');
    // Remove HTML tags but preserve text content
    return content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private extractPDFContent(filePath: string): string {
    // TODO: Implement PDF parsing using pdf-parse
    return `PDF content from ${filePath} - PDF parsing not implemented`;
  }

  private extractDocxContent(filePath: string): string {
    // TODO: Implement DOCX parsing using mammoth
    return `DOCX content from ${filePath} - DOCX parsing not implemented`;
  }

  private extractDocContent(filePath: string): string {
    // TODO: Implement DOC parsing
    return `DOC content from ${filePath} - DOC parsing not implemented`;
  }

  private extractRTFContent(filePath: string): string {
    // TODO: Implement RTF parsing
    return `RTF content from ${filePath} - RTF parsing not implemented`;
  }

  private getFileTypeFromSource(source: DocumentSource): string {
    if (source.type === 'file') {
      return path.extname(source.location).toLowerCase();
    }
    return source.type;
  }
}

export default EnhancedDocumentLoader;
