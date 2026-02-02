-- Initialize PostgreSQL database for the knowledge system

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create silos table
CREATE TABLE IF NOT EXISTS silos (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(255) NOT NULL,
    description TEXT,
    color VARCHAR(7) DEFAULT '#000000',
    sources TEXT[],
    departments TEXT[],
    keywords TEXT[],
    is_global BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    data_package_count INTEGER DEFAULT 0,
    total_documents INTEGER DEFAULT 0,
    total_size VARCHAR(50) DEFAULT '0MB',
    last_updated TIMESTAMP WITH TIME ZONE,
    source_type_distribution JSONB DEFAULT '{}',
    department_distribution JSONB DEFAULT '{}',
    duckdb_config JSONB,
    vector_store_config JSONB,
    vector_store_id VARCHAR(255),
    embedding_model VARCHAR(255),
    embedding_dimensions INTEGER
);

-- Create documents table
CREATE TABLE IF NOT EXISTS documents (
    id VARCHAR(255) PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    source_type VARCHAR(100) NOT NULL,
    source_url TEXT,
    department VARCHAR(100),
    silo_id VARCHAR(255) REFERENCES silos(id) ON DELETE CASCADE,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    embedding FLOAT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create data_packages table
CREATE TABLE IF NOT EXISTS data_packages (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    source_type VARCHAR(100) NOT NULL,
    source_url TEXT,
    department VARCHAR(100),
    keywords TEXT[],
    document_count INTEGER DEFAULT 1,
    total_size VARCHAR(50) DEFAULT '0B',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    silo_id VARCHAR(255) REFERENCES silos(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'active',
    metadata JSONB DEFAULT '{}'
);

-- Create indexing_jobs table
CREATE TABLE IF NOT EXISTS indexing_jobs (
    id VARCHAR(255) PRIMARY KEY,
    source_type VARCHAR(100) NOT NULL,
    step VARCHAR(50) DEFAULT 'Idle',
    progress INTEGER DEFAULT 0,
    message TEXT,
    stats JSONB,
    start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create configs table
CREATE TABLE IF NOT EXISTS configs (
    source_type VARCHAR(100) PRIMARY KEY,
    endpoint TEXT,
    auth_token TEXT,
    sync_frequency VARCHAR(20) DEFAULT 'daily',
    indexing_depth INTEGER DEFAULT 3,
    is_embedding_enabled BOOLEAN DEFAULT true,
    github_owner VARCHAR(255),
    github_repos TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create global_config table
CREATE TABLE IF NOT EXISTS global_config (
    id INTEGER PRIMARY KEY DEFAULT 1,
    embedding_model VARCHAR(255) DEFAULT 'text-embedding-ada-002',
    embedding_dimensions INTEGER DEFAULT 1536,
    vector_store_config JSONB,
    ai_provider VARCHAR(50) DEFAULT 'openai',
    ai_endpoint TEXT,
    ai_model VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert default global config
INSERT INTO global_config (id, embedding_model, embedding_dimensions, ai_provider)
VALUES (1, 'text-embedding-ada-002', 1536, 'openai')
ON CONFLICT (id) DO NOTHING;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_documents_silo_id ON documents(silo_id);
CREATE INDEX IF NOT EXISTS idx_documents_source_type ON documents(source_type);
CREATE INDEX IF NOT EXISTS idx_documents_last_updated ON documents(last_updated);
CREATE INDEX IF NOT EXISTS idx_data_packages_silo_id ON data_packages(silo_id);
CREATE INDEX IF NOT EXISTS idx_data_packages_status ON data_packages(status);

-- Insert default admin user (password: admin123)
INSERT INTO users (username, email, password_hash, role)
VALUES ('admin', 'admin@example.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6ukx.L5Yp', 'admin')
ON CONFLICT (username) DO NOTHING;

-- Create default silos
INSERT INTO silos (id, name, category, description, color, sources, departments, keywords, is_global)
VALUES 
    ('global', 'Global', 'System', 'Default global silo - contains all data packages from all sources', '#6366f1', 
     ARRAY['SharePoint', 'Confluence', 'GitHub', 'Slack', 'InternalWiki', 'PDF', 'LocalFiles'], 
     ARRAY['all'], 
     ARRAY['global', 'default', 'all'], 
     true)
ON CONFLICT (id) DO NOTHING;
