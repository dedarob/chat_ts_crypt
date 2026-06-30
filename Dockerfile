# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

# Install all deps (including dev) for the build.
COPY package*.json ./
RUN npm ci

# Compile TypeScript -> dist/
COPY . .
RUN npm run build

# Drop dev dependencies so we copy a lean node_modules into the runtime image.
RUN npm prune --omit=dev

# ---- Runtime stage ----
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Run as the built-in non-root user.
USER node

COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/public ./public
COPY --chown=node:node package*.json ./

# Railway injects PORT at runtime; 3000 is the local default.
EXPOSE 3000
CMD ["node", "dist/main"]
