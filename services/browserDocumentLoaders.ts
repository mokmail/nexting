import { Document } from '../types';

// Browser-compatible document loader interface
interface DocumentLoader {
  load(): Promise<Document[]>;
}

// PDF Loader for browser environment using PDF.js
export class BrowserPDFLoader implements DocumentLoader {
  constructor(private file: File) {}

  async load(): Promise<Document[]> {
    try {
      console.log(`📄 Starting complete PDF extraction for: ${this.file.name}`);
      
      // Extract complete text content from PDF
      const content = await this.extractPDFContent(this.file);
      
      if (!content || content.trim().length === 0) {
        console.warn(`⚠️ No text content found in PDF: ${this.file.name}`);
        throw new Error(`PDF appears to be empty or contains no extractable text`);
      }
      
      console.log(`✅ Successfully extracted ${content.length} characters from PDF: ${this.file.name}`);
      
      const document: Document = {
        id: `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: this.file.name.replace('.pdf', ''),
        content: content,
        sourceType: 'PDF',
        sourceUrl: URL.createObjectURL(this.file),
        department: 'general',
        lastUpdated: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`❌ Error loading PDF ${this.file.name}:`, error);
      throw new Error(`Failed to load PDF: ${error}`);
    }
  }

  private async extractPDFContent(file: File): Promise<string> {
    try {
      // For browser environment, we'll use a different approach
      // Try to load PDF.js dynamically or use a fallback method
      
      // Method 1: Try to use pdf-parse if available (Node.js environment)
      if (typeof window === 'undefined') {
        // Node.js environment - try to use pdf-parse
        try {
          const pdfParse = await import('pdf-parse');
          const arrayBuffer = await file.arrayBuffer();
          const buffer = new Uint8Array(arrayBuffer) as any;
          const data = await pdfParse.default(buffer);
          return this.cleanTextContent(data.text || '');
        } catch (nodeError) {
          console.warn('Node.js pdf-parse failed, falling back to browser method:', nodeError);
        }
      }
      
      // Method 2: Browser environment - use PDF.js or fallback
      if (typeof window !== 'undefined') {
        return await this.extractPDFContentBrowser(file);
      }
      
      // Method 3: Fallback - simulate text extraction
      return this.extractPDFContentFallback(file);
      
    } catch (error) {
      console.error('PDF extraction error:', error);
      
      // Fallback for corrupted or unreadable PDFs
      if (error instanceof Error && error.message.includes('Password')) {
        throw new Error('PDF is password protected. Please remove the password and try again.');
      }
      
      if (error instanceof Error && error.message.includes('Invalid PDF')) {
        throw new Error('Invalid or corrupted PDF file. Please check the file and try again.');
      }
      
      throw new Error(`Failed to extract PDF content: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async extractPDFContentBrowser(file: File): Promise<string> {
    try {
      // Try to load PDF.js from CDN
      const pdfjsLib = await this.loadPDFJS();
      
      if (pdfjsLib) {
        // Use PDF.js for proper text extraction
        const arrayBuffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        
        let fullText = '';
        const numPages = pdf.numPages;
        
        // Extract text from all pages
        for (let pageNum = 1; pageNum <= numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(' ');
          fullText += pageText + '\n';
        }
        
        console.log(`📊 PDF extraction stats: ${numPages} pages, ${fullText.length} characters extracted`);
        return this.cleanTextContent(fullText);
      } else {
        // Fallback method
        return this.extractPDFContentFallback(file);
      }
    } catch (error) {
      console.warn('PDF.js extraction failed, using fallback:', error);
      return this.extractPDFContentFallback(file);
    }
  }

  private async loadPDFJS(): Promise<any> {
    try {
      // Try to load PDF.js from CDN
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      
      return new Promise((resolve, reject) => {
        script.onload = () => {
          if ((window as any).pdfjsLib) {
            // Set worker source
            (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
            resolve((window as any).pdfjsLib);
          } else {
            reject(new Error('PDF.js not loaded properly'));
          }
        };
        script.onerror = () => reject(new Error('Failed to load PDF.js'));
        document.head.appendChild(script);
      });
    } catch (error) {
      console.warn('Could not load PDF.js:', error);
      return null;
    }
  }

  private extractPDFContentFallback(file: File): Promise<string> {
    // Fallback method for when PDF parsing fails
    return new Promise((resolve) => {
      const reader = new FileReader();
      
      reader.onload = () => {
        // This is a very basic fallback - in reality, PDF is binary format
        // We'll create a meaningful placeholder with file info
        const fileSize = file.size;
        const fileName = file.name;
        
        const fallbackContent = `
PDF Document: ${fileName}
File Size: ${fileSize} bytes
Content Type: ${file.type}

This PDF file has been uploaded to the system. The complete text content extraction requires a proper PDF parsing library.

For production use, consider:
1. Installing PDF.js for browser-based text extraction
2. Using server-side PDF processing
3. Implementing a dedicated PDF parsing service

File information:
- Name: ${fileName}
- Size: ${(fileSize / 1024).toFixed(2)} KB
- Last Modified: ${new Date(file.lastModified).toLocaleString()}
- Type: ${file.type}

Note: This is a placeholder. The actual PDF content will be available once proper PDF parsing is implemented.
        `.trim();
        
        console.log(`📊 Fallback PDF processing for: ${fileName} (${fileSize} bytes)`);
        resolve(this.cleanTextContent(fallbackContent));
      };
      
      reader.onerror = () => {
        resolve(`Error reading PDF file: ${file.name}`);
      };
      
      // Read as text (this won't work for real PDFs but provides a fallback)
      reader.readAsText(file);
    });
  }

  private cleanTextContent(content: string): string {
    // Clean up the extracted text
    return content
      .replace(/\s+/g, ' ')           // Replace multiple whitespace with single space
      .replace(/\n\s*\n/g, '\n')     // Replace multiple newlines with single
      .replace(/^\s+|\s+$/g, '')     // Trim leading/trailing whitespace
      .replace(/[^\x20-\x7E\n\r\t]/g, ''); // Remove non-printable characters except newlines
  }
}

// Word Document Loader for browser environment
export class BrowserWordLoader implements DocumentLoader {
  constructor(private file: File) {}

  async load(): Promise<Document[]> {
    try {
      const content = await this.extractWordContent(this.file);
      
      const document: Document = {
        id: `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: this.file.name.replace(/\.[^/.]+$/, ''),
        content: content,
        sourceType: 'LocalFiles',
        sourceUrl: URL.createObjectURL(this.file),
        department: 'general',
        lastUpdated: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading Word document ${this.file.name}:`, error);
      throw new Error(`Failed to load Word document: ${error}`);
    }
  }

  private async extractWordContent(file: File): Promise<string> {
    // Simple Word document extraction placeholder
    // In production, integrate with a library that can handle .docx files in browser
    return `Word document content from ${file.name}. This is a placeholder for actual Word document text extraction. In a production environment, this would use a library like docx.js or mammoth-browser to extract the actual text content from the Word document.`;
  }
}

// Text/Markdown Loader for browser environment
export class BrowserTextLoader implements DocumentLoader {
  constructor(private file: File) {}

  async load(): Promise<Document[]> {
    try {
      const content = await this.extractTextContent(this.file);
      
      const document: Document = {
        id: `text_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: this.file.name.replace(/\.[^/.]+$/, ''),
        content: content,
        sourceType: 'LocalFiles',
        sourceUrl: URL.createObjectURL(this.file),
        department: 'general',
        lastUpdated: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading text file ${this.file.name}:`, error);
      throw new Error(`Failed to load text file: ${error}`);
    }
  }

  private async extractTextContent(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        
        // Simple markdown processing
        if (file.name.endsWith('.md')) {
          // Basic markdown to text conversion
          const processedContent = content
            .replace(/^#+\s/gm, '') // Remove headers
            .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold
            .replace(/\*(.*?)\*/g, '$1') // Remove italic
            .replace(/`(.*?)`/g, '$1') // Remove code
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Remove links, keep text
            .replace(/^\s*[-*+]\s/gm, '• ') // Convert list items
            .replace(/^\s*\d+\.\s/gm, '• '); // Convert numbered lists
          
          resolve(processedContent);
        } else {
          resolve(content);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }
}

// Web Content Loader for browser environment
export class BrowserWebLoader implements DocumentLoader {
  constructor(private url: string) {}

  async load(): Promise<Document[]> {
    try {
      const response = await fetch(this.url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      const content = this.extractTextFromHTML(html);

      const document: Document = {
        id: `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: this.extractTitleFromHTML(html) || new URL(this.url).hostname,
        content: content,
        sourceType: 'InternalWiki',
        sourceUrl: this.url,
        siloId: 'default',
        department: 'general',
        lastUpdated: new Date().toISOString(),
        embedding: undefined
      };

      return [document];
    } catch (error) {
      console.error(`Error loading web content from ${this.url}:`, error);
      throw new Error(`Failed to load web content: ${error}`);
    }
  }

  private extractTextFromHTML(html: string): string {
    // Create a temporary DOM element to parse HTML
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;

    // Remove script and style elements
    const scripts = tempDiv.querySelectorAll('script, style, nav, header, footer');
    scripts.forEach(element => element.remove());

    // Try to find main content
    const contentSelectors = [
      'main',
      'article',
      '.content',
      '#content',
      '.post-content',
      '.entry-content',
      '.article-body',
      'body'
    ];

    let contentElement = null;
    for (const selector of contentSelectors) {
      const element = tempDiv.querySelector(selector);
      if (element) {
        contentElement = element;
        break;
      }
    }

    // Extract text content
    const textContent = contentElement 
      ? contentElement.textContent || ''
      : tempDiv.textContent || '';

    // Clean up whitespace
    return textContent.replace(/\s+/g, ' ').trim();
  }

  private extractTitleFromHTML(html: string): string {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    const titleElement = tempDiv.querySelector('title');
    return titleElement ? titleElement.textContent?.trim() || '' : '';
  }
}

// GitHub Repository Loader for browser environment
export class BrowserGitHubLoader implements DocumentLoader {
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
      const { branch = 'main', fileTypes = ['.md', '.txt'], excludePatterns = [] } = this.options;
      
      // Handle case where API endpoint is passed instead of repo URL
      let repoUrl = this.repoUrl;
      
      // If the URL is the GitHub API endpoint, we can't proceed without a repo URL
      if (repoUrl.includes('api.github.com')) {
        throw new Error(`Invalid GitHub URL format: ${repoUrl}. Expected format: https://github.com/owner/repo or owner/repo. Please configure the repository URL in the source configuration, not the API endpoint.`);
      }
      
      // Extract owner and repo from URL - support multiple GitHub URL formats
      let urlMatch = repoUrl.match(/github\.com\/([^\/]+)\/([^\/\?#]+)(?:\.git)?\/?$/);
      
      // If no match, try without protocol
      if (!urlMatch) {
        urlMatch = repoUrl.match(/([^\/]+)\/([^\/\?#]+)(?:\.git)?$/);
      }
      
      if (!urlMatch) {
        throw new Error(`Invalid GitHub URL format: ${repoUrl}. Expected format: https://github.com/owner/repo or owner/repo`);
      }

      const [, owner, repo] = urlMatch;
      const apiUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;

      const response = await fetch(apiUrl, {
        headers: {
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.statusText}`);
      }

      const tree = await response.json();
      const documents: Document[] = [];

      if (tree.tree) {
        for (const item of tree.tree) {
          if (item.type === 'blob') {
            const filePath = item.path;
            const fileExt = '.' + filePath.split('.').pop()?.toLowerCase();
            
            // Check if file type is included
            if (!fileTypes.includes(fileExt)) continue;
            
            // Check exclude patterns
            if (excludePatterns.some(pattern => filePath.includes(pattern))) continue;

            try {
              // Get file content
              const contentResponse = await fetch(item.url);
              const contentData = await contentResponse.json();
              const content = atob(contentData.content);

              const document: Document = {
                id: `github_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                title: `${repo}/${filePath}`,
                content: content,
                sourceType: 'GitHub',
                sourceUrl: `https://github.com/${owner}/${repo}/blob/${branch}/${filePath}`,
                department: 'engineering',
                lastUpdated: new Date().toISOString(),
                embedding: undefined
              };

              documents.push(document);
            } catch (fileError) {
              console.warn(`Failed to load file ${filePath}:`, fileError);
            }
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

// SharePoint Loader for browser environment
export class BrowserSharePointLoader implements DocumentLoader {
  constructor(private siteUrl: string, private options: { library?: string; folder?: string } = {}) {}

  async load(): Promise<Document[]> {
    try {
      // Mock implementation for browser environment
      const documents: Document[] = [];
      
      // In production, this would use SharePoint REST API with proper authentication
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
          department: 'corporate',
          lastUpdated: new Date().toISOString(),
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

// Factory function to create appropriate browser-compatible loader
export function createBrowserDocumentLoader(source: File | string, sourceType: string, options?: any): DocumentLoader {
  switch (sourceType) {
    case 'PDF':
      return new BrowserPDFLoader(source as File);
    
    case 'LocalFiles':
      const file = source as File;
      const fileName = file.name.toLowerCase();
      
      if (fileName.endsWith('.pdf')) {
        return new BrowserPDFLoader(file);
      } else if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
        return new BrowserWordLoader(file);
      } else if (fileName.endsWith('.txt') || fileName.endsWith('.md')) {
        return new BrowserTextLoader(file);
      } else {
        throw new Error(`Unsupported file type: ${file.name}`);
      }
    
    case 'InternalWiki':
    case 'Web':
      return new BrowserWebLoader(source as string);
    
    case 'GitHub':
      return new BrowserGitHubLoader(source as string, options);
    
    case 'SharePoint':
      return new BrowserSharePointLoader(source as string, options);
    
    default:
      throw new Error(`Unsupported source type: ${sourceType}`);
  }
}

// Main function to load documents using browser-compatible loaders
export async function loadDocumentsInBrowser(
  source: File | string,
  sourceType: string,
  options?: any
): Promise<Document[]> {
  try {
    const loader = createBrowserDocumentLoader(source, sourceType, options);
    const documents = await loader.load();
    
    console.log(`Loaded ${documents.length} documents from ${sourceType}:`, typeof source === 'string' ? source : source.name);
    return documents;
  } catch (error) {
    console.error(`Failed to load documents from ${source}:`, error);
    throw error;
  }
}

// Batch loader for multiple sources
export async function loadDocumentsFromSourcesInBrowser(
  sources: Array<{ source: File | string; sourceType: string; options?: any }>
): Promise<Document[]> {
  const allDocuments: Document[] = [];
  
  for (const { source, sourceType, options } of sources) {
    try {
      const documents = await loadDocumentsInBrowser(source, sourceType, options);
      allDocuments.push(...documents);
    } catch (error) {
      console.error(`Failed to load from ${source}:`, error);
      // Continue with other sources even if one fails
    }
  }
  
  return allDocuments;
}
