#!/usr/bin/env sh
set -eu

# Simple connectivity and logs helper for the local Docker Compose environment.
# Usage: sh ./scripts/check-containers.sh

echo "== Docker Compose Status =="
docker-compose ps || true

echo "\n== Tail openwebui logs (last 200 lines) =="
docker-compose logs --tail=200 openwebui || true

echo "\n== Tail ollama logs (last 200 lines) =="
docker-compose logs --tail=200 ollama || true

echo "\n== Network tests from temporary curl container on 'app-network' =="
# Try to query OpenWebUI service from the overlay network
echo "* Query OpenWebUI models endpoint"
docker run --rm --network app-network curlimages/curl:8.4.0 -sS -D - http://openwebui:3005/api/models || echo 'OpenWebUI models request failed'

# Try to query Ollama API from the overlay network
echo "\n* Query Ollama version endpoint"
docker run --rm --network app-network curlimages/curl:8.4.0 -sS -D - http://ollama:11434/api/version || echo 'Ollama version request failed'

# Try direct generate via OpenWebUI (POST minimal request)
echo "\n* Test generate via OpenWebUI (direct)"
docker run --rm --network app-network curlimages/curl:8.4.0 -sS -D - -X POST -H 'Content-Type: application/json' \
  -d '{"model":"llama3.2:latest","messages":[{"role":"system","content":"health"},{"role":"user","content":"test"}],"stream":false,"max_tokens":1}' http://openwebui:3005/api/v1/chat || echo 'OpenWebUI generate (direct) failed'

# Try generate via dev proxy (if dev server running on host)
echo "\n* Test generate via dev proxy (localhost:3000) - requires dev server running"
docker run --rm --network host curlimages/curl:8.4.0 -sS -D - -X POST -H 'Content-Type: application/json' \
  -d '{"model":"llama3.2:latest","messages":[{"role":"system","content":"health"},{"role":"user","content":"test"}],"stream":false,"max_tokens":1}' http://localhost:3000/api/openwebui/api/v1/chat || echo 'Dev proxy generate failed'

echo "\n== Done =="
