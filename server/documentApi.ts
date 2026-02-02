import * as fs from 'fs';
import * as path from 'path';
import { DocumentIndexer } from '../services/documentIndexer';

export class DocumentApiServer {
  private indexer: DocumentIndexer;
  private dataPath: string;

  constructor(dataPath: string = './data/documents') {
    this.indexer = new DocumentIndexer(dataPath);
    this.dataPath = dataPath;
  }

  /**
   * Initialize API routes
   */
  initializeRoutes(app: any): void {
    // Get all documents
    app.get('/api/documents', async (req: any, res: any) => {
      try {
        const documents = await this.getAllDocuments();
        res.json(documents);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get document by ID
    app.get('/api/documents/:id', async (req: any, res: any) => {
      try {
        const document = await this.getDocumentById(req.params.id);
        if (!document) {
          return res.status(404).json({ error: 'Document not found' });
        }
        res.json(document);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Search documents
    app.get('/api/documents/search', async (req: any, res: any) => {
      try {
        const { q: query, embeddings = 'true' } = req.query;
        if (!query) {
          return res.status(400).json({ error: 'Query parameter is required' });
        }

        const results = await this.indexer.search(query, embeddings === 'true');
        res.json(results);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get file reference
    app.get('/api/documents/:id/reference', async (req: any, res: any) => {
      try {
        const reference = await this.indexer.getFileReference(req.params.id);
        if (!reference) {
          return res.status(404).json({ error: 'Document not found' });
        }
        res.json(reference);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Index documents
    app.post('/api/documents/index', async (req: any, res: any) => {
      try {
        const { directory } = req.body;
        if (!directory) {
          return res.status(400).json({ error: 'Directory parameter is required' });
        }

        const files = await this.indexer.scanDirectory(directory, true);
        const results = [];

        for (const file of files) {
          const result = await this.indexer.indexDocument(file);
          results.push(result);
        }

        res.json({ success: true, results });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Embed documents
    app.post('/api/documents/embed', async (req: any, res: any) => {
      try {
        const { directory } = req.body;
        if (!directory) {
          return res.status(400).json({ error: 'Directory parameter is required' });
        }

        const files = await this.indexer.scanDirectory(directory, true);
        const results = [];

        for (const file of files) {
          const result = await this.indexer.embedDocument(file);
          results.push(result);
        }

        res.json({ success: true, results });
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get statistics
    app.get('/api/documents/stats', async (req: any, res: any) => {
      try {
        const stats = await this.getStatistics();
        res.json(stats);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });
  }

  private async getAllDocuments(): Promise<any[]> {
    const dbPath = path.join(this.dataPath, 'documents.json');
    
    if (!fs.existsSync(dbPath)) {
      return [];
    }

    const data = fs.readFileSync(dbPath, 'utf-8');
    const documents = JSON.parse(data);
    
    // Remove content from list view for performance
    return documents.map((doc: any) => {
      const { content, ...docWithoutContent } = doc;
      return docWithoutContent;
    });
  }

  private async getDocumentById(id: string): Promise<any> {
    const dbPath = path.join(this.dataPath, 'documents.json');
    
    if (!fs.existsSync(dbPath)) {
      return null;
    }

    const data = fs.readFileSync(dbPath, 'utf-8');
    const documents = JSON.parse(data);
    
    return documents.find((doc: any) => doc.id === id) || null;
  }

  private async getStatistics(): Promise<any> {
    const dbPath = path.join(this.dataPath, 'documents.json');
    const embeddingsPath = path.join(this.dataPath, 'embeddings.json');
    
    let documents = [];
    let embeddings = [];

    if (fs.existsSync(dbPath)) {
      const data = fs.readFileSync(dbPath, 'utf-8');
      documents = JSON.parse(data);
    }

    if (fs.existsSync(embeddingsPath)) {
      const data = fs.readFileSync(embeddingsPath, 'utf-8');
      embeddings = JSON.parse(data);
    }

    const totalSize = documents.reduce((sum: number, doc: any) => sum + doc.fileSize, 0);
    const indexedCount = documents.filter((doc: any) => doc.indexed).length;
    const embeddedCount = documents.filter((doc: any) => doc.embedded).length;

    return {
      totalDocuments: documents.length,
      indexedDocuments: indexedCount,
      embeddedDocuments: embeddedCount,
      totalEmbeddings: embeddings.length,
      totalSize,
      averageFileSize: documents.length > 0 ? totalSize / documents.length : 0,
      fileTypes: this.getFileTypeStats(documents)
    };
  }

  private getFileTypeStats(documents: any[]): { [key: string]: number } {
    const types: { [key: string]: number } = {};
    
    for (const doc of documents) {
      const ext = doc.fileName.split('.').pop()?.toLowerCase() || 'unknown';
      types[ext] = (types[ext] || 0) + 1;
    }
    
    return types;
  }
}
