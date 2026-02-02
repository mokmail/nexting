# Vector Store Test Files

This directory contains test vector store files created by the test script.

## ChromaDB Files (chroma/)

### collection.json
Contains the ChromaDB collection data including:
- Documents with content and metadata
- Embeddings for similarity search
- Metadata for filtering

Structure:
```json
{
  "id": "collection_id",
  "name": "collection_name",
  "documents": [...],
  "embeddings": [...],
  "metadatas": [...]
}
```

## FAISS Files (faiss/)

### index.json
FAISS index configuration and vector data.

### embeddings.json
Raw embedding vectors for similarity search.

### documentIds.json
Mapping between vector indices and document IDs.

### documents.json
Document metadata and content.

## File Sizes

Run `ls -la` to see actual file sizes:
```bash
ls -la vectorstores/chroma/
ls -la vectorstores/faiss/
```

## Usage

These files demonstrate how vector stores store data in actual files.
The browser implementation uses IndexedDB as a fallback for file storage.

Created: 2026-01-30T09:01:07.992Z
