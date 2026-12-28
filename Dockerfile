# Built in the registry (infra/deploy.sh --build): compile, test, then keep only what the backend needs.
FROM node:24-trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 g++ make libsqlite3-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV CI=true YARN_ENABLE_TELEMETRY=0 NODE_OPTIONS=--max-old-space-size=4096
COPY .yarn ./.yarn
COPY .yarnrc.yml backstage.json package.json yarn.lock tsconfig.json ./
COPY packages/app/package.json packages/app/
COPY packages/backend/package.json packages/backend/
RUN yarn install --immutable
COPY . .
RUN yarn tsc
RUN yarn workspace backend test && yarn workspace app test
RUN yarn build:backend
RUN mkdir -p /out && tar xzf packages/backend/dist/skeleton.tar.gz -C /out && cp -r .yarn .yarnrc.yml backstage.json package.json yarn.lock /out/

FROM node:24-trixie-slim AS deps
RUN apt-get update && apt-get install -y --no-install-recommends python3 g++ make libsqlite3-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production YARN_ENABLE_TELEMETRY=0
COPY --from=build /out/ ./
RUN yarn workspaces focus --all --production && yarn cache clean --all
COPY --from=build /app/packages/backend/dist/bundle.tar.gz ./
RUN tar xzf bundle.tar.gz && rm bundle.tar.gz
COPY app-config.yaml app-config.production.yaml ./
COPY templates ./templates
COPY catalog ./catalog

FROM node:24-trixie-slim
WORKDIR /app
ENV NODE_ENV=production NODE_OPTIONS=--no-node-snapshot
COPY --from=deps --chown=node:node /app ./
USER node
EXPOSE 7007
CMD ["node", "packages/backend", "--config", "app-config.yaml", "--config", "app-config.production.yaml"]
