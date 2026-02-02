import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';

export interface DocumentMetadata {
  id: string;
  filePath: string;
  fileName: string;
  fileSize: number;
  lastModified: Date;
  mimeType: string;
  checksum: string;
  indexed: boolean;
  embedded: boolean;
  embeddingId?: string;
  indexId?: string;
  tags: string[];
  category: string;
}

export interface IndexResult {
  success: boolean;
  documentId: string;
  operation: 'indexed' | 'embedded' | 'updated' | 'skipped';
  message?: string;
}

export interface SearchResult {
  documentId: string;
  fileName: string;
  filePath: string;
  content: string;
  score: number;
  metadata: DocumentMetadata;
  snippet?: string;
}

export class DocumentIndexer {
  private supportedExtensions = ['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf'];
  private maxFileSize = 50 * 1024 * 1024; // 50MB limit

  constructor(
    private dbPath: string = './data/documents.db',
    private embeddingService: any = null
  ) {}

  /**
   * Scan directory for documents
   */
  async scanDirectory(directoryPath: string, recursive: boolean = true): Promise<string[]> {
    const files: string[] = [];
    
    const scan = (dir: string) => {
      const items = fs.readdirSync(dir);
      
      for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory() && recursive) {
          scan(fullPath);
        } else if (stat.isFile()) {
          const ext = path.extname(item).toLowerCase();
          if (this.supportedExtensions.includes(ext)) {
            files.push(fullPath);
          }
        }
      }
    };
    
    scan(directoryPath);
    return files;
  }

  /**
   * Extract metadata from file
   */
  async extractMetadata(filePath: string): Promise<DocumentMetadata> {
    const stat = fs.statSync(filePath);
    const fileName = path.basename(filePath);
    const fileBuffer = fs.readFileSync(filePath);
    const checksum = createHash('sha256').update(fileBuffer).digest('hex');
    const mimeType = this.getMimeType(filePath);
    
    return {
      id: createHash('md5').update(filePath).digest('hex'),
      filePath,
      fileName,
      fileSize: stat.size,
      lastModified: stat.mtime,
      mimeType,
      checksum,
      indexed: false,
      embedded: false,
      tags: [],
      category: this.getCategoryFromPath(filePath)
    };
  }

  /**
   * Read document content
   */
  async readDocument(filePath: string): Promise<{ content: string; metadata: DocumentMetadata }> {
    const metadata = await this.extractMetadata(filePath);
    let content = '';

    try {
      const ext = path.extname(filePath).toLowerCase();
      
      switch (ext) {
        case '.txt':
        case '.md':
        case '.csv':
        case '.json':
        case '.html':
        case '.htm':
        case '.rtf':
          content = fs.readFileSync(filePath, 'utf-8');
          break;
        
        case '.pdf':
          content = await this.readPDF(filePath);
          break;
        
        case '.docx':
          content = await this.readDocx(filePath);
          break;
        
        case '.doc':
          content = await this.readDoc(filePath);
          break;
        
        default:
          throw new Error(`Unsupported file type: ${ext}`);
      }
    } catch (error) {
      throw new Error(`Failed to read document ${filePath}: ${error.message}`);
    }

    return { content, metadata };
  }

  /**
   * Index document in local database
   */
  async indexDocument(filePath: string): Promise<IndexResult> {
    try {
      const { content, metadata } = await this.readDocument(filePath);
      
      // Check if already indexed
      const existing = await this.getDocumentById(metadata.id);
      if (existing && existing.checksum === metadata.checksum) {
        return {
          success: true,
          documentId: metadata.id,
          operation: 'skipped',
          message: 'Document already indexed with same content'
        };
      }

      // Store in database (simplified - in production would use proper DB)
      await this.storeInDatabase(metadata, content);
      
      return {
        success: true,
        documentId: metadata.id,
        operation: existing ? 'updated' : 'indexed',
        message: `Document ${existing ? 'updated' : 'indexed'} successfully`
      };
    } catch (error) {
      return {
        success: false,
        documentId: '',
        operation: 'indexed',
        message: `Indexing failed: ${error.message}`
      };
    }
  }

  /**
   * Embed document content
   */
  async embedDocument(filePath: string): Promise<IndexResult> {
    try {
      const { content, metadata } = await this.readDocument(filePath);
      
      if (!this.embeddingService) {
        throw new Error('Embedding service not configured');
      }

      // Split content into chunks for embedding
      const chunks = this.splitIntoChunks(content, 1000);
      const embeddings = [];
      
      for (const chunk of chunks) {
        const embedding = await this.embeddingService.embed(chunk);
        embeddings.push({
          text: chunk,
          embedding,
          metadata: {
            documentId: metadata.id,
            fileName: metadata.fileName,
            filePath: metadata.filePath,
            chunkIndex: embeddings.length
          }
        });
      }

      // Store embeddings
      await this.storeEmbeddings(metadata.id, embeddings);
      
      return {
        success: true,
        documentId: metadata.id,
        operation: 'embedded',
        message: `Document embedded successfully with ${embeddings.length} chunks`
      };
    } catch (error) {
      return {
        success: false,
        documentId: '',
        operation: 'embedded',
        message: `Embedding failed: ${error.message}`
      };
    }
  }

  /**
   * Search documents with references
   */
  async search(query: string, useEmbeddings: boolean = true): Promise<SearchResult[]> {
    const results: SearchResult[] = [];
    
    if (useEmbeddings && this.embeddingService) {
      // Semantic search using embeddings
      const queryEmbedding = await this.embeddingService.embed(query);
      const embeddingResults = await this.searchByEmbedding(queryEmbedding);
      
      for (const result of embeddingResults) {
        const metadata = await this.getDocumentById(result.metadata.documentId);
        if (metadata) {
          results.push({
            documentId: metadata.id,
            fileName: metadata.fileName,
            filePath: metadata.filePath,
            content: result.text,
            score: result.score,
            metadata,
            snippet: this.extractSnippet(result.text, query)
          });
        }
      }
    } else {
      // Text-based search
      const textResults = await this.searchByText(query);
      
      for (const result of textResults) {
        results.push({
          documentId: result.metadata.id,
          fileName: result.metadata.fileName,
          filePath: result.metadata.filePath,
          content: result.content,
          score: result.score,
          metadata: result.metadata,
          snippet: this.extractSnippet(result.content, query)
        });
      }
    }
    
    return results.sort((a, b) => b.score - a.score);
  }

  /**
   * Get file reference for document
   */
  async getFileReference(documentId: string): Promise<{ filePath: string; fileName: string; exists: boolean } | null> {
    const metadata = await this.getDocumentById(documentId);
    if (!metadata) return null;
    
    return {
      filePath: metadata.filePath,
      fileName: metadata.fileName,
      exists: fs.existsSync(metadata.filePath)
    };
  }

  // Private helper methods
  private getMimeType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes: { [key: string]: string } = {
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.pdf': 'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.doc': 'application/msword',
      '.html': 'text/html',
      '.htm': 'text/html',
      '.json': 'application/json',
      '.csv': 'text/csv',
      '.rtf': 'application/rtf'
    };
    
    return mimeTypes[ext] || 'application/octet-stream';
  }

  private getCategoryFromPath(filePath: string): string {
    const pathParts = path.dirname(filePath).split(path.sep);
    return pathParts[pathParts.length - 1] || 'general';
  }

  private splitIntoChunks(text: string, chunkSize: number): string[] {
    const chunks = [];
    const sentences = text.split(/[.!?]+/);
    let currentChunk = '';
    
    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > chunkSize && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += (currentChunk ? '. ' : '') + sentence;
      }
    }
    
    if (currentChunk) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  }

  private extractSnippet(content: string, query: string, maxLength: number = 200): string {
    const queryLower = query.toLowerCase();
    const contentLower = content.toLowerCase();
    const index = contentLower.indexOf(queryLower);
    
    if (index === -1) return content.substring(0, maxLength) + '...';
    
    const start = Math.max(0, index - 50);
    const end = Math.min(content.length, index + query.length + 150);
    
    let snippet = content.substring(start, end);
    if (start > 0) snippet = '...' + snippet;
    if (end < content.length) snippet = snippet + '...';
    
    return snippet;
  }

  // Placeholder methods for file type readers
  private async readPDF(filePath: string): Promise<string> {
    // In production, use pdf-parse or similar library
    return `PDF content from ${filePath} - PDF parsing not implemented in demo`;
  }

  private async readDocx(filePath: string): Promise<string> {
    // In production, use mammoth.js or similar
    return `DOCX content from ${filePath} - DOCX parsing not implemented in demo`;
  }

  private async readDoc(filePath: string): Promise<string> {
    // In production, use antiword or similar
    return `DOC content from ${filePath} - DOC parsing not implemented in demo`;
  }

  // Database operations (simplified - would use proper DB in production)
  private async storeInDatabase(metadata: DocumentMetadata, content: string): Promise<void> {
    const dbPath = path.join(this.dbPath, 'documents.json');
    const dir = path.dirname(dbPath);
    
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    let documents: any[] = [];
    if (fs.existsSync(dbPath)) {
      const data = fs.readFileSync(dbPath, 'utf-8');
      documents = JSON.parse(data);
    }
    
    const existingIndex = documents.findIndex(doc => doc.id === metadata.id);
    const documentData = {
      ...metadata,
      indexed: true,
      content,
      indexedAt: new Date().toISOString()
    };
    
    if (existingIndex >= 0) {
      documents[existingIndex] = documentData;
    } else {
      documents.push(documentData);
    }
    
    fs.writeFileSync(dbPath, JSON.stringify(documents, null, 2));
  }

  private async storeEmbeddings(documentId: string, embeddings: any[]): Promise<void> {
    const dbPath = path.join(this.dbPath, 'embeddings.json');
    const dir = path.dirname(dbPath);
    
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    let allEmbeddings: any[] = [];
    if (fs.existsSync(dbPath)) {
      const data = fs.readFileSync(dbPath, 'utf-8');
      allEmbeddings = JSON.parse(data);
    }
    
    // Remove existing embeddings for this document
    allEmbeddings = allEmbeddings.filter(emb => emb.documentId !== documentId);
    
    // Add new embeddings
    allEmbeddings.push(...embeddings.map(emb => ({
      ...emb,
      documentId,
      createdAt: new Date().toISOString()
    })));
    
    fs.writeFileSync(dbPath, JSON.stringify(allEmbeddings, null, 2));
  }

  private async getDocumentById(id: string): Promise<DocumentMetadata | null> {
    const dbPath = path.join(this.dbPath, 'documents.json');
    
    if (!fs.existsSync(dbPath)) return null;
    
    const data = fs.readFileSync(dbPath, 'utf-8');
    const documents = JSON.parse(data);
    
    const doc = documents.find((d: any) => d.id === id);
    return doc || null;
  }

  private async searchByText(query: string): Promise<any[]> {
    const dbPath = path.join(this.dbPath, 'documents.json');
    
    if (!fs.existsSync(dbPath)) return [];
    
    const data = fs.readFileSync(dbPath, 'utf-8');
    const documents = JSON.parse(data);
    
    const queryLower = query.toLowerCase();
    const results: any[] = [];
    
    for (const doc of documents) {
      if (doc.content) {
        const contentLower = doc.content.toLowerCase();
        const score = this.calculateTextScore(contentLower, queryLower);
        
        if (score > 0) {
          results.push({
            content: doc.content,
            metadata: doc,
            score
          });
        }
      }
    }
    
    return results;
  }

  private async searchByEmbedding(queryEmbedding: number[]): Promise<any[]> {
    const dbPath = path.join(this.dbPath, 'embeddings.json');
    
    if (!fs.existsSync(dbPath)) return [];
    
    const data = fs.readFileSync(dbPath, 'utf-8');
    const embeddings = JSON.parse(data);
    
    const results: any[] = [];
    
    for (const emb of embeddings) {
      if (emb.embedding) {
        const similarity = this.calculateCosineSimilarity(queryEmbedding, emb.embedding);
        
        if (similarity > 0.5) { // Threshold for similarity
          results.push({
            text: emb.text,
            metadata: emb.metadata,
            score: similarity
          });
        }
      }
    }
    
    return results;
  }

  private calculateTextScore(content: string, query: string): number {
    const queryWords = query.split(' ').filter(w => w.length > 2);
    let score = 0;
    
    for (const word of queryWords) {
      const occurrences = (content.match(new RegExp(word, 'g')) || []).length;
      score += occurrences * (word.length / query.length);
    }
    
    return Math.min(score, 1);
  }

  private calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    
    if (normA === 0 || normB === 0) return 0;
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
