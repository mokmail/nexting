# Comprehensive Document Management System

## Overview

This system provides a comprehensive solution for indexing, embedding, and searching documents while maintaining direct file references. The system is designed to work with local files without copying them, ensuring efficient storage and direct access to original documents.

## Key Features

### 🔍 **Document Indexing**
- **Multi-format support**: TXT, MD, PDF, DOCX, DOC, HTML, JSON, CSV, RTF
- **Metadata extraction**: File size, modification date, checksum, MIME type
- **Content extraction**: Full text extraction from supported formats
- **Duplicate detection**: SHA-256 checksums prevent re-indexing unchanged files

### 🧠 **Semantic Embedding**
- **Multiple embedding services**: OpenAI, Ollama, Local models
- **Chunking strategy**: Intelligent text splitting for optimal embedding
- **Batch processing**: Efficient handling of large document collections
- **Vector storage**: Optimized for similarity search

### 🔎 **Advanced Search**
- **Hybrid search**: Combine text-based and semantic search
- **File references**: Direct links to original source files
- **Relevance scoring**: Cosine similarity for embeddings, text matching for keywords
- **Snippet extraction**: Contextual previews of search results

### 📁 **File System Integration**
- **Real-time monitoring**: Automatic file change detection
- **Directory watching**: Recursive monitoring of specified folders
- **Debounced updates**: Prevents excessive processing during rapid changes
- **Reference integrity**: Maintains links to original file locations

## Architecture

### Core Components

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Document      │    │   File Watcher   │    │  Embedding      │
│   Indexer       │◄──►│   Service        │◄──►│  Service        │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Local         │    │   File System    │    │  Vector Store   │
│   Database      │    │   Events         │    │  (Embeddings)   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

### Data Flow

1. **File Discovery**: File watcher monitors directories for changes
2. **Content Extraction**: Document indexer reads and extracts content
3. **Metadata Storage**: File information stored in local database
4. **Embedding Generation**: Content converted to vector representations
5. **Search Processing**: Queries matched against indexed content and embeddings
6. **Reference Resolution**: Results include direct file paths for source access

## Installation & Setup

### Prerequisites

- Node.js 16+ 
- Sufficient disk space for document storage and embeddings
- Access to embedding service (OpenAI API key, Ollama instance, or local model)

### Configuration

1. **Environment Variables**:
```bash
# For OpenAI embeddings
OPENAI_API_KEY=your_openai_api_key

# For Ollama embeddings
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text

# For local embeddings
LOCAL_EMBEDDING_MODEL_PATH=./models/embedding-model
```

2. **Directory Setup**:
```bash
mkdir -p ./data/documents
mkdir -p ./models
```

### Usage

#### Basic Document Indexing

```typescript
import { DocumentIndexer } from './services/documentIndexer';

const indexer = new DocumentIndexer('./data/documents');

// Index a single file
const result = await indexer.indexDocument('/path/to/document.pdf');

// Index entire directory
const files = await indexer.scanDirectory('/path/to/documents', true);
for (const file of files) {
  await indexer.indexDocument(file);
}
```

#### File Watching

```typescript
import { FileWatcher } from './services/fileWatcher';

const watcher = new FileWatcher(['/path/to/documents'], {
  recursive: true,
  autoIndex: true,
  autoEmbed: true,
  debounceMs: 1000
});

await watcher.start();

// Listen for changes
watcher.on('change', (event) => {
  console.log(`File ${event.type}: ${event.filePath}`);
});
```

#### Search Operations

```typescript
// Text-based search
const textResults = await indexer.search('machine learning', false);

// Semantic search with embeddings
const semanticResults = await indexer.search('artificial intelligence', true);

// Get file reference for a result
const reference = await indexer.getFileReference(result.documentId);
console.log(`Original file: ${reference.filePath}`);
```

## API Endpoints

### Document Management

- `GET /api/documents` - List all indexed documents
- `GET /api/documents/:id` - Get specific document details
- `POST /api/documents/index` - Index documents from directory
- `POST /api/documents/embed` - Create embeddings for documents

### Search Operations

- `GET /api/documents/search?q=query&embeddings=true` - Search documents
- `GET /api/documents/:id/reference` - Get file reference

### Statistics

- `GET /api/documents/stats` - Get system statistics

## File Format Support

### Currently Supported
- **Text**: `.txt`, `.md`, `.csv`, `.json`
- **Documents**: `.pdf`, `.docx`, `.doc`, `.rtf`
- **Web**: `.html`, `.htm`

### Extending Support

To add support for new file types, extend the `readDocument` method in `DocumentIndexer`:

```typescript
private async readCustomFormat(filePath: string): Promise<string> {
  // Implement custom file reading logic
  return extractedContent;
}
```

## Performance Considerations

### Indexing Performance
- **Batch processing**: Process files in batches to manage memory usage
- **File size limits**: Default 50MB limit to prevent memory issues
- **Debouncing**: Prevents rapid re-indexing of frequently changing files

### Search Performance
- **Vector indexing**: Embeddings stored for fast similarity search
- **Caching**: Frequently accessed documents cached in memory
- **Pagination**: Large result sets paginated for responsive UI

### Storage Optimization
- **Content deduplication**: Identical files detected via checksums
- **Compression**: Embeddings stored efficiently
- **Reference-only**: Original files not copied, only referenced

## Security Considerations

### File Access
- **Path validation**: Prevents directory traversal attacks
- **Permission checks**: Verifies file access permissions
- **Sandboxing**: Document processing isolated from main application

### Data Privacy
- **Local storage**: All data stored locally by default
- **No cloud uploads**: Files never uploaded to external services
- **Encryption**: Optional encryption for sensitive document content

## Troubleshooting

### Common Issues

1. **File not found errors**:
   - Check file paths and permissions
   - Verify directory watcher is running
   - Ensure files haven't been moved or deleted

2. **Embedding failures**:
   - Verify embedding service configuration
   - Check API keys and network connectivity
   - Monitor rate limits for external services

3. **Memory issues**:
   - Reduce batch size for large document collections
   - Increase available memory for the process
   - Consider streaming for very large files

### Debug Logging

Enable debug logging to troubleshoot issues:

```typescript
const indexer = new DocumentIndexer('./data/documents');
// Debug information will be logged to console
```

## Future Enhancements

### Planned Features
- **OCR support**: Process scanned documents and images
- **Advanced chunking**: Semantic paragraph and section detection
- **Multi-language support**: Language detection and appropriate processing
- **Collaborative features**: Shared document collections and annotations
- **Version control**: Track document changes over time

### Performance Improvements
- **Parallel processing**: Multi-threaded document processing
- **Distributed indexing**: Scale across multiple machines
- **Advanced caching**: Redis-based caching for frequently accessed content
- **Incremental updates**: Only process changed document sections

## Contributing

To contribute to the document management system:

1. Fork the repository
2. Create a feature branch
3. Implement your changes with tests
4. Submit a pull request with detailed description

## License

This document management system is released under the MIT License.
