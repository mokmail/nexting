import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0', // Bind to all interfaces for Docker
        strictPort: false,
        proxy: {
          // Direct Ollama API access (using Docker hostname)
          '/api/tags': {
            target: 'http://ollama:11434/api',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api/, ''),
          },
          '/api/models': {
            target: 'http://openwebui:8080',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api/, '/api'),
          },
          // Ollama proxy
          '/api/ollama': {
            target: 'http://ollama:11434',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/ollama/, ''),
            configure: (proxy, options) => {
          }
        },
        // OpenWebUI proxy
        '/api/openwebui': {
          target: 'http://openwebui:8080',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/openwebui/, ''),
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('openwebui proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending OpenWebUI Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received OpenWebUI Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        // OpenAI proxy
        '/api/openai': {
          target: 'http://openwebui:8080',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/openai/, '/api/openai'),
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('openai proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending OpenAI Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received OpenAI Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        // Configuration API proxy (keep these as localhost since they're internal)
        '/api/save-config': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/save-config/, '/save-config'),
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('config save proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Config Save Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Config Save Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        '/api/get-config': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api\/get-config/, '/get-config'),
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('config get proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Config Get Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Config Get Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        // Search API proxy (explicit to avoid IPv6 localhost resolution issues)
        '/api/search': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('search proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Search Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Search Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        '/api/index': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('index proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Index Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Index Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        },
        '/api/health': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          secure: false,
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('health proxy error', err);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Health Request to the Target:', req.method, req.url);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Health Response from the Target:', proxyRes.statusCode, req.url);
            });
          }
        }
      }
    },
    plugins: [react()],
    optimizeDeps: {
      exclude: ['@mapbox/node-pre-gyp', 'mock-aws-s3', 'aws-sdk', 'nock']
    },
    build: {
      rollupOptions: {
        external: ['@mapbox/node-pre-gyp', 'mock-aws-s3', 'aws-sdk', 'nock']
      }
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.OLLAMA_ENDPOINT': JSON.stringify(env.OLLAMA_ENDPOINT || 'http://ollama:11434'),
      'process.env.LM_STUDIO_ENDPOINT': JSON.stringify(env.LM_STUDIO_ENDPOINT || 'http://localhost:1234'),
      'process.env.LLAMA_CPP_ENDPOINT': JSON.stringify(env.LLAMA_CPP_ENDPOINT || 'http://localhost:8080'),
      'process.env.OPENWEBUI_ENDPOINT': JSON.stringify(env.OPENWEBUI_ENDPOINT || 'http://openwebui:8080'),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.OPENWEBUI_API_KEY': JSON.stringify(env.OPENWEB_UI_KEY || 'sk-29b9af13a02f499cbaad9db7bd2d7dc2')
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});