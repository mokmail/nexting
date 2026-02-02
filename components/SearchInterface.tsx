import React, { useState, useEffect, useMemo } from 'react';
import { SearchResult, SourceType, UserProfile, Document, Silo, SearchAnalytic } from '../types';
import { AIService } from '../services/aiService';
import { dbService } from '../services/localDb';
import { useAITheme } from '../hooks/useAITheme';
import { SOURCE_ICONS } from '../constants';

interface SearchInterfaceProps {
  enabledSources: SourceType[];
  user: UserProfile;
  onUserUpdate?: (user: UserProfile) => void;
  useAISearch: boolean;
  setUseAISearch: (useAISearch: boolean) => void;
}

export const SearchInterface: React.FC<SearchInterfaceProps> = ({ enabledSources, user, onUserUpdate, useAISearch, setUseAISearch }) => {
  // Apply AI theme when AI search is enabled
  useAITheme(useAISearch);
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dbCount, setDbCount] = useState(0);
  const [silos, setSilos] = useState<Silo[]>([]);
  const [embeddingStatus, setEmbeddingStatus] = useState<{ total: number; embedded: number; readyForRAG: boolean }>({ total: 0, embedded: 0, readyForRAG: false });
  
  const [selectedSilos, setSelectedSilos] = useState<string[]>([]);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagReport, setDiagReport] = useState<any | null>(null);

  // Utility function to highlight search terms in text
  const highlightText = (text: string, searchQuery: string) => {
    if (!searchQuery.trim()) return text;
    
    const searchTerms = searchQuery.toLowerCase().split(/\s+/).filter(term => term.length > 1);
    let highlightedText = text;
    
    searchTerms.forEach(term => {
      const regex = new RegExp(`(${term})`, 'gi');
      highlightedText = highlightedText.replace(regex, '<mark class="bg-yellow-200 text-yellow-900 px-1 rounded">$1</mark>');
    });
    
    return highlightedText;
  };

  // Get file URL based on source type
  const getFileUrl = (document: Document) => {
    switch (document.sourceType) {
      case 'GitHub':
        return document.sourceUrl;
      case 'SharePoint':
      case 'Confluence':
        return document.sourceUrl;
      case 'LocalFiles':
        return `file://${document.sourceUrl}`;
      case 'PDF':
        return document.sourceUrl;
      default:
        return document.sourceUrl || '#';
    }
  };

  // Vector similarity search using cosine similarity
  const vectorSimilaritySearch = async (queryEmbedding: number[], documents: Document[], topK: number = 15): Promise<Document[]> => {
    const docsWithEmbeddings = documents.filter(doc => doc.embedding && doc.embedding.length > 0);
    
    if (docsWithEmbeddings.length === 0) {
      console.log('No documents with embeddings found, falling back to keyword search');
      return documents.slice(0, topK);
    }

    // Calculate cosine similarity between query embedding and document embeddings
    const similarities = docsWithEmbeddings.map(doc => {
      if (!doc.embedding || doc.embedding.length === 0) {
        return { doc, similarity: 0 };
      }

      // Cosine similarity calculation
      let dotProduct = 0;
      let normA = 0;
      let normB = 0;

      for (let i = 0; i < Math.min(queryEmbedding.length, doc.embedding.length); i++) {
        dotProduct += queryEmbedding[i] * doc.embedding[i];
        normA += queryEmbedding[i] * queryEmbedding[i];
        normB += doc.embedding[i] * doc.embedding[i];
      }

      normA = Math.sqrt(normA);
      normB = Math.sqrt(normB);

      const similarity = normA === 0 || normB === 0 ? 0 : dotProduct / (normA * normB);
      
      return { doc, similarity };
    });

    // Sort by similarity score (descending) and take topK
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK)
      .map(item => item.doc);
  };

  // Generate query embedding for vector search
  const generateQueryEmbedding = async (query: string): Promise<number[]> => {
    try {
      if (AIService.isLocalProvider(user.preferences.aiProvider) && user.preferences.embeddingModel !== 'text-embedding-004') {
        // Use proxy endpoint for embedding generation based on assigned AI provider
        let proxyEndpoint = '';
        
        if (user.preferences.aiProvider === 'openwebui') {
          // Use OpenWebUI for embeddings (respect assigned provider)
          proxyEndpoint = '/api/openwebui/api/embeddings';
        } else if (user.preferences.aiProvider === 'ollama') {
          // Use Ollama for embeddings
          proxyEndpoint = '/api/ollama/api/embeddings';
        } else if (user.preferences.aiProvider === 'anthropic') {
          // Anthropic doesn't have embeddings, fallback to OpenAI compatible
          proxyEndpoint = '/api/openai/v1/embeddings';
        } else if (user.preferences.aiProvider === 'openai') {
          // Use OpenAI embeddings
          proxyEndpoint = '/api/openai/v1/embeddings';
        } else {
          // Fallback to direct endpoint for other providers
          proxyEndpoint = `${user.preferences.aiEndpoint}/api/embeddings`;
        }
        
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        
        // Add API key for OpenWebUI (only if using OpenWebUI endpoint directly)
        if (user.preferences.aiProvider === 'openwebui' && proxyEndpoint.includes('openwebui')) {
          const apiKey = localStorage.getItem('userPreferences') ? 
            JSON.parse(localStorage.getItem('userPreferences') || '{}').openWebUiApiKey : 
            null;
          if (apiKey) {
            headers['Authorization'] = `Bearer ${apiKey}`;
          }
        }
        
        const response = await fetch(proxyEndpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: user.preferences.embeddingModel,
            prompt: query
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          return data.embedding;
        } else {
          console.warn(`Embedding API responded with ${response.status}: ${response.statusText}`);
          
          // Smart fallback: If assigned provider fails, try Ollama as fallback
          if (user.preferences.aiProvider !== 'ollama') {
            console.log(`Assigned provider (${user.preferences.aiProvider}) failed, trying Ollama fallback...`);
            try {
              const ollamaResponse = await fetch('/api/ollama/api/embeddings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: user.preferences.embeddingModel,
                  prompt: query
                })
              });
              
              if (ollamaResponse.ok) {
                const ollamaData = await ollamaResponse.json();
                console.log('✅ Ollama fallback successful');
                return ollamaData.embedding;
              } else {
                console.warn(`Ollama fallback also failed: ${ollamaResponse.status}`);
              }
            } catch (fallbackError) {
              console.warn(`Ollama fallback error:`, fallbackError);
            }
          }
        }
      }
      
      // Fallback to mock embedding
      return Array(768).fill(0).map(() => (Math.random() * 2) - 1);
    } catch (error) {
      console.warn('Failed to generate query embedding:', error);
      return Array(768).fill(0).map(() => (Math.random() * 2) - 1);
    }
  };

  const updateData = async () => {
    try {
      const [docs, siloData] = await Promise.all([
        dbService.getAllDocuments(),
        dbService.getAllSilos()
      ]);
      setDbCount(docs.length);
      setSilos(siloData);
      
      // Check embedding status
      const docsWithEmbeddings = docs.filter(doc => doc.embedding && doc.embedding.length > 0);
      const status = {
        total: docs.length,
        embedded: docsWithEmbeddings.length,
        readyForRAG: docsWithEmbeddings.length > 0
      };
      
      setEmbeddingStatus(status);
      console.log('Embedding Status:', status);
    } catch (e) { console.error(e); }
  };

  // Get embedding status for display
  const getEmbeddingStatus = () => {
    if (embeddingStatus.total === 0) {
      return { 
        status: 'no-docs', 
        message: 'No documents', 
        color: 'text-slate-400',
        bgColor: 'bg-slate-100',
        detail: 'Upload documents first'
      };
    }
    
    if (embeddingStatus.readyForRAG) {
      return { 
        status: 'ready', 
        message: 'RAG Ready', 
        color: 'text-green-600',
        bgColor: 'bg-green-50',
        detail: `${embeddingStatus.embedded}/${embeddingStatus.total} embedded`
      };
    } else {
      return { 
        status: 'needs-embedding', 
        message: 'Needs Embedding', 
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-50',
        detail: `${embeddingStatus.embedded}/${embeddingStatus.total} embedded`
      };
    }
  };

  useEffect(() => {
    updateData();
    const interval = setInterval(updateData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setError(null);
    setResult(null);
    
    try {
      const allDocs = await dbService.getAllDocuments();
      
      // Debug information
      console.log('Total documents in DB:', allDocs.length);
      console.log('Enabled sources:', enabledSources);
      console.log('User department:', user.department);
      console.log('User role:', user.role);
      console.log('Selected silos:', selectedSilos);
      console.log('Search terms:', query.toLowerCase().split(/\s+/).filter(t => t.length > 1));
      
      let activeDocs = allDocs.filter(doc => {
        const hasAccess = user.role !== 'User' || doc.department === user.department;
        const sourceEnabled = enabledSources.includes(doc.sourceType);
        return hasAccess && sourceEnabled;
      });
      
      console.log('Documents after access/source filtering:', activeDocs.length);
      
      if (selectedSilos.length > 0) {
        activeDocs = activeDocs.filter(doc => selectedSilos.includes(doc.siloId));
        console.log('Documents after silo filtering:', activeDocs.length);
      }
      
      // Enhanced search strategy with silo-aware filtering
      let relevantDocs: Document[] = [];
      let searchMethod = 'keyword';
      
      // Filter by silo first to ensure proper isolation
      let siloFilteredDocs = activeDocs;
      if (selectedSilos.length > 0) {
        siloFilteredDocs = activeDocs.filter(doc => selectedSilos.includes(doc.siloId));
        console.log(`Filtered to silos "${selectedSilos.join(', ')}": ${siloFilteredDocs.length} documents`);
      }
      
      // Check if we have embedded documents for AI search
      const docsWithEmbeddings = siloFilteredDocs.filter(doc => doc.embedding && doc.embedding.length > 0);
      const hasEmbeddedDocs = docsWithEmbeddings.length > 0;
      
      if (useAISearch && user.preferences.aiModel && hasEmbeddedDocs) {
        // AI-powered search with vector similarity
        searchMethod = 'vector';
        try {
          console.log('Performing AI-powered vector search...');
          const queryEmbedding = await generateQueryEmbedding(query);
          
          // Only search within embedded documents
          relevantDocs = await vectorSimilaritySearch(queryEmbedding, docsWithEmbeddings, 15);
          console.log(`AI vector search found ${relevantDocs.length} relevant documents`);
          
          // If vector search returns too few results, supplement with keyword search within the same silo
          if (relevantDocs.length < 5) {
            console.log('AI search returned limited results, supplementing with keyword search...');
            const searchTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);
            const keywordDocs = siloFilteredDocs.filter(doc => {
              const text = (doc.title + ' ' + doc.content).toLowerCase();
              return searchTerms.some(term => text.includes(term));
            });
            
            // Merge results, avoiding duplicates
            const existingIds = new Set(relevantDocs.map(doc => doc.id));
            const additionalDocs = keywordDocs.filter(doc => !existingIds.has(doc.id));
            relevantDocs = [...relevantDocs, ...additionalDocs.slice(0, 15 - relevantDocs.length)];
            searchMethod = 'hybrid';
          }
        } catch (vectorError) {
          console.warn('AI vector search failed, falling back to keyword search:', vectorError);
          searchMethod = 'keyword-fallback';
        }
      }
      
      // Always perform keyword search as baseline or fallback
      if (relevantDocs.length === 0) {
        const searchTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);
        relevantDocs = siloFilteredDocs.filter(doc => {
          const text = (doc.title + ' ' + doc.content).toLowerCase();
          return searchTerms.some(term => text.includes(term));
        }).slice(0, 15);
        
        if (searchMethod === 'keyword') {
          console.log('Performing basic keyword search');
        }
      }

      console.log(`Final search results (${searchMethod}):`, relevantDocs.length, 'documents from silos:', selectedSilos.length > 0 ? selectedSilos.join(', ') : 'All');

      if (relevantDocs.length === 0) {
        // Provide more helpful error message
        let errorMessage = "No indexed knowledge matches these filters.";
        
        if (allDocs.length === 0) {
          errorMessage = "No documents are indexed. Please upload and index some documents first.";
        } else if (activeDocs.length === 0) {
          errorMessage = `No accessible documents found. You have access to ${user.department} department and enabled sources: ${enabledSources.join(', ')}.`;
        } else {
          const searchTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);
          if (searchTerms.length === 0) {
            errorMessage = "Search query too short. Please use at least 2 characters.";
          } else {
            errorMessage = `No documents match your search terms. Try different keywords or check your filters. Found ${activeDocs.length} accessible documents (${searchMethod} search).`;
          }
        }
        
        throw new Error(errorMessage);
      }

      let searchResponse;

      if (useAISearch && user.preferences.aiModel) {
        // Use AI-powered search
        searchResponse = await AIService.performSearch(query, relevantDocs, user);
        
        const analytic: SearchAnalytic = {
          id: `sa_${Date.now()}`,
          query,
          timestamp: new Date().toISOString(),
          sourcesUsed: Array.from(new Set(searchResponse.citations.map(c => c.document.sourceType))),
          resultCount: searchResponse.citations.length,
          isSuccessful: true,
          siloId: selectedSilos.length > 0 ? selectedSilos[0] : undefined
        };
        await dbService.saveAnalytic(analytic);
      } else {
        // Basic semantic search - return documents as-is
        const searchMethodDescription = searchMethod === 'vector' ? 'vector similarity' : 
                                       searchMethod === 'hybrid' ? 'vector + keyword hybrid' : 'keyword matching';
        
        searchResponse = {
          answer: `Found ${relevantDocs.length} relevant documents matching your query using ${searchMethodDescription} search.`,
          citations: relevantDocs.map(doc => ({
            documentId: doc.id,
            snippet: doc.content.substring(0, 200) + '...',
            document: doc
          })),
          suggestedFollowUps: [
            "Try more specific keywords",
            "Search in a different silo",
            "Use AI search for better results"
          ],
          provider: 'semantic' as any,
          model: searchMethod
        };
      }

      setResult(searchResponse);
    } catch (err: any) {
      console.error('Search error:', err);
      
      // If no documents found, try to show what's available
      if (err.message.includes('No indexed knowledge') || err.message.includes('No documents match')) {
        try {
          const allDocs = await dbService.getAllDocuments();
          const activeDocs = allDocs.filter(doc => {
            const hasAccess = user.role !== 'User' || doc.department === user.department;
            const sourceEnabled = enabledSources.includes(doc.sourceType);
            return hasAccess && sourceEnabled;
          });
          
          if (activeDocs.length > 0) {
            // Show available documents as fallback
            setResult({
              answer: `No exact matches found for "${query}", but here are some available documents you can explore:`,
              citations: activeDocs.slice(0, 5).map(doc => ({
                documentId: doc.id,
                snippet: doc.content.substring(0, 150) + '...',
                document: doc
              })),
              suggestedFollowUps: [
                "Try different search terms",
                "Browse available documents",
                "Upload more relevant documents"
              ],
              provider: 'fallback' as any,
              model: 'available_docs'
            });
          } else {
            setError(err.message);
          }
        } catch (fallbackError) {
          setError(err.message);
        }
      } else {
        setError(err.message);
      }
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <>
      <style>{`
        @keyframes pulse-slow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }
        @keyframes ai-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(99, 102, 241, 0.3); }
          50% { box-shadow: 0 0 40px rgba(99, 102, 241, 0.6); }
        }
        @keyframes neural-pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.05); opacity: 0.9; }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-pulse-slow {
          animation: pulse-slow 3s ease-in-out infinite;
        }
        .ai-glow:hover {
          animation: ai-glow 2s ease-in-out infinite;
        }
        .neural-pulse {
          animation: neural-pulse 2s ease-in-out infinite;
        }
      `}</style>
      <div className="max-w-5xl mx-auto space-y-12 animate-in fade-in slide-in-from-bottom-6 duration-1000">
      <div className="text-center space-y-4 pt-10">
        <h2 className="text-5xl lg:text-7xl font-black tracking-tight uppercase">
          <span className={useAISearch ? 'bg-gradient-to-r from-purple-600 via-pink-500 to-blue-500 bg-clip-text text-transparent animate-pulse' : 'text-slate-900'}>
            CIO
          </span>{' '}
          <span className="text-brand">HUB</span>
        </h2>
        
        {/* Embedding Status Indicator */}
        <div className={`flex justify-center items-center gap-4 transition-all duration-500 ease-in-out ${
          useAISearch ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none absolute'
        }`}>
          <p className="text-slate-500 font-medium text-lg lg:text-xl">
            Querying <span className="text-slate-900 font-bold">{dbCount}</span> assets with <span className="text-brand font-bold uppercase">{user.preferences.aiProvider}</span>.
          </p>
            
            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${getEmbeddingStatus().bgColor} ${getEmbeddingStatus().color} border-current/20`}>
            {getEmbeddingStatus().status === 'ready' && (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {getEmbeddingStatus().status === 'needs-embedding' && (
              <svg className="w-4 h-4 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            )}
            {getEmbeddingStatus().status === 'no-docs' && (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            )}
            <div className="text-left">
              <div className="text-xs font-bold">{getEmbeddingStatus().message}</div>
              <div className="text-[10px] opacity-75">{getEmbeddingStatus().detail}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative group max-w-4xl mx-auto">
        <div className="absolute -inset-1 bg-brand rounded-2xl opacity-5 group-hover:opacity-10 transition duration-1000"></div>
        <form onSubmit={handleSearch} className={`relative flex items-center rounded-xl p-3 shadow-xl transition-all duration-500 ease-in-out ${useAISearch ? 'ai-search-container' : 'bg-white'}`}>
          <div className={`pl-6 transition-all duration-500 ease-in-out ${useAISearch ? 'ai-icon' : 'text-slate-400'}`}>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input 
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`${useAISearch ? `AI-powered search` : `Basic search`} - ${user.preferences.aiProvider.toUpperCase()} ${user.preferences.aiModel ? `(${user.preferences.aiModel})` : ''}`}
            className={`flex-1 bg-transparent border-none py-6 px-6 focus:ring-0 outline-none text-xl font-medium transition-all duration-500 ease-in-out ${useAISearch ? 'ai-input' : 'text-slate-800 placeholder:text-slate-300'}`}
          />
          <div className="flex items-center gap-3">
            <button 
              disabled={isSearching}
              type="submit"
              className={`px-8 py-5 rounded-lg font-black shadow-md transition-all flex items-center gap-3 relative overflow-hidden ${
                useAISearch 
                  ? 'ai-button ai-glow neural-pulse' 
                  : 'bg-brand text-white hover:brightness-110 active:scale-95'
              } ${isSearching ? 'animate-pulse' : ''}`}
            >
              {isSearching ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>{useAISearch ? 'AI Thinking...' : 'Searching...'}</span>
                </>
              ) : (
                <>
                  {useAISearch ? (
                    <>
                      {/* Neural Network Background */}
                      <div className="absolute inset-0 opacity-20">
                        <svg className="w-full h-full" viewBox="0 0 100 100">
                          <circle cx="20" cy="20" r="2" fill="white" className="animate-pulse"/>
                          <circle cx="80" cy="20" r="2" fill="white" className="animate-pulse" style={{animationDelay: '0.5s'}}/>
                          <circle cx="50" cy="50" r="2" fill="white" className="animate-pulse" style={{animationDelay: '1s'}}/>
                          <circle cx="20" cy="80" r="2" fill="white" className="animate-pulse" style={{animationDelay: '1.5s'}}/>
                          <circle cx="80" cy="80" r="2" fill="white" className="animate-pulse" style={{animationDelay: '2s'}}/>
                          <line x1="20" y1="20" x2="50" y2="50" stroke="white" strokeWidth="0.5" opacity="0.5"/>
                          <line x1="80" y1="20" x2="50" y2="50" stroke="white" strokeWidth="0.5" opacity="0.5"/>
                          <line x1="20" y1="80" x2="50" y2="50" stroke="white" strokeWidth="0.5" opacity="0.5"/>
                          <line x1="80" y1="80" x2="50" y2="50" stroke="white" strokeWidth="0.5" opacity="0.5"/>
                        </svg>
                      </div>
                      {/* AI Sparkling Icon */}
                      <svg className="w-6 h-6 relative z-10 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
                        {/* Main sparkle star */}
                        <path d="M12 2l2.5 5.5L20 9l-5.5 1.5L12 16l-2.5-5.5L4 9l5.5-1.5L12 2z"/>
                        {/* Inner sparkle */}
                        <path d="M12 6l1.2 2.6L16 9l-2.8 0.8L12 12l-1.2-2.2L8 9l2.8-0.4L12 6z" fill="white" opacity="0.8"/>
                        {/* Sparkle dots */}
                        <circle cx="12" cy="1" r="0.8" fill="white" opacity="0.9"/>
                        <circle cx="20" cy="8" r="0.8" fill="white" opacity="0.9"/>
                        <circle cx="19" cy="16" r="0.8" fill="white" opacity="0.9"/>
                        <circle cx="12" cy="19" r="0.8" fill="white" opacity="0.9"/>
                        <circle cx="5" cy="16" r="0.8" fill="white" opacity="0.9"/>
                        <circle cx="4" cy="8" r="0.8" fill="white" opacity="0.9"/>
                        {/* Radiating lines */}
                        <path d="M12 0v2M12 22v2M0 12h2M22 12h2M3 3l1.4 1.4M19.6 19.6l1.4 1.4M21 3l-1.4 1.4M4.4 19.6L3 21" stroke="currentColor" strokeWidth="1.5" opacity="0.5" strokeLinecap="round"/>
                      </svg>
                      <span className="relative z-10">AI Search</span>
                    </>
                  ) : (
                    <>
                      {/* Regular Search Icon */}
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      <span>Search</span>
                    </>
                  )}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Silo Selection Badges */}
      {silos.length > 0 && (
        <div className="max-w-4xl mx-auto mt-6">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm font-medium text-slate-600 mr-2">Filter by silos:</span>
            
            {/* All silos toggle */}
            <button
              onClick={() => setSelectedSilos([])}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedSilos.length === 0
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Silos
            </button>
            
            {/* Individual silo badges */}
            {silos.map(silo => (
              <button
                key={silo.id}
                onClick={() => {
                  if (selectedSilos.includes(silo.id)) {
                    setSelectedSilos(selectedSilos.filter(id => id !== silo.id));
                  } else {
                    setSelectedSilos([...selectedSilos, silo.id]);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border-2 ${
                  selectedSilos.includes(silo.id)
                    ? 'text-white border-transparent'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
                style={{
                  backgroundColor: selectedSilos.includes(silo.id) ? silo.color : undefined,
                  borderColor: selectedSilos.includes(silo.id) ? silo.color : undefined
                }}
              >
                {silo.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-100 p-8 rounded-3xl max-w-2xl mx-auto text-center animate-in zoom-in-95">
          <p className="text-red-600 font-bold">{error}</p>
        </div>
      )}

      {result && (
        <div className="space-y-10 animate-in fade-in slide-in-from-bottom-12 duration-700">
          {/* If diagnostics indicate an Ollama access problem, show a clear warning card */}
          {result.diagnostics && AIService.isLocalProvider(result.diagnostics.provider) && (result.diagnostics.status === 401 || result.diagnostics.status === 403 || (result.answer && result.answer.toLowerCase().includes('forbidden'))) ? (
            <div className="bg-yellow-50 rounded-[2rem] border border-yellow-100 p-8 max-w-3xl mx-auto">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center font-black">!</div>
                <div>
                  <h3 className="font-black text-xl text-yellow-900">Ollama Access Issue</h3>
                  <p className="text-sm text-yellow-800 mt-2">We detected an access error when trying to use the configured Ollama model.</p>
                  <div className="mt-3 text-sm text-slate-700 bg-white p-3 rounded-lg border border-slate-100">
                    <div className="font-medium">Status: {result.diagnostics.status} {result.diagnostics.statusText}</div>
                    <div className="mt-1 text-xs text-slate-500">{result.diagnostics.hint || result.diagnostics.body || 'Check Ollama server logs and access configuration.'}</div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={async () => {
                        setDiagLoading(true);
                        setDiagReport(null);
                        try {
                          // Use proxy endpoint for diagnosis
                          let diagnosticEndpoint = user.preferences.aiEndpoint;
                          if (user.preferences.aiProvider === 'openwebui') {
                            diagnosticEndpoint = '/api/openwebui';
                          } else if (user.preferences.aiProvider === 'ollama') {
                            diagnosticEndpoint = '/api/ollama';
                          }
                          const r = await AIService.diagnoseOllama(result.model, diagnosticEndpoint);
                          setDiagReport(r);
                        } catch (err: any) {
                          setDiagReport({ error: err?.message || String(err) });
                        } finally {
                          setDiagLoading(false);
                        }
                      }}
                      className="px-4 py-2 bg-yellow-700 text-white rounded-lg text-sm font-bold"
                    >
                      {diagLoading ? 'Diagnosing...' : 'Run Diagnostics'}
                    </button>

                    <button
                      onClick={() => window.dispatchEvent(new CustomEvent('tabChange', { detail: 'ai-settings' }))}
                      className="px-4 py-2 bg-slate-50 text-slate-700 rounded-lg text-sm font-bold border border-slate-100"
                    >
                      Open AI Engine
                    </button>

                    <button
                      onClick={() => { setQuery(''); setTimeout(() => { setQuery(''); }, 20); }}
                      className="px-4 py-2 bg-white text-slate-700 rounded-lg text-sm font-bold border border-slate-100"
                    >
                      Try different model
                    </button>
                  </div>

                  {/* Diagnostics result */}
                  {diagReport && (
                    <div className="mt-4 bg-white p-4 rounded-lg border border-slate-100 text-sm text-slate-700">
                      <div><strong>Version OK:</strong> {String(diagReport.versionOk)}</div>
                      {diagReport.version && <pre className="mt-2 text-xs bg-slate-50 p-2 rounded">{JSON.stringify(diagReport.version, null, 2)}</pre>}
                      <div className="mt-2"><strong>Model Found:</strong> {String(diagReport.modelFound)}</div>
                      <div className="mt-2"><strong>Model Accessible:</strong> {String(diagReport.modelAccessible)}</div>
                      {diagReport.modelAccess && (
                        <div className="mt-2 text-xs text-slate-600">{diagReport.modelAccess.hint || diagReport.modelAccess.body}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (

          <div className="bg-white rounded-[3rem] p-10 lg:p-16 shadow-lg border border-slate-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-brand-soft rounded-bl-full -mr-20 -mt-20"></div>
            
            <div className="flex items-center justify-between mb-10 relative">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-brand-soft text-brand rounded-xl flex items-center justify-center font-black uppercase">{result.provider.charAt(0)}</div>
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Analysis</h3>
                  <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Synthesized via {result.provider} / {result.model}</p>
                </div>
              </div>
            </div>

            <div className="prose prose-slate max-w-none relative">
              <p 
                className="text-slate-700 text-xl lg:text-2xl leading-relaxed whitespace-pre-wrap font-medium"
                dangerouslySetInnerHTML={{ __html: highlightText(result.answer, query) }}
              />
            </div>

            <div className="mt-12 pt-10 border-t border-slate-50 flex flex-wrap gap-4">
               {result.suggestedFollowUps.map((q, i) => (
                 <button 
                   key={i} 
                   onClick={() => { setQuery(q); handleSearch(); }}
                   className="px-5 py-3 bg-slate-50 hover:bg-brand-soft text-slate-600 hover:text-brand rounded-2xl text-sm font-bold transition-all border border-slate-100 hover:border-brand-soft"
                 >
                   {q}
                 </button>
               ))}
            </div>
          </div>

          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {result.citations.map((cite, idx) => (
              <div key={idx} className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-brand group-hover:text-white transition-all">
                      {SOURCE_ICONS[cite.document.sourceType]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-slate-900 line-clamp-1">{cite.document.title}</h4>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{cite.document.sourceType} • {cite.document.department}</p>
                    </div>
                  </div>
                  <a
                    href={getFileUrl(cite.document)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-brand text-white rounded-xl text-xs font-black hover:brightness-110 transition-all flex items-center gap-1"
                    title="Open original file"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    Open
                  </a>
                </div>
                <div className="bg-slate-50/50 rounded-2xl p-6 border border-slate-100 group-hover:bg-white transition-colors">
                  <p 
                    className="text-slate-600 italic text-sm leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: `&ldquo;${highlightText(cite.snippet, query)}&rdquo;` }}
                  />
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="text-xs text-slate-400">
                    Last updated: {new Date(cite.document.lastUpdated).toLocaleDateString()}
                  </div>
                  {cite.document.siloId && (
                    <div className="text-xs text-slate-400">
                      ID: {cite.document.id}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
    </>
  );
};
