const { Client } = require('@opensearch-project/opensearch');

class OpenSearchService {
  constructor(host = process.env.OPENSEARCH_HOST || 'opensearch', port = Number(process.env.OPENSEARCH_PORT || 9200), indexName = process.env.OPENSEARCH_INDEX || 'documents') {
    this.host = host;
    this.port = port;
    this.indexName = indexName;

    const protocol = (process.env.OPENSEARCH_PROTOCOL || 'https').toLowerCase();
    const node = `${protocol}://${this.host}:${this.port}`;

    const clientOptions = { node, maxRetries: 5, requestTimeout: 60000, pingTimeout: 3000 };
    if (protocol === 'https') {
      const skipVerify = (process.env.OPENSEARCH_SKIP_TLS_VERIFY || 'true') === 'true';
      clientOptions.ssl = { rejectUnauthorized: !skipVerify };
    }

    this.client = new Client(clientOptions);

    console.log(`OpenSearchService (CJS) connecting to ${node} (index: ${this.indexName})`);
  }

  async initializeIndex() {
    try {
      const exists = await this.client.indices.exists({ index: this.indexName });
      if (!exists.body) {
        await this.client.indices.create({ index: this.indexName, body: {
          settings: { number_of_shards: 1, number_of_replicas: 0 },
          mappings: { properties: { documentId: { type: 'keyword' }, content: { type: 'text' }, title: { type: 'text' }, source: { type: 'keyword' }, sourceType: { type: 'keyword' }, metadata: { properties: { author: { type: 'keyword' } } }, indexedAt: { type: 'date' } } }
        }});
        console.log(`✅ OpenSearch index '${this.indexName}' created`);
      }
    } catch (err) {
      console.error('Failed to initialize OpenSearch index (CJS):', err);
      throw err;
    }
  }

  async indexDocument(document) {
    await this.client.index({ index: this.indexName, id: document.id, body: document, refresh: true });
  }

  async indexDocuments(documents) {
    if (!Array.isArray(documents) || documents.length === 0) return;
    const body = documents.flatMap(doc => [{ index: { _index: this.indexName, _id: doc.id } }, doc]);
    await this.client.bulk({ body, refresh: true });
  }

  async searchDocuments(options) {
    const { query = '', from = 0, size = 10 } = options || {};
    const body = { query: { multi_match: { query: query || '', fields: ['content', 'title'] } }, from, size };
    const response = await this.client.search({ index: this.indexName, body });
    return {
      results: (response.body.hits.hits || []).map(h => ({ document: { id: h._id, ...h._source }, score: h._score })),
      total: response.body.hits.total?.value || 0,
      took: response.body.took
    };
  }

  async searchByVector(vector, limit = 10) {
    const response = await this.client.search({ index: this.indexName, body: { query: { script_score: { query: { match_all: {} }, script: { source: "cosineSimilarity(params.query_vector, 'embedding') + 1.0", params: { query_vector: vector } } } }, size: limit } });
    return (response.body.hits.hits || []).map(h => ({ document: { id: h._id, ...h._source }, score: h._score }));
  }

  async deleteDocument(id) {
    try { await this.client.delete({ index: this.indexName, id, refresh: true }); } catch (e) { /* ignore */ }
  }

  async deleteDocumentsBySource(source) {
    try { await this.client.deleteByQuery({ index: this.indexName, body: { query: { term: { source } } }, refresh: true }); } catch (e) { /* ignore */ }
  }

  async getIndexStats() {
    try {
      const response = await this.client.indices.stats({ index: this.indexName });
      const idx = response.body.indices && response.body.indices[this.indexName];
      if (!idx) return { totalDocuments: 0, deletedDocuments: 0, indexSize: 0 };
      return {
        totalDocuments: idx.total.docs.count,
        deletedDocuments: idx.total.docs.deleted,
        indexSize: idx.total.store.size_in_bytes || 0
      };
    } catch (err) {
      console.error('Failed to get index stats (CJS):', err);
      throw err;
    }
  }

  async healthCheck() {
    try {
      const r = await this.client.cluster.health();
      return r.body.status === 'green' || r.body.status === 'yellow';
    } catch (err) {
      return false;
    }
  }
}

module.exports = { OpenSearchService };
