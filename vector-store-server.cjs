#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const http = require('http');
const url = require('url');

const VECTOR_STORES_DIR = path.join(__dirname, 'vectorstores');

// Enable CORS for all requests
const enableCORS = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
};

// Ensure directory exists
function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`✅ Created directory: ${dirPath}`);
  }
}

// Create vector store files
async function createVectorStoreFiles(storeData) {
  try {
    const { id, name, description, type } = storeData;
    
    if (type === 'chroma') {
      const chromaPath = path.join(VECTOR_STORES_DIR, 'chroma', id);
      ensureDirectoryExists(chromaPath);
      
      const collectionData = {
        id,
        name,
        description,
        documents: [],
        embeddings: [],
        metadatas: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      fs.writeFileSync(path.join(chromaPath, 'collection.json'), JSON.stringify(collectionData, null, 2));
      console.log(`📁 Created ChromaDB files: ${chromaPath}/collection.json`);
      
      return { success: true, path: chromaPath, files: ['collection.json'] };
      
    } else if (type === 'faiss') {
      const faissPath = path.join(VECTOR_STORES_DIR, 'faiss', id);
      ensureDirectoryExists(faissPath);
      
      const indexData = {
        id,
        name,
        description,
        dimension: 768,
        vectors: [],
        ids: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      // Create all FAISS files
      fs.writeFileSync(path.join(faissPath, 'index.json'), JSON.stringify(indexData, null, 2));
      fs.writeFileSync(path.join(faissPath, 'embeddings.json'), JSON.stringify([], null, 2));
      fs.writeFileSync(path.join(faissPath, 'documentIds.json'), JSON.stringify([], null, 2));
      fs.writeFileSync(path.join(faissPath, 'documents.json'), JSON.stringify([], null, 2));
      
      console.log(`📁 Created FAISS files: ${faissPath}/{index,embeddings,documentIds,documents}.json`);
      
      return { success: true, path: faissPath, files: ['index.json', 'embeddings.json', 'documentIds.json', 'documents.json'] };
    }
    
    return { success: false, error: 'Unknown vector store type' };
  } catch (error) {
    console.error('❌ Error creating vector store files:', error);
    return { success: false, error: error.message };
  }
}

// List files in directory
function listFiles(directoryPath) {
  try {
    const files = [];
    
    function scanDirectory(dir, prefix = '') {
      const items = fs.readdirSync(dir);
      
      items.forEach(item => {
        const itemPath = path.join(dir, item);
        const stat = fs.statSync(itemPath);
        
        if (stat.isDirectory()) {
          scanDirectory(itemPath, prefix + item + '/');
        } else {
          const size = (stat.size / 1024).toFixed(2);
          files.push(`${prefix}${item} (${size}KB)`);
        }
      });
    }
    
    if (fs.existsSync(directoryPath)) {
      scanDirectory(directoryPath);
    }
    
    return files;
  } catch (error) {
    console.error('❌ Error listing files:', error);
    return [];
  }
}

// Read file content
function readFileContent(filePath) {
  try {
    const fullPath = path.join(__dirname, filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const size = (content.length / 1024).toFixed(2);
      return { success: true, content, size: `${size}KB` };
    } else {
      return { success: false, error: 'File not found' };
    }
  } catch (error) {
    console.error('❌ Error reading file:', error);
    return { success: false, error: error.message };
  }
}

// Create HTTP server
const server = http.createServer(async (req, res) => {
  enableCORS(res);
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }
  
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  
  try {
    if (req.method === 'POST' && pathname === '/create-vector-store') {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      
      req.on('end', async () => {
        try {
          const storeData = JSON.parse(body);
          const result = await createVectorStoreFiles(storeData);
          
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });
      
    } else if (req.method === 'GET' && pathname === '/list-files') {
      const directory = parsedUrl.query.dir || '';
      const files = listFiles(path.join(__dirname, directory));
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, files }));
      
    } else if (req.method === 'POST' && pathname === '/read-file') {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      
      req.on('end', async () => {
        try {
          const { path: filePath } = JSON.parse(body);
          const result = readFileContent(filePath);
          
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });
      
    } else if (req.method === 'GET' && pathname === '/read-file') {
      const filePath = parsedUrl.query.path;
      const result = readFileContent(filePath);
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
      
    } else if (req.method === 'POST' && pathname === '/write-file') {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      
      req.on('end', async () => {
        try {
          const { path: filePath, content } = JSON.parse(body);
          const fullPath = path.join(__dirname, filePath);
          
          // Ensure directory exists
          const dir = path.dirname(fullPath);
          ensureDirectoryExists(dir);
          
          // Write file
          fs.writeFileSync(fullPath, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
          
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, path: fullPath }));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });
      
    } else if (req.method === 'GET' && pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ 
        success: true, 
        message: 'Vector Store Server is running',
        directory: VECTOR_STORES_DIR 
      }));
      
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'Endpoint not found' }));
    }
    
  } catch (error) {
    console.error('❌ Server error:', error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: error.message }));
  }
});

const PORT = 3002;
server.listen(PORT, () => {
  console.log('🚀 Vector Store Server is running!');
  console.log(`📡 Server: http://localhost:${PORT}`);
  console.log(`📁 Directory: ${VECTOR_STORES_DIR}`);
  console.log('\n🔧 Available endpoints:');
  console.log('  POST /create-vector-store - Create vector store files');
  console.log('  GET  /list-files?dir=path - List files in directory');
  console.log('  GET  /read-file?path=path - Read file content');
  console.log('  POST /write-file - Write file content');
  console.log('  GET  /health - Health check');
  console.log('\n✅ Ready to create actual database files!');
});
