# Use official lightweight Node.js Alpine base image
FROM node:18-alpine

# Set working directory inside container
WORKDIR /app

# Copy application files (Node built-in modules only - zero external npm dependencies needed!)
COPY package.json ./
COPY server.js ./
COPY public ./public

# Expose web port 3000
EXPOSE 3000

# Set environment to production
ENV NODE_ENV=production
ENV PORT=3000

# Start server
CMD ["node", "server.js"]
