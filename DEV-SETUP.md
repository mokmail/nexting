# Development Setup Guide

## 🐳 Docker Volume Mounting Configuration

The application is now configured for live development with Docker volume mounting. This means you can edit files locally and see changes reflected immediately in the running container without rebuilding.

### ✅ What's Configured

1. **Source Code Volume**: `./:/app` - Mounts entire project directory
2. **Node Modules Override**: `/app/node_modules` - Keeps container's node_modules intact
3. **Data Volumes**: 
   - `./vectorstores:/app/vectorstores`
   - `./data:/app/data`

### 🚀 Quick Start

```bash
# Start development environment
./dev-setup.sh start

# View logs
./dev-setup.sh logs

# Check volume mounting
./dev-setup.sh check

# Stop environment
./dev-setup.sh stop
```

### 🌐 Access Points

- **Main Application**: http://localhost:3001
- **Ollama API**: http://localhost:11434  
- **OpenWebUI**: http://localhost:3005
- **PostgreSQL**: localhost:5433
- **Redis**: localhost:6379
- **MinIO**: http://localhost:9000

### 🔧 Development Features

- **Hot Reload**: Vite HMR automatically reloads on file changes
- **Volume Mounting**: Local file changes sync instantly to container
- **Source Maps**: Debugging enabled in development mode
- **Proxy Configuration**: Ollama API proxied through `/api/ollama` to avoid CORS

### 📁 Project Structure

```
/home/kmail/Downloads/nexting/
├── components/          # React components
├── docker-compose.yml   # Docker orchestration
├── Dockerfile          # Container definition
├── vite.config.ts      # Vite configuration with proxies
├── vectorstores/       # Vector database files
├── data/              # Application data
└── dev-setup.sh       # Development management script
```

### 🛠️ Making Changes

1. Edit any file in the project directory
2. Changes are automatically synced to the container
3. Vite HMR reloads the browser automatically
4. No container rebuild required!

### 🐛 Troubleshooting

**Volume mounting not working?**
```bash
./dev-setup.sh check
```

**Hot reload not working?**
- Check browser console for errors
- Verify file permissions: `ls -la components/`
- Restart app container: `./dev-setup.sh restart`

**Connection issues?**
- Check if all services are running: `docker ps`
- Verify proxy configuration in `vite.config.ts`
- Check CORS settings in Ollama: `OLLAMA_ORIGINS=*`

### 🔒 Security Notes

This configuration is for **development only**. In production:
- Remove volume mounts
- Use built assets instead of dev server
- Implement proper authentication
- Use HTTPS/SSL certificates

### 📝 Environment Variables

Key development variables in `docker-compose.yml`:
- `NODE_ENV=development`
- `VITE_API_URL=http://localhost:3001`
- `OLLAMA_ORIGINS=*` (CORS enabled)
