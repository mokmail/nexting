#!/bin/bash

echo "Starting development servers..."

# Start API server in background
echo "Starting API server on port 3001..."
npm run dev:api &
API_PID=$!

# Wait a moment for API server to start
sleep 3

# Start Vite dev server
echo "Starting Vite dev server on port 3002..."
npm run dev:vite &
VITE_PID=$!

# Wait for both processes
echo "Both servers started!"
echo "API server: http://localhost:3001"
echo "Vite server: http://localhost:3002"

# Function to handle cleanup
cleanup() {
    echo "Stopping servers..."
    kill $API_PID 2>/dev/null
    kill $VITE_PID 2>/dev/null
    exit 0
}

# Trap signals for cleanup
trap cleanup SIGINT SIGTERM

# Wait for processes
wait
