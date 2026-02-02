import { Document } from './types';
import * as fs from 'fs';
import * as path from 'path';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { marked } from 'marked';
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

// LangChain-style document loader interface
interface DocumentLoader {
  load(): Promise<Document[]>;
}

// PDF Loader - Similar to PyPDFLoader
export class PDFLoader implements DocumentLoader {
  constructor(private filePath: string) {}

  async load(): Promise<Document[]> {
    try {
      const dataBuffer = fs.readFileSync(this.filePath);
      const data = await pdf(dataBuffer);
      
      const document: Document = {
        id: `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: path.basename(this.filePath, '.pdf'),
        content: data.text,
        sourceType: 'PDF',
        sourceUrl: this.filePath,
        siloId: 'default',
        department: 'general',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading PDF ${this.filePath}:`, error);
      throw new Error(`Failed to load PDF: ${error}`);
    }
  }
}

// Word Document Loader - Similar to Docling
export class WordLoader implements DocumentLoader {
  constructor(private filePath: string) {}

  async load(): Promise<Document[]> {
    try {
      const dataBuffer = fs.readFileSync(this.filePath);
      const result = await mammoth.extractRawText({ buffer: dataBuffer });
      
      const document: Document = {
        id: `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: path.basename(this.filePath, path.extname(this.filePath)),
        content: result.value,
        sourceType: 'LocalFiles',
        sourceUrl: this.filePath,
        siloId: 'default',
        department: 'general',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading Word document ${this.filePath}:`, error);
      throw new Error(`Failed to load Word document: ${error}`);
    }
  }
}

// Text/Markdown Loader - Similar to Unstructured
export class TextLoader implements DocumentLoader {
  constructor(private filePath: string) {}

  async load(): Promise<Document[]> {
    try {
      const content = fs.readFileSync(this.filePath, 'utf-8');
      let processedContent = content;

      // Process markdown if needed
      if (path.extname(this.filePath).toLowerCase() === '.md') {
        processedContent = marked(content);
      }

      const document: Document = {
        id: `text_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: path.basename(this.filePath, path.extname(this.filePath)),
        content: processedContent,
        sourceType: 'LocalFiles',
        sourceUrl: this.filePath,
        siloId: 'default',
        department: 'general',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading text file ${this.filePath}:`, error);
      throw new Error(`Failed to load text file: ${error}`);
    }
  }
}

// Web Content Loader - Similar to WebBaseLoader
export class WebLoader implements DocumentLoader {
  constructor(private url: string) {}

  async load(): Promise<Document[]> {
    try {
      const response = await fetch(this.url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      // Remove script and style elements
      $('script, style').remove();

      // Extract main content (prioritize common content selectors)
      const contentSelectors = [
        'main',
        'article',
        '.content',
        '#content',
        '.post-content',
        '.entry-content',
        'body'
      ];

      let content = '';
      for (const selector of contentSelectors) {
        const element = $(selector);
        if (element.length > 0) {
          content = element.text().trim();
          break;
        }
      }

      // Fallback to body if no content found
      if (!content) {
        content = $('body').text().trim();
      }

      // Clean up whitespace
      content = content.replace(/\s+/g, ' ').trim();

      const document: Document = {
        id: `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: $('title').text() || new URL(this.url).hostname,
        content: content,
        sourceType: 'InternalWiki',
        sourceUrl: this.url,
        siloId: 'default',
        department: 'general',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading web content from ${this.url}:`, error);
      throw new Error(`Failed to load web content: ${error}`);
    }
  }
}

// GitHub Repository Loader
export class GitHubLoader implements DocumentLoader {
  constructor(
    private repoUrl: string,
    private options: {
      branch?: string;
      fileTypes?: string[];
      excludePatterns?: string[];
    } = {}
  ) {}

  async load(): Promise<Document[]> {
    try {
      const { branch = 'main', fileTypes = ['.md', '.txt', '.js', '.ts', '.py', '.java'], excludePatterns = [] } = this.options;
      
      // Extract owner and repo from URL
      const urlMatch = this.repoUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
      if (!urlMatch) {
        throw new Error('Invalid GitHub URL format');
      }

      const [, owner, repo] = urlMatch;
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;

      const response = await fetch(apiUrl, {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
          // Add token if available for higher rate limits
          // 'Authorization': `token ${process.env.GITHUB_TOKEN}`
        }
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.statusText}`);
      }

      const tree = await response.json();
      const documents: Document[] = [];

      for (const item of tree.tree) {
        if (item.type === 'blob') {
          const filePath = item.path;
          const fileExt = path.extname(filePath).toLowerCase();
          
          // Check if file type is included
          if (!fileTypes.includes(fileExt)) continue;
          
          // Check exclude patterns
          if (excludePatterns.some(pattern => filePath.includes(pattern))) continue;

          try {
            // Get file content
            const contentResponse = await fetch(item.url);
            const contentData = await contentResponse.json();
            const content = Buffer.from(contentData.content, 'base64').toString('utf-8');

            const document: Document = {
              id: `github_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              title: `${repo}/${filePath}`,
              content: content,
              sourceType: 'GitHub',
              sourceUrl: `https://github.com/${owner}/${repo}/blob/${branch}/${filePath}`,
              siloId: 'default',
              department: 'engineering',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              embedding: undefined
            };

            documents.push(document);
          } catch (fileError) {
            console.warn(`Failed to load file ${filePath}:`, fileError);
          }
        }
      }

      return documents;
    } catch (error) {
      console.error(`Error loading GitHub repository ${this.repoUrl}:`, error);
      throw new Error(`Failed to load GitHub repository: ${error}`);
    }
  }
}

// SharePoint Loader
export class SharePointLoader implements DocumentLoader {
  constructor(private siteUrl: string, private options: { library?: string; folder?: string } = {}) {}

  async load(): Promise<Document[]> {
    try {
      // This is a simplified implementation
      // In a real scenario, you'd use SharePoint REST API or Microsoft Graph API
      const documents: Document[] = [];
      
      // Mock implementation - in reality, you'd authenticate and fetch from SharePoint
      const mockFiles = [
        { name: 'Company Policy.pdf', content: 'This is the company policy document...' },
        { name: 'Meeting Notes.docx', content: 'Meeting notes from the quarterly review...' }
      ];

      for (const file of mockFiles) {
        const document: Document = {
          id: `sharepoint_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          title: file.name,
          content: file.content,
          sourceType: 'SharePoint',
          sourceUrl: `${this.siteUrl}/Documents/${file.name}`,
          siloId: 'default',
          department: 'corporate',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          embedding: undefined
        };

        documents.push(document);
      }

      return documents;
    } catch (error) {
      console.error(`Error loading SharePoint content from ${this.siteUrl}:`, error);
      throw new Error(`Failed to load SharePoint content: ${error}`);
    }
  }
}

// Factory function to create appropriate loader
export function createDocumentLoader(source: string, sourceType: string, options?: any): DocumentLoader {
  switch (sourceType) {
    case 'PDF':
      return new PDFLoader(source);
    
    case 'LocalFiles':
      const ext = path.extname(source).toLowerCase();
      if (ext === '.pdf') {
        return new PDFLoader(source);
      } else if (['.doc', '.docx'].includes(ext)) {
        return new WordLoader(source);
      } else if (['.txt', '.md'].includes(ext)) {
        return new TextLoader(source);
      } else {
        throw new Error(`Unsupported file type: ${ext}`);
      }
    
    case 'InternalWiki':
    case 'Web':
      return new WebLoader(source);
    
    case 'GitHub':
      return new GitHubLoader(source, options);
    
    case 'SharePoint':
      return new SharePointLoader(source, options);
    
    default:
      throw new Error(`Unsupported source type: ${sourceType}`);
  }
}

// Main function to load documents from various sources
export async function loadDocuments(
  source: string,
  sourceType: string,
  options?: any
): Promise<Document[]> {
  try {
    const loader = createDocumentLoader(source, sourceType, options);
    const documents = await loader.load();
    
    console.log(`Loaded ${documents.length} documents from ${sourceType}: ${source}`);
    return documents;
  } catch (error) {
    console.error(`Failed to load documents from ${source}:`, error);
    throw error;
  }
}

// Batch loader for multiple sources
export async function loadDocumentsFromSources(
  sources: Array<{ source: string; sourceType: string; options?: any }>
): Promise<Document[]> {
  const allDocuments: Document[] = [];
  
  for (const { source, sourceType, options } of sources) {
    try {
      const documents = await loadDocuments(source, sourceType, options);
      allDocuments.push(...documents);
    } catch (error) {
      console.error(`Failed to load from ${source}:`, error);
      // Continue with other sources even if one fails
    }
  }
  
  return allDocuments;
}
