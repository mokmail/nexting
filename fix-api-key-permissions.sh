#!/bin/bash

# Script to fix API key permissions in OpenWebUI
echo "🔧 Fixing OpenWebUI API key permissions..."

# Wait for OpenWebUI to be ready
echo "⏳ Waiting for OpenWebUI to start..."
sleep 10

# Get admin token
TOKEN=$(curl -s -X POST "http://localhost:3005/api/v1/auths/signin" \
  -H "Content-Type: application/json" \
  -d '{"email": "kmail@kmail.at", "password": "admin123"}' | jq -r '.token')

if [ "$TOKEN" = "null" ] || [ -z "$TOKEN" ]; then
    echo "❌ Failed to get admin token"
    exit 1
fi

echo "✅ Got admin token"

# Try to create API key directly
echo "🔑 Attempting to create API key..."
API_KEY_RESPONSE=$(curl -s -X POST "http://localhost:3005/api/v1/auths/api_key" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "NextAI API Key", "permissions": {"api_keys": true}}')

echo "API Key Response: $API_KEY_RESPONSE"

# Check if the OpenAI API key is working
echo "🔍 Testing OpenAI API endpoint..."
OPENAI_RESPONSE=$(curl -s -X GET "http://localhost:3005/api/openai/models" \
  -H "Authorization: Bearer sk-nextai-default-key-12345" \
  -H "Content-Type: application/json")

echo "OpenAI API Response: $OPENAI_RESPONSE"

echo "✅ API key permissions check completed"
