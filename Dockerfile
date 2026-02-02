# Use Node.js 18 Alpine as base image
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json first (for better layer caching)
COPY package*.json ./

# Install all dependencies (including duckdb)
RUN npm install --legacy-peer-deps

# Create necessary directories
RUN mkdir -p vectorstores/duckdb data logs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/ || exit 1

# Start the application in development mode
# Note: Source code will be mounted via docker-compose volume
CMD ["npm", "run", "dev"]
