# ---- Etape 1 : dependances (toutes, y compris celles de dev, pour le build) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- Etape 2 : build Next.js en sortie standalone ----
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- Etape 3 : execution, sans node_modules complet ni sources ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# server.js et les seules dependances tracees par Next, puis les fichiers statiques
COPY --from=build --chown=1000:1000 /app/.next/standalone ./
COPY --from=build --chown=1000:1000 /app/.next/static ./.next/static
# Utilisateur "node" de l'image, en uid numerique pour runAsNonRoot dans Kubernetes
USER 1000:1000
EXPOSE 3000
# L'URL de l'API (API_URL) est fournie au demarrage, jamais figee dans l'image
CMD ["node", "server.js"]
