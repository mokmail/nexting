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

export interface DocumentStats {
  totalDocuments: number;
  indexedDocuments: number;
  embeddedDocuments: number;
  totalEmbeddings: number;
  totalSize: number;
  averageFileSize: number;
  fileTypes: { [key: string]: number };
}

export class DocumentService {
  private baseUrl: string;

  constructor(baseUrl: string = '/api') {
    this.baseUrl = baseUrl;
  }

  /**
   * Get all documents
   */
  async getAllDocuments(): Promise<DocumentMetadata[]> {
    const response = await fetch(`${this.baseUrl}/documents`);
    if (!response.ok) {
      throw new Error(`Failed to fetch documents: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Get document by ID
   */
  async getDocumentById(id: string): Promise<DocumentMetadata | null> {
    const response = await fetch(`${this.baseUrl}/documents/${id}`);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch document: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Search documents
   */
  async searchDocuments(query: string, useEmbeddings: boolean = true): Promise<SearchResult[]> {
    const params = new URLSearchParams({
      q: query,
      embeddings: useEmbeddings.toString()
    });
    
    const response = await fetch(`${this.baseUrl}/documents/search?${params}`);
    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Get file reference for document
   */
  async getFileReference(documentId: string): Promise<{ filePath: string; fileName: string; exists: boolean } | null> {
    const response = await fetch(`${this.baseUrl}/documents/${documentId}/reference`);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Failed to get file reference: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Index documents from directory
   */
  async indexDocuments(directory: string): Promise<IndexResult[]> {
    const response = await fetch(`${this.baseUrl}/documents/index`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ directory }),
    });
    
    if (!response.ok) {
      throw new Error(`Indexing failed: ${response.statusText}`);
    }
    
    const result = await response.json();
    return result.results;
  }

  /**
   * Create embeddings for documents
   */
  async embedDocuments(directory: string): Promise<IndexResult[]> {
    const response = await fetch(`${this.baseUrl}/documents/embed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ directory }),
    });
    
    if (!response.ok) {
      throw new Error(`Embedding failed: ${response.statusText}`);
    }
    
    const result = await response.json();
    return result.results;
  }

  /**
   * Get system statistics
   */
  async getStatistics(): Promise<DocumentStats> {
    const response = await fetch(`${this.baseUrl}/documents/stats`);
    if (!response.ok) {
      throw new Error(`Failed to get statistics: ${response.statusText}`);
    }
    return response.json();
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Format date for display
   */
  formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
  }

  /**
   * Get file icon based on MIME type
   */
  getFileIcon(mimeType: string): string {
    const iconMap: { [key: string]: string } = {
      'application/pdf': '📄',
      'application/msword': '📝',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '📝',
      'text/plain': '📄',
      'text/markdown': '📄',
      'text/html': '🌐',
      'application/json': '📊',
      'text/csv': '📊',
      'application/rtf': '📄',
    };
    
    return iconMap[mimeType] || '📄';
  }

  /**
   * Get file type color based on MIME type
   */
  getFileTypeColor(mimeType: string): string {
    const colorMap: { [key: string]: string } = {
      'application/pdf': 'bg-red-100 text-red-700',
      'application/msword': 'bg-blue-100 text-blue-700',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'bg-blue-100 text-blue-700',
      'text/plain': 'bg-green-100 text-green-700',
      'text/markdown': 'bg-purple-100 text-purple-700',
      'text/html': 'bg-orange-100 text-orange-700',
      'application/json': 'bg-yellow-100 text-yellow-700',
      'text/csv': 'bg-indigo-100 text-indigo-700',
      'application/rtf': 'bg-gray-100 text-gray-700',
    };
    
    return colorMap[mimeType] || 'bg-gray-100 text-gray-700';
  }
}

// Singleton instance
export const documentService = new DocumentService();
