
import { GoogleGenAI, Type } from "@google/genai";
import { Document, SearchResult, CitationInfo, UserProfile } from "../types";
import OllamaEmbeddings from './ollamaEmbeddings';

export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
  details: {
    format: string;
    family: string;
    families: string[];
    parameter_size: string;
    quantization_level: string;
  };
}

// Helper to provide embeddings implementation
export function getEmbeddingsProvider(provider?: string, endpoint?: string) {
  if (provider === 'ollama') {
    return new OllamaEmbeddings({ endpoint: endpoint || undefined });
  }

  // Default fallback: OllamaEmbeddings (safe if Ollama is available)
  return new OllamaEmbeddings({ endpoint: endpoint || undefined });
}

export class AIService {
  private static lastOllamaFetchAttempt = 0;
  private static lastOllamaFetchSuccess = 0;
  private static ollamaModelsCache: OllamaModel[] | null = null;
  private static OLLAMA_CACHE_DURATION = 60000; // Cache for 1 minute
  private static OLLAMA_RETRY_COOLDOWN = 10000; // Wait 10 seconds before retry after failure
  static async performSearch(
    query: string,
    contextDocuments: Document[],
    user: UserProfile
  ): Promise<SearchResult> {
    const { aiProvider, aiModel, aiEndpoint, language, summaryDetail } = user.preferences;

    const detailInstruction = summaryDetail === 'technical' 
      ? "Provide deep technical details, architecture, and specifications."
      : summaryDetail === 'brief'
      ? "Provide a high-level, direct summary with bullet points."
      : "Provide a standard detailed explanation.";

    const systemInstruction = `
      You are the CIO Intelligent Knowledge Assistant. 
      ${detailInstruction}
      Your goal is to provide accurate answers based ONLY on the provided context documents.
      
      RULES:
      1. Base your response strictly on the text provided. Do not use outside knowledge.
      2. Synthesize multiple documents into a coherent answer.
      3. You MUST provide at least one citation for every factual claim using [DOC_ID].
      4. Language: ${language}.
      5. FORMAT: You must return a valid JSON object with the keys: "answer" (string), "citations" (array of {documentId, snippet}), and "suggestedFollowUps" (array of strings).
    `;

    const contextText = contextDocuments.map(doc => 
      `[DOC_ID: ${doc.id}]\nTitle: ${doc.title}\nContent: ${doc.content}`
    ).join('\n\n---\n\n');

    const prompt = `User Query: ${query}\n\nContext:\n${contextText}`;

    if (aiProvider === 'gemini') {
      return this.callGemini(prompt, systemInstruction, contextDocuments, aiModel);
    } else if (aiProvider === 'ollama') {
      return this.callOllama(prompt, systemInstruction, contextDocuments, aiModel, aiEndpoint);
    } else if (aiProvider === 'openwebui') {
      return this.callOpenWebUI(prompt, systemInstruction, contextDocuments, aiModel, aiEndpoint);
    } else if (aiProvider === 'lmstudio') {
      return this.callLMStudio(prompt, systemInstruction, contextDocuments, aiModel, aiEndpoint);
    }

    throw new Error("Invalid AI Provider selected.");
  }

  static isLocalProvider(provider?: string) {
    return provider === 'ollama' || provider === 'openwebui';
  }

  private static async callGemini(prompt: string, system: string, docs: Document[], model: string): Promise<SearchResult> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
    const response = await ai.models.generateContent({
      model: model || "gemini-3-flash-preview",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            citations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  documentId: { type: Type.STRING },
                  snippet: { type: Type.STRING }
                },
                required: ["documentId", "snippet"]
              }
            },
            suggestedFollowUps: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["answer", "citations", "suggestedFollowUps"]
        }
      }
    });

    const data = JSON.parse(response.text || "{}");
    return this.mapToSearchResult(data, docs, 'gemini', model);
  }

  private static async callOllama(prompt: string, system: string, docs: Document[], model: string, endpoint: string): Promise<SearchResult> {
    // Use proxy endpoint to avoid CORS issues
    // NOTE: include the extra '/api' so the dev proxy rewrites to /api/generate on the Ollama host
    const url = '/api/ollama/api/generate';
    
    try {
      // First attempt without JSON format (more compatible)
      const fullPrompt = `${system}\n\n${prompt}\n\nPlease respond in valid JSON format with keys: answer, citations, suggestedFollowUps`;
      
      const res = await fetch(url, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          model: model || 'llama3.2:latest',
          prompt: fullPrompt,
          stream: false,
          options: {
            temperature: 0.1,
            top_p: 0.9,
            max_tokens: 2048
          }
        })
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error('Ollama API Response:', errorText);
        throw new Error(`Ollama Error (${res.status}): ${res.statusText}. Response: ${errorText}`);
      }
      
      const raw = await res.json();
      
      // Check if response exists and is not empty
      if (!raw.response || raw.response.trim() === '') {
        throw new Error('Ollama returned empty response. The model may not be responding properly.');
      }
      
      let data;
      try {
        // Try to extract JSON from the response
        const jsonMatch = raw.response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          data = JSON.parse(jsonMatch[0]);
        } else {
          // If no JSON found, create a basic response
          data = {
            answer: raw.response,
            citations: docs.slice(0, 3).map(doc => ({
              documentId: doc.id,
              snippet: doc.content.substring(0, 200) + '...'
            })),
            suggestedFollowUps: [
              "Try more specific keywords",
              "Search in a different silo", 
              "Use AI search for better results"
            ]
          };
        }
      } catch (parseError) {
        console.warn('Failed to parse Ollama response, using text as answer:', raw.response);
        
        // Final fallback: Use the raw response as the answer
        data = {
          answer: raw.response,
          citations: docs.slice(0, 3).map(doc => ({
            documentId: doc.id,
            snippet: doc.content.substring(0, 200) + '...'
          })),
          suggestedFollowUps: [
            "Try a shorter query",
            "Use a different model",
            "Check model compatibility"
          ]
        };
      }
      
      return this.mapToSearchResult(data, docs, 'ollama', model);
    } catch (error) {
      console.error('Ollama API Error:', error);
      
      // Final fallback: Return a basic response without AI processing
      return {
        answer: `I encountered an issue processing your request. Error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try switching to a different model or using a shorter query.`,
        citations: docs.slice(0, 3).map(doc => ({
          documentId: doc.id,
          snippet: doc.content.substring(0, 200) + '...',
          document: doc
        })),
        suggestedFollowUps: [
          "Try switching to llama3.2:latest model",
          "Use a shorter query",
          "Try Google Gemini provider instead"
        ],
        provider: 'ollama',
        model: model
      };
    }
  }

  private static async callLMStudio(prompt: string, system: string, docs: Document[], model: string, endpoint: string): Promise<SearchResult> {
    const url = `${endpoint || 'http://localhost:1234'}/v1/chat/completions`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model || 'model-identifier',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt }
        ],
        temperature: 0,
        response_format: { type: "json_object" }
      })
    });

    if (!res.ok) throw new Error(`LM Studio Error: ${res.statusText}`);
    
    const raw = await res.json();
    
    // Check if choices and message content exist
    if (!raw.choices || !raw.choices[0] || !raw.choices[0].message || !raw.choices[0].message.content) {
      throw new Error('LM Studio returned empty response. The model may not be responding correctly.');
    }
    
    let data;
    try {
      data = JSON.parse(raw.choices[0].message.content);
    } catch (parseError) {
      console.error('Failed to parse LM Studio response as JSON:', raw.choices[0].message.content);
      throw new Error(`LM Studio response parsing failed. The model may not have returned valid JSON. Response: ${raw.choices[0].message.content.substring(0, 200)}...`);
    }
    
    return this.mapToSearchResult(data, docs, 'lmstudio', model);
  }

  private static async callOpenWebUI(prompt: string, system: string, docs: Document[], model: string, endpoint: string): Promise<SearchResult> {
    // Use OpenWebUI chat API with authentication
    const urls = [
      '/api/openwebui/api/chat/completions', // OpenWebUI chat API
      '/api/openwebui/api/openai/v1/chat/completions', // OpenWebUI OpenAI-compatible
      '/api/ollama/api/generate', // Direct Ollama via proxy
      'http://ollama:11434/api/generate' // Direct Ollama
    ];
    
    // Helper to read OpenWebUI API key from saved preferences
    const getOpenWebUiApiKey = () => {
      try {
        const saved = localStorage.getItem('userPreferences');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.openWebUiApiKey) return parsed.openWebUiApiKey;
        }
      } catch (e) {}
      return localStorage.getItem('openWebUiApiKey');
    };

    const apiKey = getOpenWebUiApiKey();

    for (const url of urls) {
      try {
        let requestBody;
        
        if (url.includes('/chat/completions')) {
          // OpenAI-compatible format for OpenWebUI
          requestBody = {
            model: model || 'llama3.2:latest',
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: prompt }
            ],
            stream: false,
            temperature: 0.1,
            max_tokens: 2048
          };
        } else {
              // Ollama format for fallback
          requestBody = {
            model: model || 'llama3.2:latest',
            prompt: `${system}\n\n${prompt}`,
            stream: false,
            options: {
              temperature: 0.1,
              top_p: 0.9,
              max_tokens: 2048
            }
          };
        }

        const headers: Record<string,string> = { 'Content-Type': 'application/json' };
        if (apiKey && (url.includes('/openwebui/') || url.includes('/chat/completions'))) {
          headers['Authorization'] = `Bearer ${apiKey}`;
        }

        // If URL is a path (starts with /), ensure we prefer proxying via OpenWebUI; if it's an Ollama direct URL, add no API key
        const useUrl = url.startsWith('/') ? url : url;

        const response = await fetch(useUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          console.log(`OpenWebUI/Ollama API error with ${url}: ${response.status} ${response.statusText}`);
          if (url === urls[0]) {
            // Try the next URL
            continue;
          } else {
            throw new Error(`OpenWebUI/Ollama API error: ${response.status} ${response.statusText}`);
          }
        }

        const data = await response.json();
        
        let answer;
        let citations = [];
        
        if (url.includes('/chat/completions')) {
          // OpenAI format response
          if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error('OpenWebUI returned empty response. The model may not be responding correctly.');
          }
          answer = data.choices[0].message.content;
          
          // Try to parse as JSON for structured response
          try {
            const parsedData = JSON.parse(answer);
            answer = parsedData.answer || answer;
            citations = parsedData.citations || [];
          } catch (parseError) {
            // Use plain text if JSON parsing fails
            console.log('Using plain text response from OpenWebUI');
          }
        } else {
          // Ollama format response
          answer = data.response || data.message || 'No response generated';
          
          // Try to parse as JSON for structured response
          try {
            const parsedData = JSON.parse(answer);
            answer = parsedData.answer || answer;
            citations = parsedData.citations || [];
          } catch (parseError) {
            // Use plain text if JSON parsing fails
            console.log('Using plain text response from Ollama');
          }
        }
        
        return {
          answer,
          citations: docs.slice(0, 3).map(doc => ({
            documentId: doc.id,
            title: doc.title,
            snippet: doc.content.substring(0, 200) + '...',
            relevanceScore: 0.8,
            source: doc.sourceType,
            url: doc.sourceUrl,
            document: doc
          })),
          suggestedFollowUps: [],
          provider: 'openwebui' as const,
          model
        };
      } catch (error) {
        console.error(`OpenWebUI API Error with ${url}:`, error);
        if (url === urls[0]) {
          // Try the next URL
          continue;
        } else {
          // Last URL failed, throw the error
          throw error;
        }
      }
    }
    
    throw new Error('All OpenWebUI endpoints failed');
  }

  private static mapToSearchResult(data: any, docs: Document[], provider: any, model: string): SearchResult {
    const finalCitations: CitationInfo[] = (data.citations || [])
      .map((cit: any) => {
        const doc = docs.find(d => d.id === cit.documentId);
        if (!doc) return null;
        return { documentId: doc.id, snippet: cit.snippet, document: doc };
      })
      .filter((c: any): c is CitationInfo => c !== null);

    return {
      answer: data.answer || "Synthesis complete, but no text returned.",
      citations: finalCitations,
      suggestedFollowUps: data.suggestedFollowUps || [],
      provider,
      model
    };
  }

  static async fetchOllamaModels(endpoint?: string): Promise<OllamaModel[]> {
    const now = Date.now();
    
    // Return cached result if available and recent
    if (this.ollamaModelsCache && (now - this.lastOllamaFetchSuccess) < this.OLLAMA_CACHE_DURATION) {
      return this.ollamaModelsCache;
    }
    
    // If we recently failed, don't retry immediately
    if ((now - this.lastOllamaFetchAttempt) < this.OLLAMA_RETRY_COOLDOWN && this.ollamaModelsCache === null) {
      return []; // Return empty array instead of retrying
    }
    
    this.lastOllamaFetchAttempt = now;
    
    // Try several endpoints (OpenWebUI chat API + OpenAI-compatible + direct OpenWebUI + Ollama variants)
    const urls = [
      '/api/openwebui/api/chat/completions', // OpenWebUI chat API
      '/api/openwebui/api/openai/v1/models',
      '/api/openwebui/v1/models',
      '/api/openwebui/api/v1/models',
      '/api/openwebui/api/models',
      '/api/openwebui/models',
        'http://openwebui:8080/api/chat/completions', // OpenWebUI direct
        'http://openwebui:8080/api/openai/v1/models',
        'http://openwebui:8080/v1/models',
        'http://openwebui:8080/api/v1/models',
        'http://openwebui:8080/api/models',
        'http://openwebui:8080/models',
        `${endpoint || 'http://openwebui:8080'}/api/chat/completions`,
        `${endpoint || 'http://openwebui:8080'}/api/openai/v1/models`,
        `${endpoint || 'http://openwebui:8080'}/v1/models`,
        `${endpoint || 'http://openwebui:8080'}/api/v1/models`,
        `${endpoint || 'http://openwebui:8080'}/api/models`,
        `${endpoint || 'http://openwebui:8080'}/models`,
      // If OpenWebUI is not available, try the Ollama host directly (avoid host-relative /api/ollama paths which may return 500 on some setups)
      'http://ollama:11434/api/tags',
      `${endpoint || 'http://ollama:11434'}/api/tags`
    ];

    const errors: any[] = [];

    for (const url of urls) {
      console.log('Attempting to fetch Ollama models from:', url);

      try {
        // Create a timeout signal that works across environments
        const signal = (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function')
          ? AbortSignal.timeout(5000)
          : (() => {
              const ac = new AbortController();
              setTimeout(() => ac.abort(), 5000);
              return ac.signal;
            })();

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          signal
        });

        console.log('Response status for', url, response.status);

        if (!response.ok) {
          const errorText = await response.text().catch(() => '<unreadable body>');
          console.error(`Error response from ${url}:`, response.status, response.statusText, errorText);
          errors.push({ url, status: response.status, statusText: response.statusText, body: errorText });
          continue; // Try next URL
        }

        let data;
        try {
          data = await response.json();
        } catch (jsonErr) {
          const text = await response.text().catch(() => '<unreadable body>');
          console.error(`Failed to parse JSON from ${url} body:`, text, jsonErr);
          errors.push({ url, parseError: jsonErr.message || String(jsonErr), body: text });
          continue; // Try next URL
        }

        console.log('Ollama/OpenWebUI response data from', url, data);
        const models: OllamaModel[] = data.models || data || [];

        // Cache successful result
        this.ollamaModelsCache = models;
        this.lastOllamaFetchSuccess = now;
        return models;
      } catch (error: any) {
        console.error(`Error fetching from ${url}:`, error);
        errors.push({ url, error: error.message || String(error) });
        continue; // Try next URL
      }
    }

    // All URLs failed
    console.error('All Ollama/OpenWebUI endpoints failed', errors);
    this.ollamaModelsCache = null;
    // Throw error with detailed diagnostics so UI can show which endpoints failed
    const details = errors.map(e => ({ url: e.url, status: e.status, statusText: e.statusText, error: e.error, body: e.body || e.parseError })).slice(0,10);
    throw new Error(`Failed to fetch models. Attempts: ${JSON.stringify(details)}`);
  }

  static async pullOllamaModel(modelName: string, endpoint?: string, onProgress?: (progress: string) => void): Promise<void> {
    const url = `${endpoint || 'http://ollama:11434'}/api/pull`;
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: modelName,
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to pull model: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n').filter(line => line.trim());
          
          for (const line of lines) {
            try {
              const data = JSON.parse(line);
              if (data.status && onProgress) {
                onProgress(data.status);
              }
              if (data.error) {
                throw new Error(data.error);
              }
            } catch (parseError) {
            }
          }
        }
      }
    } catch (error) {
      console.error('Error pulling Ollama model:', error);
      throw error;
    }
  }

  static async deleteOllamaModel(modelName: string, endpoint?: string): Promise<void> {
    const url = `${endpoint || 'http://ollama:11434'}/api/delete`;
    
    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: modelName,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to delete model: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Error deleting Ollama model:', error);
      throw error;
    }
  }

  static async testOllamaConnection(endpoint?: string): Promise<boolean> {
    // Try Ollama version endpoint, then OpenWebUI chat API and OpenAI-compatible models endpoint as a fallback
    const candidates = [
      `${endpoint || 'http://ollama:11434'}/api/version`,
      `${endpoint || 'http://openwebui:8080'}/api/chat/completions`,
      `${endpoint || 'http://openwebui:8080'}/api/openai/v1/models`,
      `${endpoint || 'http://openwebui:8080'}/v1/models`,
      `${endpoint || 'http://openwebui:8080'}/api/v1/models`,
      `${endpoint || 'http://openwebui:8080'}/api/version`
    ];

    for (const url of candidates) {
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(3000) : undefined
        });

        if (response.ok) return true;
      } catch (error) {
        // try next
      }
    }

    return false;
  }

  /**
   * Lightweight check that attempts a minimal generation request to verify model accessibility.
   * Returns an object with details so callers can provide actionable guidance to users.
   */
  // Helper to capture headers/body safely
  private static async fetchAndCapture(url: string, options: RequestInit = {}): Promise<{ok:boolean, status?:number, statusText?:string, headers?: Record<string,string>, body?: string}> {
    try {
      const res = await fetch(url, options);
      const headers: Record<string,string> = {};
      try {
        res.headers.forEach((v,k) => headers[k] = v);
      } catch (e) {}
      const text = await res.text().catch(() => '');
      return { ok: res.ok, status: res.status, statusText: res.statusText, headers, body: text };
    } catch (err: any) {
      return { ok: false, body: err?.message || String(err) };
    }
  }

  static async testOllamaModelAccess(modelName: string, endpoint?: string): Promise<{ok: boolean, status?: number, statusText?: string, body?: string, hint?: string}> {
    // Prefer OpenWebUI chat API proxy for model access test, fallback to OpenAI-compatible and direct Ollama
    const urls = [
      '/api/openwebui/api/chat/completions',
      '/api/openwebui/api/openai/v1/chat/completions',
      '/api/openwebui/v1/chat/completions',
      '/api/ollama/api/generate'
    ];

    for (const url of urls) {
      try {
        const apiKey = (typeof window !== 'undefined') ? (() => {
          try {
            const saved = localStorage.getItem('userPreferences');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed && parsed.openWebUiApiKey) return parsed.openWebUiApiKey;
            }
          } catch (e) {}
          return localStorage.getItem('openWebUiApiKey');
        })() : null;

        const headers: Record<string,string> = { 'Content-Type': 'application/json' };
        if (apiKey && (url.includes('/openwebui/') || url.includes('/chat/completions'))) {
          headers['Authorization'] = `Bearer ${apiKey}`;
        }

        let requestBody;
        if (url.includes('/chat/completions')) {
          requestBody = {
            model: modelName || 'llama3.2:latest',
            messages: [ { role: 'system', content: 'Health check' }, { role: 'user', content: 'Test' } ],
            stream: false,
            temperature: 0.1,
            max_tokens: 1
          };
        } else {
          requestBody = {
            model: modelName || 'llama3.2:latest',
            prompt: 'Test',
            stream: false,
            options: { max_tokens: 1 }
          };
        }

        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
          signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(4000) : undefined
        });

        if (res.ok) return { ok: true };

        const text = await res.text().catch(() => '');
        let hint = '';
        if (res.status === 401 || res.status === 403) {
          hint = 'Permission error (401/403). This often means the request was blocked or restricted — check your reverse proxy rules, firewall, CORS settings, or any host-level access controls that may prevent access through OpenWebUI or Ollama.';
        } else if (res.status >= 500) {
          hint = 'Remote OpenWebUI/Ollama server returned a server error. Check OpenWebUI and Ollama service logs.';
        }

        return { ok: false, status: res.status, statusText: res.statusText, body: text, hint };
      } catch (err: any) {
        // Try next URL
        continue;
      }
    }

    return { ok: false, body: 'All endpoints failed' };
  }

  static async testGenerateDirect(modelName: string, endpoint?: string) {
    if (!endpoint) {
      return { ok: false, body: 'No endpoint configured' };
    }

    // Try OpenWebUI's chat API endpoint first, then OpenAI-compatible, then fallback to Ollama's /api/generate
    const openwebuiUrls = [
      `${endpoint}/api/chat/completions`,
      `${endpoint}/api/openai/v1/chat/completions`,
      `${endpoint}/v1/chat/completions`,
      `${endpoint}/api/v1/chat`
    ];
    
    const openwebuiPayload = JSON.stringify({ model: modelName || 'llama3.2:latest', messages: [{ role: 'system', content: 'Health check' }, { role: 'user', content: 'Test' }], stream: false, temperature: 0.1, max_tokens: 1 });

    const ollamaUrl = `${endpoint}/api/generate`;
    const ollamaPayload = JSON.stringify({ model: modelName || 'ministral-3:latest', prompt: 'Test', stream: false, options: { max_tokens: 1 } });

    // Try OpenWebUI direct endpoints
    const apiKey = (typeof window !== 'undefined') ? (() => {
      try {
        const saved = localStorage.getItem('userPreferences');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.openWebUiApiKey) return parsed.openWebUiApiKey;
        }
      } catch (e) {}
      return localStorage.getItem('openWebUiApiKey');
    })() : null;

    const headers: Record<string,string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    for (const openwebuiUrl of openwebuiUrls) {
      const openRes = await this.fetchAndCapture(openwebuiUrl, {
        method: 'POST',
        headers,
        body: openwebuiPayload,
        signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(4000) : undefined
      });

      if (openRes && typeof openRes.ok !== 'undefined') {
        // Return OpenWebUI response (even if not ok) so diagnostics can inspect headers/body
        return openRes;
      }
    }

    // Fallback to Ollama direct
    return await this.fetchAndCapture(ollamaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: ollamaPayload,
      signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(4000) : undefined
    });
  }

  static async testGenerateProxy(modelName: string) {
    // Try OpenWebUI chat API proxy first, then OpenAI-compatible, then fallback to direct Ollama
    const urls = [
      '/api/openwebui/api/chat/completions',
      '/api/openwebui/api/openai/v1/chat/completions',
      '/api/openwebui/v1/chat/completions',
      '/api/ollama/api/generate'
    ];
    
    const chatPayload = JSON.stringify({ model: modelName || 'llama3.2:latest', messages: [{ role: 'system', content: 'Health check' }, { role: 'user', content: 'Test' }], stream: false, temperature: 0.1, max_tokens: 1 });
    const ollamaPayload = JSON.stringify({ model: modelName || 'llama3.2:latest', prompt: 'Test', stream: false, options: { max_tokens: 1 } });

    const apiKey = (typeof window !== 'undefined') ? (() => {
      try {
        const saved = localStorage.getItem('userPreferences');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.openWebUiApiKey) return parsed.openWebUiApiKey;
        }
      } catch (e) {}
      return localStorage.getItem('openWebUiApiKey');
    })() : null;

    for (const url of urls) {
      const headers: Record<string,string> = { 'Content-Type': 'application/json' };
      if (apiKey && (url.includes('/openwebui/') || url.includes('/chat/completions'))) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      const payload = url.includes('/chat/completions') ? chatPayload : ollamaPayload;

      const result = await this.fetchAndCapture(url, {
        method: 'POST',
        headers,
        body: payload,
        signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(4000) : undefined
      });

      if (result && typeof result.ok !== 'undefined') {
        return result;
      }
    }

    return { ok: false, body: 'All proxy endpoints failed' };
  }

  static async diagnoseOllama(modelName: string, endpoint?: string) {
    const report: any = {};

    // Version / endpoint check
    try {
      report.versionOk = await this.testOllamaConnection(endpoint);
      if (report.versionOk) {
        try {
          const res = await fetch(`${endpoint || 'http://ollama:11434'}/api/version`);
          if (res.ok) {
            report.version = await res.json().catch(() => undefined);
          }
        } catch (e) { /* ignore */ }
      }
    } catch (e) { report.versionOk = false; }

    // Models listing
    try {
      report.models = await this.fetchOllamaModels(endpoint);
      report.modelFound = modelName ? report.models.some((m: any) => m.name === modelName || m.name.includes(modelName)) : false;
    } catch (e) { report.models = []; report.modelFound = false; }

    // Model accessibility test (proxy)
    try {
      report.proxyGenerate = await this.testGenerateProxy(modelName);
    } catch (e) { report.proxyGenerate = { ok: false, body: e?.message || String(e) } }

    // Direct generate test
    try {
      report.directGenerate = await this.testGenerateDirect(modelName, endpoint);
    } catch (e) { report.directGenerate = { ok: false, body: e?.message || String(e) } }

    // Model accessibility test (legacy)
    if (report.modelFound && modelName) {
      report.modelAccess = await this.testOllamaModelAccess(modelName, endpoint);
      report.modelAccessible = report.modelAccess.ok;
    } else {
      report.modelAccess = undefined;
      report.modelAccessible = false;
    }

    // Add a diagnostic hint comparing direct vs proxy
    try {
      if (report.proxyGenerate && report.directGenerate) {
        if (report.proxyGenerate.ok && !report.directGenerate.ok) {
          report.hint = 'Proxy (OpenWebUI) is handling requests but direct calls to the OpenWebUI host are failing. Check host network/firewall or host binding.';
        } else if (!report.proxyGenerate.ok && report.directGenerate.ok) {
          report.hint = 'Direct requests to the OpenWebUI host work but proxy requests fail. Check dev proxy / reverse-proxy configuration (rewrite, methods, headers).';
        } else if (!report.proxyGenerate.ok && !report.directGenerate.ok) {
          report.hint = 'Both proxy and direct tests failed — check OpenWebUI and Ollama server logs, firewall, and host-level access.';
        } else {
          report.hint = report.modelAccessible ? 'Model appears accessible through OpenWebUI.' : report.modelAccess?.hint || '';
        }
      }
    } catch (e) {}

    return report;
  }

  static formatModelSize(bytes: number): string {
    const sizes = ['B', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 B';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${Math.round(bytes / Math.pow(1024, i) * 100) / 100} ${sizes[i]}`;
  }

  static getRecommendedOllamaModels(): string[] {
    return [
      'llama3.2',
      'qwen2.5',
      'mistral',
      'codellama',
      'deepseek-coder',
      'phi3',
      'gemma2',
    ];
  }
}
