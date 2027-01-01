# Built in the registry (infra/deploy.sh --build): compile, test, then keep only what the backend needs.
FROM node:24-trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 g++ make libsqlite3-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV CI=true YARN_ENABLE_TELEMETRY=0 NODE_OPTIONS=--max-old-space-size=4096
COPY .yarn ./.yarn
COPY .yarnrc.yml backstage.json package.json yarn.lock tsconfig.json ./
COPY packages/app/package.json packages/app/
COPY packages/backend/package.json packages/backend/
COPY packages/backend-assistant/package.json packages/backend-assistant/
COPY packages/front-door/package.json packages/front-door/
COPY plugins/assistant/package.json plugins/assistant/
COPY plugins/assistant-backend/package.json plugins/assistant-backend/
COPY plugins/assistant-react/package.json plugins/assistant-react/
COPY plugins/screens/package.json plugins/screens/
COPY plugins/screens-backend/package.json plugins/screens-backend/
RUN yarn install --immutable
COPY . .
RUN yarn tsc
RUN CI=true yarn test --maxWorkers=2
RUN yarn build:backend && yarn workspace backend-assistant build
RUN for name in backend backend-assistant; do \
      mkdir -p /out/$name && tar xzf packages/$name/dist/skeleton.tar.gz -C /out/$name && \
      cp -r .yarn .yarnrc.yml backstage.json package.json yarn.lock /out/$name/; \
    done

FROM node:24-trixie-slim AS tools
RUN apt-get update && apt-get install -y --no-install-recommends python3 g++ make libsqlite3-dev && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production YARN_ENABLE_TELEMETRY=0

FROM tools AS assistant-deps
COPY --from=build /out/backend-assistant/ ./
RUN yarn workspaces focus --all --production && yarn cache clean --all
COPY --from=build /app/packages/backend-assistant/dist/bundle.tar.gz ./
RUN tar xzf bundle.tar.gz && rm bundle.tar.gz
COPY app-config.assistant.yaml app-config.assistant.production.yaml ./

# The assistant's backend: docker build --target assistant
FROM node:24-trixie-slim AS assistant
WORKDIR /app
ENV NODE_ENV=production NODE_OPTIONS=--no-node-snapshot
COPY --from=assistant-deps --chown=node:node /app ./
USER node
EXPOSE 7007
CMD ["node", "packages/backend-assistant", "--config", "app-config.assistant.yaml", "--config", "app-config.assistant.production.yaml"]

FROM tools AS deps
COPY --from=build /out/backend/ ./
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
