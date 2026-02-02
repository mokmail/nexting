# Vector Store Database Storage Guide

## 📍 Where Are the Database Files?

### **Browser Environment (Current Implementation)**
The vector stores use **browser localStorage** for persistence, not actual files on disk.

**Storage Location:** Browser → Developer Tools → Application → Local Storage

**Key Patterns:**
- ChromaDB: `chroma_collection_./data/vectorstores/chroma`
- FAISS: `faiss_index_./data/vectorstores/faiss`, `faiss_docs_./data/vectorstores/faiss`

### **Why No Files in Directory?**

The `data/vectorstores/chroma/` directory is empty because:
1. **Browser Security**: Browsers don't allow direct file system access
2. **LocalStorage Storage**: Data is stored in browser's localStorage
3. **Path as Identifier**: The path is used as a key identifier in localStorage

## 🔍 How to See Your Database Data

### **Method 1: Browser Developer Tools**
1. Open your application in browser
2. Press `F12` to open Developer Tools
3. Go to **Application** tab
4. Click **Local Storage** in the left sidebar
5. Look for keys starting with:
   - `chroma_collection_./data/vectorstores/chroma`
   - `faiss_index_./data/vectorstores/faiss`
   - `faiss_docs_./data/vectorstores/faiss`

### **Method 2: Test Page**
Open `test-vector-stores.html` in your browser:
1. Click "Test ChromaDB" or "Test FAISS"
2. Click "Check ChromaDB Files" or "Check FAISS Files"
3. Click "Check LocalStorage"
4. You'll see the actual database data

### **Method 3: Console Check**
Open browser console and run:
```javascript
// Check ChromaDB data
Object.keys(localStorage).filter(key => key.includes('chroma'))

// Check FAISS data  
Object.keys(localStorage).filter(key => key.includes('faiss'))

// View specific data
JSON.parse(localStorage.getItem('chroma_collection_./data/vectorstores/chroma'))
```

## 🗂️ What Gets Stored

### **ChromaDB Data Structure:**
```json
{
  "id": "default_collection",
  "name": "default_collection", 
  "documents": [
    {
      "id": "doc_123",
      "content": "Document text content...",
      "metadata": {
        "title": "Document Title",
        "sourceType": "PDF",
        "department": "Engineering"
      }
    }
  ],
  "embeddings": [
    {
      "id": "doc_123",
      "values": [0.1, 0.2, 0.3, ...]
    }
  ],
  "metadatas": [...]
}
```

### **FAISS Data Structure:**
```json
{
  "embeddings": [
    [0.1, 0.2, 0.3, ...], // Vector 1
    [0.4, 0.5, 0.6, ...], // Vector 2
    ...
  ],
  "documentIds": ["doc_123", "doc_456", ...]
}
```

## 🚀 How to Create Database Files

### **Option 1: Server-Side Implementation (Advanced)**
To create actual files on disk, you would need:
1. Node.js server with file system access
2. ChromaDB server running locally
3. HTTP API to communicate with ChromaDB
4. Update vector store implementations to use HTTP calls

### **Option 2: Electron App (Recommended)**
Package as Electron app to get file system access:
1. Keep current localStorage implementation
2. Add file system API calls
3. Save data to actual files in `data/vectorstores/`
4. Load from files on startup

### **Option 3: WebAssembly + IndexedDB (Current)**
Current approach is optimized for browser:
1. ✅ Works in any browser
2. ✅ No server required
3. ✅ Data persists across sessions
4. ✅ Fast performance

## ✅ Verification

### **Check if Data is Being Created:**
1. Create a vector store in AI Engine
2. Create a silo with that vector store
3. Index some documents
4. Check localStorage - you'll see the data!

### **Expected Behavior:**
- ✅ Data stored in browser localStorage
- ✅ Persists across browser sessions
- ✅ Fast search and retrieval
- ✅ No server required

## 📊 Current Status

**✅ Working:** Vector stores are creating and storing data in localStorage  
**❌ Missing:** Actual files on disk (by design for browser security)

**The empty directories are expected - the real data is in your browser!**
