import { Silo, DataPackage } from '../types';
import { dbService } from './localDb';
import { createDuckDBVectorStore } from './duckDBVectorStore';

// Basic Embeddings interface to avoid import issues
interface Embeddings {
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

export class SiloManager {
  
  // Initialize with default Global silo
  async initializeGlobalSilo(): Promise<void> {
    const existingSilos = await dbService.getAllSilos();
    const globalSilo = existingSilos.find(s => s.id === 'global');
    
    if (!globalSilo) {
      const globalSilo: Silo = {
        id: 'global',
        name: 'Global',
        category: 'System',
        description: 'Default global silo - contains all data packages from all sources',
        color: '#6366f1',
        sources: ['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'],
        departments: ['all'],
        keywords: ['global', 'default', 'all'],
        isGlobal: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await dbService.saveSilo(globalSilo);
    }
  }

  // Create a new silo as a data container with DuckDB database
  async createSilo(siloData: Omit<Silo, 'id' | 'createdAt' | 'updatedAt'>): Promise<Silo> {
    // Validate required fields
    if (!siloData.name || siloData.name.trim().length === 0) {
      throw new Error('Silo name is required');
    }
    
    if (!siloData.description || siloData.description.trim().length === 0) {
      throw new Error('Silo description is required');
    }

      // Create DuckDB configuration
      const siloId = `silo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const duckDBConfig = {
        databasePath: `./vectorstores/duckdb/${siloId}.duckdb`,
        tableName: `silo_${siloId}_embeddings`,
        embeddingDimension: 768,
        isActive: true
      };

    const newSilo: Silo = {
      ...siloData,
      id: siloId,
      isGlobal: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      duckDBConfig
    };

    // Create DuckDB vector store for this silo
    try {
      const embeddings = new Embeddings({
        model: 'text-embedding-ada-002',
        apiKey: process.env.OPENAI_API_KEY
      });
      
      const vectorStore = createDuckDBVectorStore(embeddings, newSilo.id, newSilo.duckDBConfig);
      await vectorStore.save('Initialize silo database');
      
      console.log(`Created DuckDB database for silo ${newSilo.id}`);
    } catch (error) {
      console.warn(`Failed to create DuckDB database for silo ${newSilo.id}:`, error);
      // Continue without DuckDB if it fails
    }

    await dbService.saveSilo(newSilo);
    return newSilo;
  }

  // Update silo (only non-global silos can be updated)
  async updateSilo(id: string, updates: Partial<Silo>): Promise<Silo> {
    const existingSilo = await dbService.getSilo(id);
    
    if (!existingSilo) {
      throw new Error('Silo not found');
    }
    
    if (existingSilo.isGlobal) {
      throw new Error('Global silo cannot be modified');
    }

    const updatedSilo: Silo = {
      ...existingSilo,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    await dbService.saveSilo(updatedSilo);
    return updatedSilo;
  }

  // Delete silo and its data packages
  async deleteSilo(id: string): Promise<void> {
    const silo = await dbService.getSilo(id);
    
    if (!silo) {
      throw new Error('Silo not found');
    }
    
    if (silo.isGlobal) {
      throw new Error('Global silo cannot be deleted');
    }

    // Delete all data packages in the silo
    await dbService.deleteSiloDocuments(id);
    
    // Delete the silo itself
    await dbService.deleteSilo(id);
  }

  // Get silo by ID
  async getSilo(id: string): Promise<Silo | undefined> {
    return await dbService.getSilo(id);
  }

  // Get all silos
  async getAllSilos(): Promise<Silo[]> {
    return await dbService.getAllSilos();
  }

  // Get silos that user can access
  async getAccessibleSilos(userDepartment: string, userRole: string): Promise<Silo[]> {
    const allSilos = await this.getAllSilos();
    
    return allSilos.filter(silo => {
      // Global silo is always accessible
      if (silo.isGlobal) return true;
      
      // Admin can access all silos
      if (userRole === 'Admin') return true;
      
      // Check department access
      return silo.departments.includes(userDepartment) || silo.departments.includes('all');
    });
  }

  // Add data packages to silo
  async addDataPackagesToSilo(siloId: string, dataPackages: DataPackage[]): Promise<void> {
    const silo = await this.getSilo(siloId);
    
    if (!silo) {
      throw new Error('Silo not found');
    }

    // For now, convert data packages to documents and save them
    // In a full implementation, you'd have a separate data package store
    const documents = dataPackages.map(pkg => ({
      id: pkg.id,
      title: pkg.name,
      content: pkg.description,
      sourceType: pkg.sourceType,
      sourceUrl: pkg.sourceUrl || '',
      department: pkg.department,
      lastUpdated: pkg.updatedAt,
      siloId: siloId
    }));

    // Save documents to database
    await dbService.saveDocuments(documents);
  }

  // Get data packages in silo
  async getDataPackagesInSilo(siloId: string): Promise<DataPackage[]> {
    const silo = await this.getSilo(siloId);
    
    if (!silo) {
      throw new Error('Silo not found');
    }

    // Get all documents in the silo and convert to data packages
    const allDocs = await dbService.getAllDocuments();
    const siloDocs = allDocs.filter(doc => doc.siloId === siloId);
    
    // Convert documents to data packages
    return siloDocs.map(doc => ({
      id: doc.id,
      name: doc.title,
      description: doc.content,
      sourceType: doc.sourceType,
      sourceUrl: doc.sourceUrl,
      department: doc.department,
      keywords: [], // Extract from content or metadata in real implementation
      documentCount: 1,
      totalSize: `${doc.content.length} B`,
      createdAt: doc.lastUpdated,
      updatedAt: doc.lastUpdated,
      siloId: siloId,
      status: 'active' as const
    }));
  }

  // Get silo statistics
  async getSiloStats(siloId: string): Promise<{ 
    dataPackageCount: number; 
    documentCount: number; 
    totalSize: string; 
    sourceTypeDistribution: Record<string, number>;
    departmentDistribution: Record<string, number>;
  }> {
    const allDocs = await dbService.getAllDocuments();
    const siloDocs = allDocs.filter(doc => doc.siloId === siloId);
    
    // Calculate distributions
    const sourceTypeDistribution: Record<string, number> = {};
    const departmentDistribution: Record<string, number> = {};
    
    siloDocs.forEach(doc => {
      sourceTypeDistribution[doc.sourceType] = (sourceTypeDistribution[doc.sourceType] || 0) + 1;
      departmentDistribution[doc.department] = (departmentDistribution[doc.department] || 0) + 1;
    });
    
    const totalSize = siloDocs.reduce((acc, doc) => acc + doc.content.length, 0);
    
    return {
      dataPackageCount: siloDocs.length,
      documentCount: siloDocs.length,
      totalSize: totalSize > 1024 * 1024 ? `${(totalSize / (1024 * 1024)).toFixed(2)}MB` : `${(totalSize / 1024).toFixed(1)}KB`,
      sourceTypeDistribution,
      departmentDistribution
    };
  }

  // Validate silo configuration
  validateSiloConfig(silo: Partial<Silo>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!silo.name || silo.name.trim().length === 0) {
      errors.push('Silo name is required');
    }

    if (!silo.description || silo.description.trim().length === 0) {
      errors.push('Silo description is required');
    }

    if (!silo.category || silo.category.trim().length === 0) {
      errors.push('Silo category is required');
    }

    if (!silo.sources || silo.sources.length === 0) {
      errors.push('At least one data source is required');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

export const siloManager = new SiloManager();
