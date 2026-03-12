const fs = require('fs').promises;
const path = require('path');
const { OpenSearchService } = require('./openSearchService.cjs');

class EnhancedDocumentIndexer {
  constructor(opts = {}) {
    // Allow passing an existing OpenSearchService instance to ensure consistent connection
    if (opts.openSearchService) {
      this.openSearch = opts.openSearchService;
    } else {
      this.openSearch = new OpenSearchService(opts.openSearchConfig?.host, opts.openSearchConfig?.port, opts.openSearchConfig?.indexName);
    }
    this.enableOpenSearchIndexing = typeof opts.enableOpenSearchIndexing === 'boolean' ? opts.enableOpenSearchIndexing : true;
  }

  async initializeSearchIndex() {
    await this.openSearch.initializeIndex();
  }

  // Very small, synchronous content extractor for common text files.
  // This is intentionally minimal: it reads text files and returns their content.
  // For PDFs or binaries, it will return an empty string — you can extend this
  // to call `pdf-parse` or other libraries later.
  async _extractText(filePath) {
    try {
      const ext = (path.extname(filePath) || '').toLowerCase();
      if (['.txt', '.md', '.html', '.htm', '.json', '.csv'].includes(ext)) {
        return await fs.readFile(filePath, 'utf8');
      }
      // Try to read small files as UTF-8 even if extension missing
      const stat = await fs.stat(filePath);
      if (stat.size > 0 && stat.size < 1024 * 1024) {
        try {
          return await fs.readFile(filePath, 'utf8');
        } catch (e) {
          return '';
        }
      }
      return '';
    } catch (err) {
      return '';
    }
  }

  // Index a single file path. Returns an object { success, documentId, operation, message, chunksIndexed }
  async indexDocument(filePath) {
    try {
      const stat = await fs.stat(filePath);
      const fileName = path.basename(filePath);
      const content = await this._extractText(filePath);

      const { createHash } = require('crypto');
      const id = createHash('md5').update(filePath + String(stat.mtimeMs) + String(Date.now())).digest('hex');

      const doc = {
        id,
        documentId: id,
        title: fileName,
        content: content || '',
        source: filePath,
        sourceType: 'file',
        metadata: { fileName, fileSize: stat.size },
        indexedAt: new Date().toISOString()
      };

      if (this.enableOpenSearchIndexing) {
        await this.openSearch.indexDocument(doc);
        return { success: true, documentId: id, operation: 'indexed', message: 'Indexed to OpenSearch', chunksIndexed: content ? 1 : 0 };
      }

      return { success: false, documentId: id, operation: 'skipped', message: 'OpenSearch indexing disabled', chunksIndexed: 0 };
    } catch (err) {
      return { success: false, documentId: null, operation: 'failed', message: err.message || String(err), chunksIndexed: 0 };
    }
  }

  async deleteDocument(documentId) {
    try { await this.openSearch.deleteDocument(documentId); } catch (e) { /* ignore */ }
  }

  async healthCheck() {
    try {
      const s = await this.openSearch.getIndexStats();
      return { openSearch: true, localStorage: false, enabled: true, message: 'CJS EnhancedDocumentIndexer available', totalDocuments: s.totalDocuments };
    } catch (e) {
      return { openSearch: false, localStorage: false, enabled: false, message: 'OpenSearch unreachable' };
    }
  }
}

module.exports = { EnhancedDocumentIndexer };
module.exports.getEnhancedIndexer = async function () {
  try {
    // Dynamically import the TypeScript ESM module (ts-node/register should handle TS)
    const mod = await import('./enhancedDocumentIndexer.ts');
    return mod.default || mod.EnhancedDocumentIndexer;
  } catch (err) {
    throw err;
  }
};
