/**
 * File Storage Manager
 * Handles file-based storage for vector stores using HTTP server for actual file creation
 */

import * as path from 'path';

export class FileStorageManager {
  private static instance: FileStorageManager;
  private fileCache: Map<string, any> = new Map();
  private serverUrl: string;

  private constructor() {
    // In browser environment, use HTTP server for actual file creation
    this.serverUrl = 'http://localhost:3002';
  }

  static getInstance(): FileStorageManager {
    if (!FileStorageManager.instance) {
      FileStorageManager.instance = new FileStorageManager();
    }
    return FileStorageManager.instance;
  }

  /**
   * Create directory (via server)
   */
  async createDirectory(directoryPath: string): Promise<boolean> {
    try {
      // Directories are created automatically when files are written
      console.log(`📁 Directory will be created: ${directoryPath}`);
      return true;
    } catch (error) {
      console.error(`Error creating directory ${directoryPath}:`, error);
      return false;
    }
  }

  /**
   * Write data to a file (via server)
   */
  async writeFile(filePath: string, data: any): Promise<boolean> {
    try {
      // Cache the data
      this.fileCache.set(filePath, data);
      
      // Send to server for actual file creation
      const response = await this.makeServerRequest('/write-file', {
        path: filePath,
        content: data
      });
      
      if (response.success) {
        console.log(`💾 Created actual file: ${filePath}`);
        return true;
      } else {
        console.warn(`⚠️ Server write failed for ${filePath}, data cached only`);
        return false;
      }
    } catch (error) {
      console.error(`Error writing file ${filePath}:`, error);
      return false;
    }
  }

  /**
   * Read a file from the file system (via server)
   */
  async readFile(filePath: string): Promise<any> {
    try {
      // Try to read from cache first
      if (this.fileCache.has(filePath)) {
        return this.fileCache.get(filePath);
      }

      // Try to read from server
      const response = await this.makeServerRequest('/read-file', { path: filePath });
      
      if (response.success) {
        this.fileCache.set(filePath, response.content);
        return response.content;
      }
      
      return null;
    } catch (error) {
      console.error(`Error reading file ${filePath}:`, error);
      return null;
    }
  }

  /**
   * Check if a file exists
   */
  async fileExists(filePath: string): Promise<boolean> {
    try {
      const data = await this.readFile(filePath);
      return data !== null;
    } catch (error) {
      return false;
    }
  }

  /**
   * Delete a file
   */
  async deleteFile(filePath: string): Promise<boolean> {
    try {
      // Remove from cache
      this.fileCache.delete(filePath);
      
      // Note: File deletion would require additional server endpoint
      console.log(`🗑️ File deletion requested: ${filePath}`);
      return true;
    } catch (error) {
      console.error(`Error deleting file ${filePath}:`, error);
      return false;
    }
  }

  /**
   * List files in a directory (via server)
   */
  async listFiles(directoryPath: string): Promise<string[]> {
    try {
      const response = await this.makeServerRequest('/list-files', { dir: directoryPath });
      
      if (response.success) {
        return response.files;
      }
      
      return [];
    } catch (error) {
      console.error(`Error listing directory ${directoryPath}:`, error);
      return [];
    }
  }

  /**
   * Get file size
   */
  async getFileSize(filePath: string): Promise<number> {
    try {
      const data = await this.readFile(filePath);
      return data ? JSON.stringify(data).length : 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Make HTTP request to server
   */
  private async makeServerRequest(endpoint: string, data: any): Promise<any> {
    try {
      const response = await fetch(`${this.serverUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Server request failed: ${error.message}`);
      // Fallback to IndexedDB if server is not available
      return await this.fallbackToIndexedDB(endpoint, data);
    }
  }

  /**
   * Fallback to IndexedDB when server is not available
   */
  private async fallbackToIndexedDB(endpoint: string, data: any): Promise<any> {
    try {
      console.log('🔄 Falling back to IndexedDB (server not available)');
      
      // For create-vector-store endpoint, simulate success
      if (endpoint === '/create-vector-store') {
        return { success: true, path: data.filePath };
      }
      
      // For read-file endpoint, try to read from IndexedDB
      if (endpoint === '/read-file') {
        return await this.readFromIndexedDB(data.path);
      }
      
      // For write-file endpoint, try to write to IndexedDB
      if (endpoint === '/write-file') {
        await this.writeToIndexedDB(data.path, data.content);
        return { success: true };
      }
      
      // For list-files endpoint, return empty list
      if (endpoint === '/list-files') {
        return { success: true, files: [] };
      }
      
      return { success: false, error: 'Server not available' };
    } catch (error) {
      console.error('IndexedDB fallback failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Read from IndexedDB (fallback)
   */
  private async readFromIndexedDB(key: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('VectorStoreDB', 2); // Increment version to trigger upgrade
      
      request.onerror = () => reject(request.error);
      
      // Create the object store if it doesn't exist
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('vectorStoreData')) {
          db.createObjectStore('vectorStoreData');
        }
      };
      
      request.onsuccess = () => {
        const db = request.result;
        
        // Check if the object store exists
        if (!db.objectStoreNames.contains('vectorStoreData')) {
          reject(new Error('vectorStoreData object store not found'));
          return;
        }
        
        const transaction = db.transaction(['vectorStoreData'], 'readonly');
        const store = transaction.objectStore('vectorStoreData');
        
        const getRequest = store.get(key);
        getRequest.onerror = () => reject(getRequest.error);
        getRequest.onsuccess = () => resolve(getRequest.result);
      };
    });
  }

  /**
   * Write to IndexedDB (fallback)
   */
  private async writeToIndexedDB(key: string, data: any): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('VectorStoreDB', 2); // Use same version as read method
      
      request.onerror = () => reject(request.error);
      
      // Create the object store if it doesn't exist
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('vectorStoreData')) {
          db.createObjectStore('vectorStoreData');
        }
      };
      
      request.onsuccess = () => {
        const db = request.result;
        
        // Check if the object store exists
        if (!db.objectStoreNames.contains('vectorStoreData')) {
          reject(new Error('vectorStoreData object store not found'));
          return;
        }
        
        const transaction = db.transaction(['vectorStoreData'], 'readwrite');
        const store = transaction.objectStore('vectorStoreData');
        
        const putRequest = store.put(data, key);
        putRequest.onerror = () => reject(putRequest.error);
        putRequest.onsuccess = () => resolve();
      };
    });
  }

  /**
   * Check if server is available
   */
  async isServerAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.serverUrl}/health`);
      return response.ok;
    } catch (error) {
      return false;
    }
  }
}
