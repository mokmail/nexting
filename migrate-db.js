// Database migration script to clear old IndexedDB and force fresh creation
const deleteDB = (dbName) => {
  return new Promise((resolve, reject) => {
    const deleteRequest = indexedDB.deleteDatabase(dbName);
    
    deleteRequest.onsuccess = () => {
      console.log(`Successfully deleted database: ${dbName}`);
      resolve();
    };
    
    deleteRequest.onerror = () => {
      console.error(`Failed to delete database: ${dbName}`);
      reject(deleteRequest.error);
    };
    
    deleteRequest.onblocked = () => {
      console.warn(`Database deletion blocked: ${dbName}. Please close all tabs using this database.`);
    };
  });
};

// Clear the old database
deleteDB('NexusKnowledgeDB')
  .then(() => {
    console.log('Database migration completed. Refresh the page to create the new database schema.');
  })
  .catch(error => {
    console.error('Migration failed:', error);
  });
