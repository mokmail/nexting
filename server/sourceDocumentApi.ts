import { SourceType, SourceConfiguration } from '../types';
import { sourceDocumentIndexer, SourceIndexingResult, initializeSourceDocumentIndexer } from '../services/sourceDocumentIndexer';
import { EmbeddingServiceFactory } from '../services/embeddingService';

export class SourceDocumentApiServer {
  private embeddingService: any;

  constructor(embeddingConfig?: any) {
    // Initialize embedding service if config provided
    if (embeddingConfig) {
      this.embeddingService = EmbeddingServiceFactory.create(
        embeddingConfig.type || 'local',
        embeddingConfig
      );
      initializeSourceDocumentIndexer(this.embeddingService);
    }
  }

  /**
   * Initialize API routes for source document management
   */
  initializeRoutes(app: any): void {
    // Index documents from a specific source
    app.post('/api/sources/:sourceType/index', async (req: any, res: any) => {
      try {
        const { sourceType } = req.params;
        const { config, siloId } = req.body;

        if (!this.isValidSourceType(sourceType)) {
          return res.status(400).json({ error: 'Invalid source type' });
        }

        if (!sourceDocumentIndexer) {
          return res.status(500).json({ error: 'Source document indexer not initialized' });
        }

        const sourceConfig: SourceConfiguration = {
          sourceType,
          endpoint: config.endpoint || '',
          authToken: config.authToken || '',
          syncFrequency: config.syncFrequency || 'manual',
          indexingDepth: config.indexingDepth || 1,
          isEmbeddingEnabled: config.isEmbeddingEnabled || false,
          ...config
        };

        const result = await sourceDocumentIndexer.indexSourceDocuments(sourceConfig, siloId);
        res.json(result);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Search across source documents
    app.get('/api/sources/search', async (req: any, res: any) => {
      try {
        const { q: query, sourceTypes, embeddings = 'true' } = req.query;
        
        if (!query) {
          return res.status(400).json({ error: 'Query parameter is required' });
        }

        if (!sourceDocumentIndexer) {
          return res.status(500).json({ error: 'Source document indexer not initialized' });
        }

        const sources = sourceTypes ? sourceTypes.split(',') : undefined;
        const results = await sourceDocumentIndexer.searchSourceDocuments(
          query as string,
          sources as SourceType[],
          embeddings === 'true'
        );

        res.json(results);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get file reference for source document
    app.get('/api/sources/:documentId/reference', async (req: any, res: any) => {
      try {
        const { documentId } = req.params;

        if (!sourceDocumentIndexer) {
          return res.status(500).json({ error: 'Source document indexer not initialized' });
        }

        const reference = await sourceDocumentIndexer.getSourceFileReference(documentId);
        if (!reference) {
          return res.status(404).json({ error: 'Document not found' });
        }

        res.json(reference);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get source statistics
    app.get('/api/sources/stats', async (req: any, res: any) => {
      try {
        const { sourceTypes } = req.query;

        if (!sourceDocumentIndexer) {
          return res.status(500).json({ error: 'Source document indexer not initialized' });
        }

        const sources = sourceTypes ? sourceTypes.split(',') : undefined;
        const stats = await sourceDocumentIndexer.getSourceStatistics(sources as SourceType[]);
        res.json(stats);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // Get supported source types
    app.get('/api/sources/types', (req: any, res: any) => {
      const sourceTypes = [
        {
          type: 'SharePoint',
          name: 'Microsoft SharePoint',
          description: 'SharePoint Online document libraries',
          supportsEmbedding: true,
          supportedFormats: ['docx', 'pdf', 'txt', 'html']
        },
        {
          type: 'Confluence',
          name: 'Atlassian Confluence',
          description: 'Confluence wiki pages and attachments',
          supportsEmbedding: true,
          supportedFormats: ['html', 'pdf', 'docx', 'txt']
        },
        {
          type: 'GitHub',
          name: 'GitHub Repositories',
          description: 'GitHub repository files and documentation',
          supportsEmbedding: true,
          supportedFormats: ['md', 'txt', 'json', 'yaml']
        },
        {
          type: 'Slack',
          name: 'Slack Workspace',
          description: 'Slack messages and files',
          supportsEmbedding: false,
          supportedFormats: ['txt', 'json']
        },
        {
          type: 'InternalWiki',
          name: 'Internal Wiki',
          description: 'Internal company wiki documentation',
          supportsEmbedding: true,
          supportedFormats: ['html', 'md', 'txt', 'pdf']
        },
        {
          type: 'PDF',
          name: 'PDF Archives',
          description: 'PDF document archives and libraries',
          supportsEmbedding: true,
          supportedFormats: ['pdf']
        },
        {
          type: 'LocalFiles',
          name: 'Local Files',
          description: 'Local file system documents',
          supportsEmbedding: true,
          supportedFormats: ['txt', 'md', 'pdf', 'docx', 'html', 'json', 'csv']
        }
      ];

      res.json(sourceTypes);
    });

    // Get default configurations for source types
    app.get('/api/sources/configs/:sourceType', (req: any, res: any) => {
      const { sourceType } = req.params;

      if (!this.isValidSourceType(sourceType)) {
        return res.status(400).json({ error: 'Invalid source type' });
      }

      const defaultConfigs: Record<string, any> = {
        SharePoint: {
          sourceType: 'SharePoint',
          endpoint: 'https://cio.sharepoint.com',
          authToken: '',
          syncFrequency: 'daily',
          indexingDepth: 3,
          isEmbeddingEnabled: true
        },
        Confluence: {
          sourceType: 'Confluence',
          endpoint: 'https://cio.atlassian.net/wiki',
          authToken: '',
          syncFrequency: 'hourly',
          indexingDepth: 5,
          isEmbeddingEnabled: true
        },
        GitHub: {
          sourceType: 'GitHub',
          endpoint: 'https://api.github.com',
          authToken: '',
          syncFrequency: 'manual',
          indexingDepth: 2,
          githubOwner: '',
          githubRepos: [],
          isEmbeddingEnabled: true
        },
        Slack: {
          sourceType: 'Slack',
          endpoint: 'https://slack.com/api',
          authToken: '',
          syncFrequency: 'hourly',
          indexingDepth: 1,
          isEmbeddingEnabled: false
        },
        InternalWiki: {
          sourceType: 'InternalWiki',
          endpoint: 'https://wiki.internal.cio',
          authToken: '',
          syncFrequency: 'daily',
          indexingDepth: 10,
          isEmbeddingEnabled: true
        },
        PDF: {
          sourceType: 'PDF',
          endpoint: 's3://cio-docs/archives',
          authToken: '',
          syncFrequency: 'weekly',
          indexingDepth: 1,
          isEmbeddingEnabled: true
        },
        LocalFiles: {
          sourceType: 'LocalFiles',
          endpoint: '',
          authToken: '',
          syncFrequency: 'manual',
          indexingDepth: 1,
          isEmbeddingEnabled: true
        }
      };

      const config = defaultConfigs[sourceType];
      if (!config) {
        return res.status(404).json({ error: 'Configuration not found for source type' });
      }

      res.json(config);
    });

    // Test connection to a source
    app.post('/api/sources/:sourceType/test', async (req: any, res: any) => {
      try {
        const { sourceType } = req.params;
        const { config } = req.body;

        if (!this.isValidSourceType(sourceType)) {
          return res.status(400).json({ error: 'Invalid source type' });
        }

        // Test connection based on source type
        const testResult = await this.testSourceConnection(sourceType as SourceType, config);
        res.json(testResult);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });
  }

  /**
   * Test connection to a specific source
   */
  private async testSourceConnection(sourceType: SourceType, config: any): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    try {
      switch (sourceType) {
        case 'SharePoint':
          return await this.testSharePointConnection(config);
        case 'Confluence':
          return await this.testConfluenceConnection(config);
        case 'GitHub':
          return await this.testGitHubConnection(config);
        case 'Slack':
          return await this.testSlackConnection(config);
        case 'InternalWiki':
          return await this.testInternalWikiConnection(config);
        case 'PDF':
          return await this.testPDFConnection(config);
        case 'LocalFiles':
          return await this.testLocalFilesConnection(config);
        default:
          return { success: false, message: 'Unsupported source type' };
      }
    } catch (error) {
      return { success: false, message: `Connection test failed: ${error.message}` };
    }
  }

  private async testSharePointConnection(config: any): Promise<any> {
    // Mock SharePoint connection test
    return {
      success: true,
      message: 'SharePoint connection successful',
      details: {
        siteUrl: config.endpoint,
        accessibleLibraries: ['Documents', 'Policies', 'Procedures']
      }
    };
  }

  private async testConfluenceConnection(config: any): Promise<any> {
    // Mock Confluence connection test
    return {
      success: true,
      message: 'Confluence connection successful',
      details: {
        spaceKey: 'CIO',
        totalPages: 245,
        lastSync: new Date().toISOString()
      }
    };
  }

  private async testGitHubConnection(config: any): Promise<any> {
    // Mock GitHub connection test
    return {
      success: true,
      message: 'GitHub connection successful',
      details: {
        username: config.githubOwner,
        repositories: config.githubRepos || [],
        permissions: 'read'
      }
    };
  }

  private async testSlackConnection(config: any): Promise<any> {
    // Mock Slack connection test
    return {
      success: true,
      message: 'Slack connection successful',
      details: {
        workspace: 'company-workspace',
        channels: 15,
        messageHistory: '90 days'
      }
    };
  }

  private async testInternalWikiConnection(config: any): Promise<any> {
    // Mock Internal Wiki connection test
    return {
      success: true,
      message: 'Internal Wiki connection successful',
      details: {
        baseUrl: config.endpoint,
        accessible: true,
        lastModified: new Date().toISOString()
      }
    };
  }

  private async testPDFConnection(config: any): Promise<any> {
    // Mock PDF archive connection test
    return {
      success: true,
      message: 'PDF archive connection successful',
      details: {
        archivePath: config.endpoint,
        totalDocuments: 1250,
        totalSize: '2.3 GB'
      }
    };
  }

  private async testLocalFilesConnection(config: any): Promise<any> {
    // Mock local files connection test
    return {
      success: true,
      message: 'Local files connection successful',
      details: {
        accessible: true,
        supportedFormats: ['txt', 'md', 'pdf', 'docx'],
        estimatedFiles: 500
      }
    };
  }

  private isValidSourceType(sourceType: string): sourceType is SourceType {
    const validTypes: SourceType[] = ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'];
    return validTypes.includes(sourceType as SourceType);
  }
}
