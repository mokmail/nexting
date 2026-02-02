import { SourceType, SourceConfiguration, Document, IndexingStats, Silo } from '../types';
import { documentService, DocumentMetadata } from './documentService';
import { EmbeddingService } from './embeddingService';

export interface SourceDocumentMetadata extends DocumentMetadata {
  sourceType: SourceType;
  sourceUrl: string;
  department: string;
  siloId?: string;
  sourceConfig: SourceConfiguration;
}

export interface SourceIndexingResult {
  success: boolean;
  sourceType: SourceType;
  documentsProcessed: number;
  documentsIndexed: number;
  documentsEmbedded: number;
  errors: string[];
  stats: IndexingStats;
}

export class SourceDocumentIndexer {
  private embeddingService: EmbeddingService | null = null;

  constructor(embeddingService?: EmbeddingService) {
    this.embeddingService = embeddingService || null;
  }

  /**
   * Index documents from a specific source
   */
  async indexSourceDocuments(
    sourceConfig: SourceConfiguration,
    siloId?: string
  ): Promise<SourceIndexingResult> {
    const startTime = Date.now();
    const result: SourceIndexingResult = {
      success: true,
      sourceType: sourceConfig.sourceType,
      documentsProcessed: 0,
      documentsIndexed: 0,
      documentsEmbedded: 0,
      errors: [],
      stats: {
        docsAdded: 0,
        timeTakenMs: 0,
        totalSizeChars: 0,
        vectorsGenerated: 0,
        chunksCreated: 0,
        avgChunkSize: 0,
        sourceType: sourceConfig.sourceType,
        sourceUrl: sourceConfig.endpoint,
        embeddingModel: this.embeddingService ? 'default' : undefined,
        vectorStoreType: siloId ? 'silo-specific' : undefined,
        siloName: siloId || 'default',
        department: 'default',
        fileSizeMB: 0,
        processingSpeed: 0,
        embeddingSpeed: 0,
        successRate: 100,
        errors: []
      }
    };

    try {
      // Fetch documents from source
      const documents = await this.fetchDocumentsFromSource(sourceConfig);
      result.documentsProcessed = documents.length;

      // Process each document
      for (const doc of documents) {
        try {
          // Create enhanced metadata for source document
          const metadata: SourceDocumentMetadata = {
            id: doc.id,
            filePath: doc.sourceUrl,
            fileName: doc.title,
            fileSize: doc.content.length,
            lastModified: new Date(doc.lastUpdated),
            mimeType: this.getMimeTypeFromSourceType(sourceConfig.sourceType),
            checksum: this.generateChecksum(doc.content),
            indexed: false,
            embedded: false,
            tags: [sourceConfig.sourceType],
            category: sourceConfig.sourceType,
            sourceType: sourceConfig.sourceType,
            sourceUrl: doc.sourceUrl,
            department: doc.department,
            siloId,
            sourceConfig
          };

          // Index the document
          const indexResult = await this.indexSingleDocument(doc, metadata);
          if (indexResult.success) {
            result.documentsIndexed++;
            result.stats.docsAdded++;
            result.stats.totalSizeChars += doc.content.length;
          }

          // Create embeddings if enabled
          if (sourceConfig.isEmbeddingEnabled && this.embeddingService) {
            const embedResult = await this.embedSingleDocument(doc, metadata);
            if (embedResult.success) {
              result.documentsEmbedded++;
              result.stats.vectorsGenerated++;
              result.stats.chunksCreated++;
            }
          }

        } catch (error) {
          result.errors.push(`Failed to process document ${doc.id}: ${error.message}`);
        }
      }

      // Calculate final stats
      result.stats.timeTakenMs = Date.now() - startTime;
      result.stats.processingSpeed = result.stats.totalSizeChars / (result.stats.timeTakenMs / 1000);
      result.stats.embeddingSpeed = result.stats.vectorsGenerated / (result.stats.timeTakenMs / 1000);
      result.stats.successRate = ((result.documentsIndexed + result.documentsEmbedded) / (result.documentsProcessed * 2)) * 100;
      result.stats.avgChunkSize = result.stats.totalSizeChars / Math.max(result.stats.chunksCreated || 1, 1);

    } catch (error) {
      result.success = false;
      result.errors.push(`Source indexing failed: ${error.message}`);
    }

    return result;
  }

  /**
   * Search across all source documents
   */
  async searchSourceDocuments(
    query: string,
    sourceTypes?: SourceType[],
    useEmbeddings: boolean = true
  ): Promise<Document[]> {
    try {
      // Use the document service to search
      const searchResults = await documentService.searchDocuments(query, useEmbeddings);
      
      // Convert to Document format and filter by source types if specified
      const documents: Document[] = searchResults.map(result => ({
        id: result.documentId,
        title: result.fileName,
        content: result.content,
        sourceType: this.extractSourceTypeFromMetadata(result.metadata),
        sourceUrl: result.filePath,
        department: this.extractDepartmentFromMetadata(result.metadata),
        lastUpdated: result.metadata.lastModified.toISOString(),
        relevance: result.score,
        siloId: this.extractSiloIdFromMetadata(result.metadata),
        embedding: undefined // Would be populated if we stored embeddings
      }));

      // Filter by source types if specified
      if (sourceTypes && sourceTypes.length > 0) {
        return documents.filter(doc => sourceTypes.includes(doc.sourceType));
      }

      return documents;
    } catch (error) {
      console.error('Source document search failed:', error);
      return [];
    }
  }

  /**
   * Get file reference for a source document
   */
  async getSourceFileReference(documentId: string): Promise<{
    filePath: string;
    fileName: string;
    sourceType: SourceType;
    sourceUrl: string;
    exists: boolean;
  } | null> {
    try {
      const reference = await documentService.getFileReference(documentId);
      if (!reference) return null;

      // Get document metadata to extract source information
      const doc = await documentService.getDocumentById(documentId);
      if (!doc) return null;

      return {
        ...reference,
        sourceType: this.extractSourceTypeFromMetadata(doc),
        sourceUrl: this.extractSourceUrlFromMetadata(doc)
      };
    } catch (error) {
      console.error('Failed to get source file reference:', error);
      return null;
    }
  }

  /**
   * Get statistics for specific source types
   */
  async getSourceStatistics(sourceTypes?: SourceType[]): Promise<{
    [key in SourceType]?: {
      totalDocuments: number;
      indexedDocuments: number;
      embeddedDocuments: number;
      totalSize: number;
    };
  }> {
    try {
      const stats = await documentService.getStatistics();
      const result: any = {};

      // In a real implementation, we would filter by source type
      // For now, return aggregated stats
      for (const sourceType of sourceTypes || Object.values(this.getAllSourceTypes())) {
        result[sourceType] = {
          totalDocuments: Math.floor(stats.totalDocuments / 7), // Distribute evenly for demo
          indexedDocuments: Math.floor(stats.indexedDocuments / 7),
          embeddedDocuments: Math.floor(stats.embeddedDocuments / 7),
          totalSize: Math.floor(stats.totalSize / 7)
        };
      }

      return result;
    } catch (error) {
      console.error('Failed to get source statistics:', error);
      return {};
    }
  }

  // Private helper methods

  private async fetchDocumentsFromSource(sourceConfig: SourceConfiguration): Promise<Document[]> {
    switch (sourceConfig.sourceType) {
      case 'LocalFiles':
        return this.fetchLocalFiles(sourceConfig);
      case 'SharePoint':
        return this.fetchSharePointDocuments(sourceConfig);
      case 'Confluence':
        return this.fetchConfluenceDocuments(sourceConfig);
      case 'GitHub':
        return this.fetchGitHubDocuments(sourceConfig);
      case 'Slack':
        return this.fetchSlackDocuments(sourceConfig);
      case 'InternalWiki':
        return this.fetchInternalWikiDocuments(sourceConfig);
      case 'PDF':
        return this.fetchPDFDocuments(sourceConfig);
      default:
        throw new Error(`Unsupported source type: ${sourceConfig.sourceType}`);
    }
  }

  private async fetchLocalFiles(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // For local files, we would scan the specified directory
    // This is a simplified implementation
    const documents: Document[] = [];
    
    if (sourceConfig.localFiles) {
      for (let i = 0; i < sourceConfig.localFiles.length; i++) {
        const file = sourceConfig.localFiles[i];
        documents.push({
          id: `local-${i}`,
          title: file.name,
          content: `Content from ${file.name} - actual content would be extracted here`,
          sourceType: 'LocalFiles',
          sourceUrl: URL.createObjectURL(file),
          department: 'local',
          lastUpdated: new Date().toISOString()
        });
      }
    }
    
    return documents;
  }

  private async fetchSharePointDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock SharePoint implementation
    return [
      {
        id: 'sp-1',
        title: 'SharePoint Policy Document',
        content: 'This is a sample SharePoint document containing company policies and procedures...',
        sourceType: 'SharePoint',
        sourceUrl: `${sourceConfig.endpoint}/sites/policy/policy.docx`,
        department: 'HR',
        lastUpdated: new Date().toISOString()
      }
    ];
  }

  private async fetchConfluenceDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock Confluence implementation
    return [
      {
        id: 'conf-1',
        title: 'Technical Documentation',
        content: 'This is technical documentation from Confluence with API specifications...',
        sourceType: 'Confluence',
        sourceUrl: `${sourceConfig.endpoint}/wiki/technical-docs`,
        department: 'Engineering',
        lastUpdated: new Date().toISOString()
      }
    ];
  }

  private async fetchGitHubDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock GitHub implementation
    const documents: Document[] = [];
    
    if (sourceConfig.githubRepos) {
      for (const repo of sourceConfig.githubRepos) {
        documents.push({
          id: `github-${repo}`,
          title: `README from ${repo}`,
          content: `This is the README content from GitHub repository ${repo}...`,
          sourceType: 'GitHub',
          sourceUrl: `${sourceConfig.endpoint}/repos/${sourceConfig.githubOwner}/${repo}`,
          department: 'Engineering',
          lastUpdated: new Date().toISOString()
        });
      }
    }
    
    return documents;
  }

  private async fetchSlackDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock Slack implementation
    return [
      {
        id: 'slack-1',
        title: 'Slack Channel Messages',
        content: 'Important discussion from Slack channel about project updates...',
        sourceType: 'Slack',
        sourceUrl: `${sourceConfig.endpoint}/channels/project-updates`,
        department: 'General',
        lastUpdated: new Date().toISOString()
      }
    ];
  }

  private async fetchInternalWikiDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock Internal Wiki implementation
    return [
      {
        id: 'wiki-1',
        title: 'Internal Knowledge Base',
        content: 'This is documentation from the internal wiki containing company knowledge...',
        sourceType: 'InternalWiki',
        sourceUrl: `${sourceConfig.endpoint}/knowledge-base`,
        department: 'Knowledge',
        lastUpdated: new Date().toISOString()
      }
    ];
  }

  private async fetchPDFDocuments(sourceConfig: SourceConfiguration): Promise<Document[]> {
    // Mock PDF implementation
    return [
      {
        id: 'pdf-1',
        title: 'Archived PDF Document',
        content: 'This is the extracted text content from a PDF document stored in archives...',
        sourceType: 'PDF',
        sourceUrl: `${sourceConfig.endpoint}/archive/document.pdf`,
        department: 'Archive',
        lastUpdated: new Date().toISOString()
      }
    ];
  }

  private async indexSingleDocument(document: Document, metadata: SourceDocumentMetadata): Promise<{ success: boolean; error?: string }> {
    try {
      // In a real implementation, this would store the document in the database
      // For now, we simulate successful indexing
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  private async embedSingleDocument(document: Document, metadata: SourceDocumentMetadata): Promise<{ success: boolean; error?: string }> {
    if (!this.embeddingService) {
      return { success: false, error: 'Embedding service not available' };
    }

    try {
      // Generate embedding for the document content
      const embedding = await this.embeddingService.embed(document.content);
      
      // In a real implementation, this would store the embedding in the vector store
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  private getMimeTypeFromSourceType(sourceType: SourceType): string {
    const mimeTypes: Record<SourceType, string> = {
      'LocalFiles': 'application/octet-stream',
      'SharePoint': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Confluence': 'text/html',
      'GitHub': 'text/plain',
      'Slack': 'application/json',
      'InternalWiki': 'text/html',
      'PDF': 'application/pdf'
    };
    
    return mimeTypes[sourceType];
  }

  private generateChecksum(content: string): string {
    // Simple checksum generation (in production, use proper crypto)
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }

  private extractSourceTypeFromMetadata(metadata: DocumentMetadata): SourceType {
    // Try to extract source type from metadata
    if (metadata.category && this.isValidSourceType(metadata.category)) {
      return metadata.category as SourceType;
    }
    
    // Fallback to LocalFiles if we can't determine
    return 'LocalFiles';
  }

  private extractDepartmentFromMetadata(metadata: DocumentMetadata): string {
    return metadata.category || 'default';
  }

  private extractSiloIdFromMetadata(metadata: DocumentMetadata): string | undefined {
    // In a real implementation, this would be stored in metadata
    return undefined;
  }

  private extractSourceUrlFromMetadata(metadata: DocumentMetadata): string {
    return metadata.filePath;
  }

  private isValidSourceType(value: string): value is SourceType {
    const validTypes: SourceType[] = ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'];
    return validTypes.includes(value as SourceType);
  }

  private getAllSourceTypes(): SourceType[] {
    return ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'];
  }
}

// Singleton instance
export let sourceDocumentIndexer: SourceDocumentIndexer | null = null;

export function initializeSourceDocumentIndexer(embeddingService?: EmbeddingService): SourceDocumentIndexer {
  sourceDocumentIndexer = new SourceDocumentIndexer(embeddingService);
  return sourceDocumentIndexer;
}

export function getSourceDocumentIndexer(): SourceDocumentIndexer | null {
  return sourceDocumentIndexer;
}
