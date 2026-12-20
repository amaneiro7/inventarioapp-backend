FROM node:24-alpine3.24 AS base
ENV DIR=/app
WORKDIR $DIR

# Fijamos la versión exacta de pnpm para evitar incompatibilidades con pnpm-lock.yaml
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.26.0 --activate

# --- Etapa 2: Deps (Instalación de todas las dependencias para compilar) ---
FROM base AS deps
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml .npmrc ./

# Usamos caché de BuildKit para la tienda de pnpm e ignoramos scripts (husky prepare) sin mutar package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts

# --- Etapa 3: Prod-Deps (Solo dependencias de producción para el runtime) ---
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml .npmrc ./

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts

# --- Etapa 4: Builder (Compilación de TypeScript) ---
FROM base AS builder
COPY --from=deps $DIR/node_modules ./node_modules
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml .npmrc ./
COPY tsconfig*.json ./
COPY src ./src

# Compila TypeScript
RUN pnpm run build

# --- Etapa 5: Runner (Imagen Final de Producción sin corepack/pnpm) ---
FROM node:24-alpine3.24 AS runner
ENV DIR=/app
WORKDIR $DIR
ARG PORT=3000
ENV NODE_ENV=production
ENV PORT=$PORT
ENV TZ=America/Caracas

# Instalamos dumb-init y zona horaria
RUN apk add --no-cache dumb-init=1.2.5-r4 tzdata && \
    cp /usr/share/zoneinfo/America/Caracas /etc/localtime && \
    mkdir -p $DIR/logs $DIR/uploads && chown -R node:node $DIR/logs $DIR/uploads

# Copiamos solo los node_modules de producción y el código transpilado
COPY --from=prod-deps --chown=node:node $DIR/node_modules ./node_modules
COPY --from=builder --chown=node:node $DIR/dist ./dist
COPY --from=builder --chown=node:node $DIR/package.json ./package.json

USER node

EXPOSE $PORT

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD [ "node", "dist/src/apps/start.js" ]