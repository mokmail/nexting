import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: true, // This will bind to all interfaces
        strictPort: false,
        proxy: {
          // Ollama proxy
          '/api/ollama': {
            target: 'http://localhost:11434',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/ollama/, ''),
            configure: (proxy, options) => {
              proxy.on('error', (err, req, res) => {
                console.log('ollama proxy error', err);
              });
              proxy.on('proxyReq', (proxyReq, req, res) => {
                console.log('Sending Ollama Request to the Target:', req.method, req.url);
              });
              proxy.on('proxyRes', (proxyRes, req, res) => {
                console.log('Received Ollama Response from the Target:', proxyRes.statusCode, req.url);
              });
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
          // OpenWebUI models endpoint
          '/api/models': {
            target: 'http://openwebui:8080',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/models/, '/api/models'),
            configure: (proxy, options) => {
              proxy.on('error', (err, req, res) => {
                console.log('models proxy error', err);
              });
              proxy.on('proxyReq', (proxyReq, req, res) => {
                console.log('Sending Models Request to the Target:', req.method, req.url);
              });
              proxy.on('proxyRes', (proxyRes, req, res) => {
                console.log('Received Models Response from the Target:', proxyRes.statusCode, req.url);
              });
            }
          },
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
        'process.env.OLLAMA_ENDPOINT': JSON.stringify(env.OLLAMA_ENDPOINT || 'http://localhost:11434'),
        'process.env.LM_STUDIO_ENDPOINT': JSON.stringify(env.LM_STUDIO_ENDPOINT || 'http://localhost:1234'),
        'process.env.LLAMA_CPP_ENDPOINT': JSON.stringify(env.LLAMA_CPP_ENDPOINT || 'http://localhost:8080'),
        'process.env.OPENWEBUI_ENDPOINT': JSON.stringify(env.OPENWEBUI_ENDPOINT || 'http://localhost:3005'),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.OPENWEBUI_API_KEY': JSON.stringify(env.OPENWEBUI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
