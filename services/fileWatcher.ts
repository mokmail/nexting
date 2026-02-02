import * as fs from 'fs';
import * as path from 'path';
import { EventEmitter } from 'events';
import { DocumentIndexer } from './documentIndexer';

export interface FileChangeEvent {
  type: 'added' | 'modified' | 'deleted' | 'moved';
  filePath: string;
  oldPath?: string;
  timestamp: Date;
}

export class FileWatcher extends EventEmitter {
  private watchers: Map<string, fs.FSWatcher> = new Map();
  private fileStates: Map<string, { mtime: Date; size: number }> = new Map();
  private indexer: DocumentIndexer;
  private watchInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor(
    private directories: string[] = [],
    private options: {
      recursive?: boolean;
      autoIndex?: boolean;
      autoEmbed?: boolean;
      debounceMs?: number;
      indexInterval?: number;
    } = {}
  ) {
    super();
    this.indexer = new DocumentIndexer('./data/documents');
    this.options = {
      recursive: true,
      autoIndex: true,
      autoEmbed: false,
      debounceMs: 1000,
      indexInterval: 5000,
      ...options
    };
  }

  /**
   * Start watching directories
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('File watcher is already running');
      return;
    }

    this.isRunning = true;
    console.log(`Starting file watcher for ${this.directories.length} directories`);

    // Initialize file states
    await this.initializeFileStates();

    // Set up native file system watchers
    for (const directory of this.directories) {
      if (fs.existsSync(directory)) {
        this.watchDirectory(directory);
      } else {
        console.warn(`Directory does not exist: ${directory}`);
      }
    }

    // Set up periodic polling as backup
    this.watchInterval = setInterval(() => {
      this.pollForChanges();
    }, this.options.indexInterval);

    this.emit('started');
  }

  /**
   * Stop watching directories
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    // Clear all watchers
    for (const [path, watcher] of this.watchers) {
      watcher.close();
    }
    this.watchers.clear();

    // Clear polling interval
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
      this.watchInterval = null;
    }

    this.fileStates.clear();
    this.emit('stopped');
    console.log('File watcher stopped');
  }

  /**
   * Add directory to watch list
   */
  addDirectory(directoryPath: string): void {
    if (!this.directories.includes(directoryPath)) {
      this.directories.push(directoryPath);
      
      if (this.isRunning && fs.existsSync(directoryPath)) {
        this.watchDirectory(directoryPath);
      }
    }
  }

  /**
   * Remove directory from watch list
   */
  removeDirectory(directoryPath: string): void {
    const index = this.directories.indexOf(directoryPath);
    if (index > -1) {
      this.directories.splice(index, 1);
      
      const watcher = this.watchers.get(directoryPath);
      if (watcher) {
        watcher.close();
        this.watchers.delete(directoryPath);
      }
    }
  }

  /**
   * Get current watch status
   */
  getStatus(): {
    isRunning: boolean;
    watchedDirectories: string[];
    trackedFiles: number;
  } {
    return {
      isRunning: this.isRunning,
      watchedDirectories: [...this.directories],
      trackedFiles: this.fileStates.size
    };
  }

  private async initializeFileStates(): Promise<void> {
    for (const directory of this.directories) {
      if (fs.existsSync(directory)) {
        await this.scanDirectory(directory);
      }
    }
  }

  private async scanDirectory(directoryPath: string): Promise<void> {
    const scan = async (dir: string) => {
      try {
        const items = fs.readdirSync(dir);
        
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = fs.statSync(fullPath);
          
          if (stat.isDirectory() && this.options.recursive) {
            await scan(fullPath);
          } else if (stat.isFile()) {
            const ext = path.extname(item).toLowerCase();
            const supportedExtensions = ['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf'];
            
            if (supportedExtensions.includes(ext)) {
              this.fileStates.set(fullPath, {
                mtime: stat.mtime,
                size: stat.size
              });
            }
          }
        }
      } catch (error) {
        console.error(`Error scanning directory ${dir}:`, error);
      }
    };

    await scan(directoryPath);
  }

  private watchDirectory(directoryPath: string): void {
    try {
      const watcher = fs.watch(directoryPath, { recursive: this.options.recursive }, (eventType, filename) => {
        if (!filename) return;

        const fullPath = path.join(directoryPath, filename);
        this.handleFileChange(eventType, fullPath);
      });

      watcher.on('error', (error) => {
        console.error(`Watcher error for ${directoryPath}:`, error);
        this.emit('error', { directory: directoryPath, error });
      });

      this.watchers.set(directoryPath, watcher);
      console.log(`Watching directory: ${directoryPath}`);
    } catch (error) {
      console.error(`Failed to watch directory ${directoryPath}:`, error);
    }
  }

  private handleFileChange(eventType: string, filePath: string): void {
    // Debounce rapid changes
    setTimeout(() => {
      this.processFileChange(eventType, filePath);
    }, this.options.debounceMs);
  }

  private async processFileChange(eventType: string, filePath: string): Promise<void> {
    try {
      if (!fs.existsSync(filePath)) {
        // File was deleted
        const previousState = this.fileStates.get(filePath);
        if (previousState) {
          this.fileStates.delete(filePath);
          const changeEvent: FileChangeEvent = {
            type: 'deleted',
            filePath,
            timestamp: new Date()
          };
          this.emit('change', changeEvent);
          
          if (this.options.autoIndex) {
            await this.handleFileDeleted(filePath);
          }
        }
        return;
      }

      const stat = fs.statSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const supportedExtensions = ['.txt', '.md', '.pdf', '.docx', '.doc', '.html', '.htm', '.json', '.csv', '.rtf'];
      
      if (!supportedExtensions.includes(ext)) {
        return;
      }

      const previousState = this.fileStates.get(filePath);
      const currentState = { mtime: stat.mtime, size: stat.size };

      if (!previousState) {
        // New file added
        this.fileStates.set(filePath, currentState);
        const changeEvent: FileChangeEvent = {
          type: 'added',
          filePath,
          timestamp: new Date()
        };
        this.emit('change', changeEvent);
        
        if (this.options.autoIndex) {
          await this.handleFileAdded(filePath);
        }
      } else if (previousState.mtime !== currentState.mtime || previousState.size !== currentState.size) {
        // File modified
        this.fileStates.set(filePath, currentState);
        const changeEvent: FileChangeEvent = {
          type: 'modified',
          filePath,
          timestamp: new Date()
        };
        this.emit('change', changeEvent);
        
        if (this.options.autoIndex) {
          await this.handleFileModified(filePath);
        }
      }
    } catch (error) {
      console.error(`Error processing file change for ${filePath}:`, error);
    }
  }

  private async pollForChanges(): Promise<void> {
    for (const directory of this.directories) {
      if (fs.existsSync(directory)) {
        await this.scanDirectory(directory);
      }
    }
  }

  private async handleFileAdded(filePath: string): Promise<void> {
    try {
      console.log(`New file detected: ${filePath}`);
      const result = await this.indexer.indexDocument(filePath);
      
      if (result.success && this.options.autoEmbed) {
        await this.indexer.embedDocument(filePath);
      }
      
      this.emit('fileProcessed', { type: 'added', filePath, result });
    } catch (error) {
      console.error(`Error processing added file ${filePath}:`, error);
      this.emit('error', { type: 'processing', filePath, error });
    }
  }

  private async handleFileModified(filePath: string): Promise<void> {
    try {
      console.log(`File modified: ${filePath}`);
      const result = await this.indexer.indexDocument(filePath);
      
      if (result.success && this.options.autoEmbed) {
        await this.indexer.embedDocument(filePath);
      }
      
      this.emit('fileProcessed', { type: 'modified', filePath, result });
    } catch (error) {
      console.error(`Error processing modified file ${filePath}:`, error);
      this.emit('error', { type: 'processing', filePath, error });
    }
  }

  private async handleFileDeleted(filePath: string): Promise<void> {
    try {
      console.log(`File deleted: ${filePath}`);
      // In a real implementation, you would remove the document from the database
      this.emit('fileProcessed', { type: 'deleted', filePath });
    } catch (error) {
      console.error(`Error processing deleted file ${filePath}:`, error);
      this.emit('error', { type: 'processing', filePath, error });
    }
  }
}

// Singleton instance for the application
export let fileWatcher: FileWatcher | null = null;

export function initializeFileWatcher(directories: string[], options?: any): FileWatcher {
  if (fileWatcher) {
    fileWatcher.stop();
  }
  
  fileWatcher = new FileWatcher(directories, options);
  return fileWatcher;
}

export function getFileWatcher(): FileWatcher | null {
  return fileWatcher;
}
