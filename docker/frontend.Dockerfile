# Builds the Angular app. Nothing runs from this image: deploy.sh copies
# /app/dist/frontend/browser out to the host, where nginx serves it.
# Build context is the repository root.
FROM node:22-alpine
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npx ng build --configuration production
