import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';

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
  startPosition: number;
  endPosition: number;
  wordCount: number;
  lineCount: number;
  language?: string;
  encoding?: string;
  extractedAt: Date;
}

export interface LoadResult {
  success: boolean;
  documentId: string;
  chunks: DocumentChunk[];
  metadata: Record<string, any>;
  errors: string[];
  processingTime: number;
}

export class DocumentLoader {
  private config: DocumentLoaderConfig;
  private processors: Map<string, DocumentProcessor>;

  constructor(config: Partial<DocumentLoaderConfig> = {}) {
    this.config = {
      maxFileSize: 50 * 1024 * 1024, // 50MB
      supportedExtensions: ['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf', '.xml', '.yaml', '.yml'],
      chunkSize: 1000,
      chunkOverlap: 200,
      extractMetadata: true,
      extractTables: true,
      extractImages: false,
      extractLinks: true,
      enableParallelProcessing: true,
      maxConcurrency: 5,
      timeoutMs: 30000,
      excludePatterns: ['*.tmp', '*.log', '*.cache', 'node_modules/*', '.git/*'],
      includePatterns: [],
      minChunkLength: 50,
      normalizeText: true,
      removeWhitespace: true,
      filterEmptyChunks: true,
      ...config
    };

    this.processors = new Map();
    this.initializeProcessors();
  }

  /**
   * Load document from various sources
   */
  async loadDocument(source: DocumentSource): Promise<LoadResult> {
    const startTime = Date.now();
    const result: LoadResult = {
      success: false,
      documentId: source.id,
      chunks: [],
      metadata: {},
      errors: [],
      processingTime: 0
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

    } catch (error) {
      result.errors.push(`Document loading failed: ${error.message}`);
    } finally {
      result.processingTime = Date.now() - startTime;
    }

    return result;
  }

  /**
   * Load multiple documents in parallel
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
   * Update configuration
   */
  updateConfig(newConfig: Partial<DocumentLoaderConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Get current configuration
   */
  getConfig(): DocumentLoaderConfig {
    return { ...this.config };
  }

  /**
   * Add custom processor
   */
  addProcessor(type: string, processor: DocumentProcessor): void {
    this.processors.set(type, processor);
  }

  /**
   * Get supported file extensions
   */
  getSupportedExtensions(): string[] {
    return [...this.config.supportedExtensions];
  }

  // Private methods

  private initializeProcessors(): void {
    this.processors.set('file', new FileProcessor());
    this.processors.set('url', new URLProcessor());
    this.processors.set('api', new APIProcessor());
    this.processors.set('database', new DatabaseProcessor());
  }

  private validateSource(source: DocumentSource): string | null {
    if (!source.id || !source.type || !source.location) {
      return 'Source must have id, type, and location';
    }

    if (source.type === 'file') {
      const ext = path.extname(source.location).toLowerCase();
      if (!this.config.supportedExtensions.includes(ext)) {
        return `Unsupported file extension: ${ext}`;
      }

      if (!fs.existsSync(source.location)) {
        return `File does not exist: ${source.location}`;
      }

      const stats = fs.statSync(source.location);
      if (stats.size > this.config.maxFileSize) {
        return `File too large: ${stats.size} bytes (max: ${this.config.maxFileSize})`;
      }
    }

    return null;
  }

  private getProcessor(type: string): DocumentProcessor | null {
    return this.processors.get(type) || null;
  }

  private processContent(content: string): string {
    let processed = content;

    if (this.config.normalizeText) {
      processed = this.normalizeText(processed);
    }

    if (this.config.removeWhitespace) {
      processed = this.removeExcessWhitespace(processed);
    }

    return processed;
  }

  private normalizeText(text: string): string {
    return text
      .replace(/\r\n/g, '\n')           // Normalize line endings
      .replace(/\t/g, ' ')            // Tabs to spaces
      .replace(/\s+/g, ' ')           // Multiple spaces to single
      .trim();
  }

  private removeExcessWhitespace(text: string): string {
    return text
      .split('\n')
      .filter(line => line.trim().length > 0)
      .join('\n');
  }

  private createChunks(content: string, source: DocumentSource): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    const contentLength = content.length;
    
    if (contentLength === 0) {
      return chunks;
    }

    let currentPosition = 0;
    let chunkIndex = 0;

    while (currentPosition < contentLength) {
      const endPosition = Math.min(
        currentPosition + this.config.chunkSize,
        contentLength
      );

      let chunkContent = content.substring(currentPosition, endPosition);
      
      // Try to break at word boundaries
      if (endPosition < contentLength) {
        const lastSpaceIndex = chunkContent.lastIndexOf(' ');
        if (lastSpaceIndex > this.config.minChunkLength) {
          chunkContent = chunkContent.substring(0, lastSpaceIndex);
        }
      }

      // Add overlap if not the last chunk
      if (currentPosition > 0 && this.config.chunkOverlap > 0) {
        const overlapStart = Math.max(0, currentPosition - this.config.chunkOverlap);
        const overlapContent = content.substring(overlapStart, currentPosition);
        chunkContent = overlapContent + chunkContent;
      }

      const chunk: DocumentChunk = {
        id: `${source.id}-chunk-${chunkIndex}`,
        content: chunkContent,
        metadata: {
          chunkIndex,
          totalChunks: Math.ceil(contentLength / this.config.chunkSize),
          startPosition: currentPosition,
          endPosition: currentPosition + chunkContent.length,
          wordCount: chunkContent.split(/\s+/).length,
          lineCount: chunkContent.split('\n').length,
          extractedAt: new Date()
        },
        source
      };

      chunks.push(chunk);
      currentPosition += chunkContent.length - (currentPosition > 0 ? this.config.chunkOverlap : 0);
      chunkIndex++;
    }

    return chunks;
  }

  private filterChunks(chunks: DocumentChunk[]): DocumentChunk[] {
    if (!this.config.filterEmptyChunks) {
      return chunks;
    }

    return chunks.filter(chunk => 
      chunk.content.trim().length >= this.config.minChunkLength
    );
  }

  private async extractDocumentMetadata(source: DocumentSource, content: string): Promise<Record<string, any>> {
    const metadata: Record<string, any> = {
      ...source.metadata,
      sourceType: source.type,
      sourceLocation: source.location,
      contentLength: content.length,
      wordCount: content.split(/\s+/).length,
      lineCount: content.split('\n').length,
      extractedAt: new Date().toISOString()
    };

    // Add file-specific metadata
    if (source.type === 'file') {
      const stats = fs.statSync(source.location);
      metadata.fileSize = stats.size;
      metadata.fileName = path.basename(source.location);
      metadata.fileExtension = path.extname(source.location);
      metadata.lastModified = stats.mtime.toISOString();
      metadata.checksum = this.calculateChecksum(content);
    }

    // Extract additional metadata
    if (this.config.extractTables) {
      metadata.tableCount = this.extractTableCount(content);
    }

    if (this.config.extractLinks) {
      metadata.linkCount = this.extractLinkCount(content);
    }

    return metadata;
  }

  private calculateChecksum(content: string): string {
    return createHash('sha256').update(content).digest('hex');
  }

  private extractTableCount(content: string): number {
    const tablePatterns = [
      /\|.*\|/g,                    // Markdown tables
      /<table[^>]*>/gi,             // HTML tables
      /^\s*\|.*\|/gm                 // Pipe tables
    ];
    
    let count = 0;
    for (const pattern of tablePatterns) {
      const matches = content.match(pattern);
      if (matches) {
        count += matches.length;
      }
    }
    
    return count;
  }

  private extractLinkCount(content: string): number {
    const linkPatterns = [
      /https?:\/\/[^\s]+/g,          // URLs
      /\[([^\]]+)\]\(([^)]+)\)/g,    // Markdown links
      /<a[^>]+href="[^"]*"[^>]*>/gi  // HTML links
    ];
    
    let count = 0;
    for (const pattern of linkPatterns) {
      const matches = content.match(pattern);
      if (matches) {
        count += matches.length;
      }
    }
    
    return count;
  }

  private async loadDocumentsSequential(sources: DocumentSource[]): Promise<LoadResult[]> {
    const results: LoadResult[] = [];
    
    for (const source of sources) {
      const result = await this.loadDocument(source);
      results.push(result);
    }
    
    return results;
  }
}

// Abstract processor interface
export interface DocumentProcessor {
  extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null>;
}

// File processor implementation
export class FileProcessor implements DocumentProcessor {
  async extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null> {
    try {
      const ext = path.extname(source.location).toLowerCase();
      
      switch (ext) {
        case '.txt':
        case '.md':
        case '.csv':
        case '.json':
        case '.xml':
        case '.yaml':
        case '.yml':
          return fs.readFileSync(source.location, 'utf-8');
        
        case '.html':
        case '.htm':
          return this.extractHTMLContent(source.location);
        
        case '.pdf':
          return await this.extractPDFContent(source.location);
        
        case '.docx':
          return await this.extractDocxContent(source.location);
        
        case '.doc':
          return await this.extractDocContent(source.location);
        
        case '.rtf':
          return await this.extractRTFContent(source.location);
        
        default:
          throw new Error(`Unsupported file type: ${ext}`);
      }
    } catch (error) {
      console.error(`Failed to extract content from ${source.location}:`, error);
      return null;
    }
  }

  private extractHTMLContent(filePath: string): string {
    const content = fs.readFileSync(filePath, 'utf-8');
    // Remove HTML tags but preserve text content
    return content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private async extractPDFContent(filePath: string): Promise<string> {
    // In a real implementation, use pdf-parse or similar
    return `PDF content from ${filePath} - PDF parsing not implemented`;
  }

  private async extractDocxContent(filePath: string): Promise<string> {
    // In a real implementation, use mammoth.js or similar
    return `DOCX content from ${filePath} - DOCX parsing not implemented`;
  }

  private async extractDocContent(filePath: string): Promise<string> {
    // In a real implementation, use antiword or similar
    return `DOC content from ${filePath} - DOC parsing not implemented`;
  }

  private async extractRTFContent(filePath: string): Promise<string> {
    // In a real implementation, use rtf-parser or similar
    return `RTF content from ${filePath} - RTF parsing not implemented`;
  }
}

// URL processor implementation
export class URLProcessor implements DocumentProcessor {
  async extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null> {
    try {
      const response = await fetch(source.location, {
        method: 'GET',
        headers: {
          'User-Agent': 'DocumentLoader/1.0'
        },
        signal: AbortSignal.timeout(config.timeoutMs)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type') || '';
      
      if (contentType.includes('application/json')) {
        const data = await response.json();
        return JSON.stringify(data, null, 2);
      } else if (contentType.includes('text/')) {
        return await response.text();
      } else {
        throw new Error(`Unsupported content type: ${contentType}`);
      }
    } catch (error) {
      console.error(`Failed to extract content from URL ${source.location}:`, error);
      return null;
    }
  }
}

// API processor implementation
export class APIProcessor implements DocumentProcessor {
  async extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      // Add auth token if provided
      if (source.metadata.authToken) {
        headers['Authorization'] = `Bearer ${source.metadata.authToken}`;
      }

      const response = await fetch(source.location, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(config.timeoutMs)
      });

      if (!response.ok) {
        throw new Error(`API Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return JSON.stringify(data, null, 2);
    } catch (error) {
      console.error(`Failed to extract content from API ${source.location}:`, error);
      return null;
    }
  }
}

// Database processor implementation
export class DatabaseProcessor implements DocumentProcessor {
  async extractContent(source: DocumentSource, config: DocumentLoaderConfig): Promise<string | null> {
    try {
      // In a real implementation, connect to database and extract content
      // This is a placeholder implementation
      return `Database content from ${source.location} - Database connection not implemented`;
    } catch (error) {
      console.error(`Failed to extract content from database ${source.location}:`, error);
      return null;
    }
  }
}
