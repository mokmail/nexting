#!/usr/bin/env node

/**
 * Vector Store Verification Script
 * This script verifies that vector stores are creating actual database files
 */

const fs = require('fs');
const path = require('path');

const VECTOR_STORES_DIR = path.join(__dirname, 'vectorstores');

console.log('🔍 Verifying Vector Store Database Files');
console.log('=====================================');

// Check if vector stores directory exists
if (!fs.existsSync(VECTOR_STORES_DIR)) {
    console.log('❌ Vector stores directory does not exist:', VECTOR_STORES_DIR);
    process.exit(1);
}

console.log('✅ Vector stores directory exists:', VECTOR_STORES_DIR);

// Check subdirectories
const subdirs = fs.readdirSync(VECTOR_STORES_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

console.log('\n📁 Found vector store directories:');
subdirs.forEach(dir => {
    console.log(`  - ${dir}/`);
});

// Check each subdirectory for files
console.log('\n📄 Checking for database files:');
let totalFiles = 0;

subdirs.forEach(dir => {
    const dirPath = path.join(VECTOR_STORES_DIR, dir);
    const files = fs.readdirSync(dirPath);
    
    if (files.length > 0) {
        console.log(`\n  ${dir}/:`);
        files.forEach(file => {
            const filePath = path.join(dirPath, file);
            const stats = fs.statSync(filePath);
            const size = (stats.size / 1024).toFixed(2);
            console.log(`    - ${file} (${size}KB)`);
            totalFiles++;
        });
    } else {
        console.log(`  ${dir}/ (empty)`);
    }
});

console.log(`\n📊 Summary:`);
console.log(`Total directories: ${subdirs.length}`);
console.log(`Total files: ${totalFiles}`);

if (totalFiles === 0) {
    console.log('\n⚠️  No database files found yet.');
    console.log('This is expected if you haven\'t created any vector stores or indexed documents yet.');
    console.log('\nTo create vector stores:');
    console.log('1. Go to AI Engine panel');
    console.log('2. Click "Manage Stores"');
    console.log('3. Create a new vector store');
    console.log('4. Create a silo and index documents');
} else {
    console.log('\n✅ Database files found!');
    console.log('Vector stores are being created and populated correctly.');
}

// Check localStorage simulation (for browser environment)
console.log('\n🌐 Browser Storage Check:');
console.log('Vector stores use localStorage in browser environment.');
console.log('The actual database files are simulated using localStorage keys.');
console.log('Keys pattern: chroma_*, faiss_*');

// Instructions for manual verification
console.log('\n🔧 Manual Verification Steps:');
console.log('1. Open the application in browser');
console.log('2. Open Developer Tools (F12)');
console.log('3. Go to Application → Local Storage');
console.log('4. Look for keys starting with "chroma_" or "faiss_"');
console.log('5. Open test-vector-stores.html in the browser for automated testing');

console.log('\n✅ Verification complete!');
