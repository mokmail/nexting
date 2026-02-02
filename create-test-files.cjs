#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const VECTOR_STORES_DIR = path.join(__dirname, 'data', 'vectorstores');

console.log('🗂️ Creating Test Vector Store Files');
console.log('=====================================');

// Ensure directories exist
function ensureDirectoryExists(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
        console.log(`✅ Created directory: ${dirPath}`);
    }
}

// Create ChromaDB test files
function createChromaDBFiles() {
    const chromaDir = path.join(VECTOR_STORES_DIR, 'chroma');
    ensureDirectoryExists(chromaDir);
    
    const collectionData = {
        id: 'test_collection',
        name: 'Test ChromaDB Collection',
        documents: [
            {
                id: 'doc_1',
                content: 'This is a test document for ChromaDB with actual file storage',
                metadata: {
                    title: 'Test Document',
                    sourceType: 'PDF',
                    department: 'Engineering',
                    lastUpdated: new Date().toISOString()
                }
            },
            {
                id: 'doc_2',
                content: 'This is another test document for ChromaDB',
                metadata: {
                    title: 'Second Test Document',
                    sourceType: 'TXT',
                    department: 'Marketing',
                    lastUpdated: new Date().toISOString()
                }
            }
        ],
        embeddings: [
            {
                id: 'doc_1',
                values: Array(768).fill(0).map(() => Math.random())
            },
            {
                id: 'doc_2',
                values: Array(768).fill(0).map(() => Math.random())
            }
        ],
        metadatas: [
            {
                id: 'doc_1',
                title: 'Test Document',
                content: 'This is a test document for ChromaDB with actual file storage',
                sourceType: 'PDF',
                department: 'Engineering'
            },
            {
                id: 'doc_2',
                title: 'Second Test Document',
                content: 'This is another test document for ChromaDB',
                sourceType: 'TXT',
                department: 'Marketing'
            }
        ]
    };
    
    const collectionPath = path.join(chromaDir, 'collection.json');
    fs.writeFileSync(collectionPath, JSON.stringify(collectionData, null, 2));
    
    console.log(`✅ Created ChromaDB collection: ${collectionPath}`);
    console.log(`   Documents: ${collectionData.documents.length}`);
    console.log(`   Embeddings: ${collectionData.embeddings.length}`);
    console.log(`   Size: ${(fs.statSync(collectionPath).size / 1024).toFixed(2)}KB`);
    
    return collectionData;
}

// Create FAISS test files
function createFAISSFiles() {
    const faissDir = path.join(VECTOR_STORES_DIR, 'faiss');
    ensureDirectoryExists(faissDir);
    
    // Create index file
    const indexData = {
        dimension: 768,
        vectors: [
            Array(768).fill(0).map(() => Math.random()),
            Array(768).fill(0).map(() => Math.random()),
            Array(768).fill(0).map(() => Math.random())
        ],
        ids: ['doc_1', 'doc_2', 'doc_3']
    };
    
    const indexPath = path.join(faissDir, 'index.json');
    fs.writeFileSync(indexPath, JSON.stringify(indexData, null, 2));
    
    // Create embeddings file
    const embeddingsData = [
        Array(768).fill(0).map(() => Math.random()),
        Array(768).fill(0).map(() => Math.random()),
        Array(768).fill(0).map(() => Math.random())
    ];
    
    const embeddingsPath = path.join(faissDir, 'embeddings.json');
    fs.writeFileSync(embeddingsPath, JSON.stringify(embeddingsData, null, 2));
    
    // Create document IDs file
    const documentIdsData = ['doc_1', 'doc_2', 'doc_3'];
    const documentIdsPath = path.join(faissDir, 'documentIds.json');
    fs.writeFileSync(documentIdsPath, JSON.stringify(documentIdsData, null, 2));
    
    // Create documents file
    const documentsData = [
        {
            id: 'doc_1',
            title: 'Test FAISS Document 1',
            content: 'This is a test document for FAISS with actual file storage',
            sourceType: 'TXT',
            department: 'Marketing',
            embedding: embeddingsData[0]
        },
        {
            id: 'doc_2',
            title: 'Test FAISS Document 2',
            content: 'This is another test document for FAISS with actual file storage',
            sourceType: 'PDF',
            department: 'Engineering',
            embedding: embeddingsData[1]
        },
        {
            id: 'doc_3',
            title: 'Test FAISS Document 3',
            content: 'This is a third test document for FAISS with actual file storage',
            sourceType: 'DOCX',
            department: 'Sales',
            embedding: embeddingsData[2]
        }
    ];
    
    const documentsPath = path.join(faissDir, 'documents.json');
    fs.writeFileSync(documentsPath, JSON.stringify(documentsData, null, 2));
    
    console.log(`✅ Created FAISS files:`);
    console.log(`   Index: ${indexPath} (${(fs.statSync(indexPath).size / 1024).toFixed(2)}KB)`);
    console.log(`   Embeddings: ${embeddingsPath} (${(fs.statSync(embeddingsPath).size / 1024).toFixed(2)}KB)`);
    console.log(`   Document IDs: ${documentIdsPath} (${(fs.statSync(documentIdsPath).size / 1024).toFixed(2)}KB)`);
    console.log(`   Documents: ${documentsPath} (${(fs.statSync(documentsPath).size / 1024).toFixed(2)}KB)`);
    console.log(`   Vectors: ${indexData.vectors.length}`);
    console.log(`   Documents: ${documentsData.length}`);
    
    return { indexData, embeddingsData, documentIdsData, documentsData };
}

// Create README for the test files
function createREADME() {
    const readmeContent = `# Vector Store Test Files

This directory contains test vector store files created by the test script.

## ChromaDB Files (chroma/)

### collection.json
Contains the ChromaDB collection data including:
- Documents with content and metadata
- Embeddings for similarity search
- Metadata for filtering

Structure:
\`\`\`json
{
  "id": "collection_id",
  "name": "collection_name",
  "documents": [...],
  "embeddings": [...],
  "metadatas": [...]
}
\`\`\`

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

Run \`ls -la\` to see actual file sizes:
\`\`\`bash
ls -la data/vectorstores/chroma/
ls -la data/vectorstores/faiss/
\`\`\`

## Usage

These files demonstrate how vector stores store data in actual files.
The browser implementation uses IndexedDB as a fallback for file storage.

Created: ${new Date().toISOString()}
`;

    const readmePath = path.join(VECTOR_STORES_DIR, 'README.md');
    fs.writeFileSync(readmePath, readmeContent);
    console.log(`✅ Created README: ${readmePath}`);
}

// Main execution
try {
    console.log('🔧 Creating test vector store files...\n');
    
    // Create main directory
    ensureDirectoryExists(VECTOR_STORES_DIR);
    
    // Create ChromaDB files
    console.log('📄 Creating ChromaDB files...');
    const chromaData = createChromaDBFiles();
    
    // Create FAISS files
    console.log('\n🔍 Creating FAISS files...');
    const faissData = createFAISSFiles();
    
    // Create README
    console.log('\n📝 Creating documentation...');
    createREADME();
    
    // Summary
    console.log('\n📊 Summary:');
    console.log('✅ All test files created successfully!');
    console.log(`📁 Directory: ${VECTOR_STORES_DIR}`);
    
    // List all created files
    console.log('\n📄 Created files:');
    function listFiles(dir, prefix = '') {
        const files = fs.readdirSync(dir);
        files.forEach(file => {
            const filePath = path.join(dir, file);
            const stat = fs.statSync(filePath);
            if (stat.isDirectory()) {
                console.log(`${prefix}📁 ${file}/`);
                listFiles(filePath, prefix + '  ');
            } else {
                const size = (stat.size / 1024).toFixed(2);
                console.log(`${prefix}📄 ${file} (${size}KB)`);
            }
        });
    }
    
    listFiles(VECTOR_STORES_DIR);
    
    console.log('\n🎉 Test files are ready!');
    console.log('💡 Now you can see actual database files in the data/vectorstores directory!');
    
} catch (error) {
    console.error('❌ Error creating test files:', error);
    process.exit(1);
}
