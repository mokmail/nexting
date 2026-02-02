#!/usr/bin/env node

/**
 * Debug script to find where the 2,130 embeddings were actually saved
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Debugging: Where are the 2,130 embeddings?\n');

// Check all vector stores for recent activity
console.log('📊 Checking all vector stores for recent data...');

const vectorstoresDir = path.join(__dirname, 'vectorstores');

function checkDirectory(dirPath, type) {
    if (!fs.existsSync(dirPath)) return [];
    
    const stores = fs.readdirSync(dirPath, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => entry.name);
    
    const results = [];
    
    stores.forEach(storeName => {
        const storePath = path.join(dirPath, storeName);
        
        if (type === 'chroma') {
            const collectionFile = path.join(storePath, 'collection.json');
            if (fs.existsSync(collectionFile)) {
                try {
                    const content = fs.readFileSync(collectionFile, 'utf8');
                    const data = JSON.parse(content);
                    const stats = fs.statSync(collectionFile);
                    
                    results.push({
                        name: storeName,
                        type: 'chroma',
                        documents: data.documents?.length || 0,
                        embeddings: data.embeddings?.length || 0,
                        size: stats.size,
                        modified: stats.mtime,
                        path: collectionFile
                    });
                } catch (error) {
                    results.push({
                        name: storeName,
                        type: 'chroma',
                        error: error.message,
                        path: collectionFile
                    });
                }
            }
        } else if (type === 'faiss') {
            const embeddingsFile = path.join(storePath, 'embeddings.json');
            if (fs.existsSync(embeddingsFile)) {
                try {
                    const content = fs.readFileSync(embeddingsFile, 'utf8');
                    const data = JSON.parse(content);
                    const stats = fs.statSync(embeddingsFile);
                    
                    results.push({
                        name: storeName,
                        type: 'faiss',
                        embeddings: Array.isArray(data) ? data.length : 0,
                        size: stats.size,
                        modified: stats.mtime,
                        path: embeddingsFile
                    });
                } catch (error) {
                    results.push({
                        name: storeName,
                        type: 'faiss',
                        error: error.message,
                        path: embeddingsFile
                    });
                }
            }
        }
    });
    
    return results;
}

// Check ChromaDB stores
const chromaDir = path.join(vectorstoresDir, 'chroma');
const chromaStores = checkDirectory(chromaDir, 'chroma');

console.log('\n🔵 ChromaDB Stores:');
chromaStores.forEach(store => {
    if (store.error) {
        console.log(`  ❌ ${store.name}: ${store.error}`);
    } else {
        const hasData = store.documents > 0 || store.embeddings > 0;
        const status = hasData ? '✅' : '⚪';
        console.log(`  ${status} ${store.name}: ${store.documents} docs, ${store.embeddings} embeddings (${store.size} bytes)`);
        console.log(`     Modified: ${store.modified.toISOString()}`);
    }
});

// Check FAISS stores
const faissDir = path.join(vectorstoresDir, 'faiss');
const faissStores = checkDirectory(faissDir, 'faiss');

console.log('\n🔴 FAISS Stores:');
faissStores.forEach(store => {
    if (store.error) {
        console.log(`  ❌ ${store.name}: ${store.error}`);
    } else {
        const hasData = store.embeddings > 0;
        const status = hasData ? '✅' : '⚪';
        console.log(`  ${status} ${store.name}: ${store.embeddings} embeddings (${store.size} bytes)`);
        console.log(`     Modified: ${store.modified.toISOString()}`);
    }
});

// Look for any recently modified files
console.log('\n🕐 Recently Modified Files (last hour):');
const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

function findRecentFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    
    let recentFiles = [];
    
    function scanDir(currentDir) {
        const items = fs.readdirSync(currentDir, { withFileTypes: true });
        
        items.forEach(item => {
            const itemPath = path.join(currentDir, item.name);
            
            if (item.isDirectory()) {
                scanDir(itemPath);
            } else if (item.name.endsWith('.json')) {
                const stats = fs.statSync(itemPath);
                if (stats.mtime > oneHourAgo) {
                    recentFiles.push({
                        path: itemPath,
                        size: stats.size,
                        modified: stats.mtime
                    });
                }
            }
        });
    }
    
    scanDir(dir);
    return recentFiles;
}

const recentFiles = findRecentFiles(vectorstoresDir);
if (recentFiles.length > 0) {
    recentFiles.forEach(file => {
        console.log(`  📄 ${file.path} (${file.size} bytes, ${file.modified.toISOString()})`);
    });
} else {
    console.log('  ⚪ No recently modified JSON files found');
}

console.log('\n💡 What this means:');
console.log('1. If all stores show 0 documents/embeddings, they were saved to IndexedDB (browser storage)');
console.log('2. If a store shows 2,130+ embeddings, that\'s where your data is');
console.log('3. Check browser Developer Tools → Application → IndexedDB to find browser-stored data');

console.log('\n🎯 Next Steps:');
console.log('1. Open browser DevTools (F12) → Application → IndexedDB');
console.log('2. Look for databases like "NexusKnowledgeDB" or "VectorStoreDB"');
console.log('3. Check if there are 2,130 documents stored there');
console.log('4. If found, the embeddings are in browser storage, not file storage');
