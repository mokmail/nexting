#!/bin/bash

# Development Setup Script for NextAI Knowledge System
# This script helps manage the Docker development environment

echo "🚀 NextAI Knowledge System - Development Setup"
echo "=============================================="

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo "❌ Docker is not running. Please start Docker first."
        exit 1
    fi
    echo "✅ Docker is running"
}

# Function to start development environment
start_dev() {
    echo "🐳 Starting development environment..."
    docker compose up -d
    echo "✅ Development environment started"
    echo "🌐 Application available at: http://localhost:3001"
    echo "🤖 Ollama API at: http://localhost:11434"
    echo "🖥️  OpenWebUI at: http://localhost:3005"
}

# Function to stop development environment
stop_dev() {
    echo "🛑 Stopping development environment..."
    docker compose down
    echo "✅ Development environment stopped"
}

# Function to restart app container only
restart_app() {
    echo "🔄 Restarting application container..."
    docker compose restart app
    echo "✅ Application container restarted"
}

# Function to view logs
view_logs() {
    echo "📋 Following application logs..."
    docker logs -f nexting-app-1
}

# Function to check volume mounting
check_volumes() {
    echo "🔍 Checking volume mounting..."
    echo "Source code volume:"
    docker exec nexting-app-1 ls -la /app/components/AIEnginePanel.tsx
    echo ""
    echo "Node modules (should be container-native):"
    docker exec nexting-app-1 ls -la /app/node_modules/react | head -1
}

# Main menu
case "${1:-}" in
    "start")
        check_docker
        start_dev
        ;;
    "stop")
        stop_dev
        ;;
    "restart")
        restart_app
        ;;
    "logs")
        view_logs
        ;;
    "check")
        check_docker
        check_volumes
        ;;
    *)
        echo "Usage: $0 {start|stop|restart|logs|check}"
        echo ""
        echo "Commands:"
        echo "  start   - Start development environment"
        echo "  stop    - Stop development environment" 
        echo "  restart - Restart application container only"
        echo "  logs    - View application logs"
        echo "  check   - Check Docker and volume mounting"
        exit 1
        ;;
esac
