# syntax=docker/dockerfile:1
# AIRTRACE RESPONSE — Minimal Multi-Stage Dockerfile for Render Free Tier ($0)
# Contains:
#   1. Native Linux Rust evaluator binary (airtrace-eval — airtrace-core #![no_std])
#   2. Built React + TypeScript frontend static bundle (frontend/dist)
#   3. Compiled Express + TypeScript backend (backend/dist)
#   4. Official stellar-cli 30.1.0 Linux x86_64 binary + required libdbus-1-3 & libudev1
#
# NOTE: Expensive RISC Zero 3.2.0 Groth16 proving is intentionally EXCLUDED from
# this web server image and runs strictly off-server (e.g., GitHub Actions / remote prover).

# ── Stage 1: Build native Linux Rust deterministic evaluator (airtrace-eval ONLY) ──
FROM rust:1-slim-bookworm AS rust-builder
WORKDIR /build/prover
COPY prover/core ./core
COPY prover/cli ./cli
RUN printf '[workspace]\nmembers = ["core", "cli"]\nresolver = "2"\n\n[workspace.package]\nversion = "0.1.0"\nedition = "2021"\nlicense = "Apache-2.0"\n\n[workspace.dependencies]\nairtrace-core = { path = "core" }\nhex = "=0.4.3"\nserde = { version = "=1.0.228", default-features = false, features = ["derive", "alloc"] }\nserde_json = "=1.0.145"\nsha2 = { version = "=0.10.9", default-features = false }\n' > Cargo.toml \
 && cargo build --release -p airtrace-eval \
 && strip target/release/airtrace-eval

# ── Stage 2: Build React + TypeScript Frontend ──
FROM node:20-slim AS frontend-builder
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/tsconfig.json frontend/vite.config.ts frontend/index.html ./
COPY frontend/src ./src
RUN npm run build

# ── Stage 3: Compile Express + TypeScript Backend ──
FROM node:20-slim AS backend-builder
WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json backend/tsconfig.json ./
RUN npm ci --no-audit --no-fund
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

# ── Stage 4: Minimal Non-Root Production Runtime ──
FROM node:20-slim AS runtime
ARG STELLAR_CLI_VERSION=30.1.0
ENV NODE_ENV=production \
    STELLAR_NETWORK=testnet \
    STELLAR_RPC_URL=https://soroban-testnet.stellar.org \
    STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015" \
    PORT=4000 \
    AIRTRACE_EVAL_BIN=/app/bin/airtrace-eval \
    STELLAR_CLI_BIN=/usr/local/bin/stellar \
    AIRTRACE_STORE_PATH=/tmp/airtrace-data/store.json

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl libdbus-1-3 libudev1 \
 && curl -fsSL "https://github.com/stellar/stellar-cli/releases/download/v${STELLAR_CLI_VERSION}/stellar-cli-${STELLAR_CLI_VERSION}-x86_64-unknown-linux-gnu.tar.gz" \
    | tar -xz -C /usr/local/bin stellar \
 && chmod +x /usr/local/bin/stellar \
 && stellar --version \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY --from=rust-builder /build/prover/target/release/airtrace-eval /app/bin/airtrace-eval
COPY --from=frontend-builder /build/frontend/dist /app/frontend/dist
COPY --from=backend-builder /build/backend/node_modules /app/backend/node_modules
COPY --from=backend-builder /build/backend/dist /app/backend/dist
COPY backend/package.json /app/backend/package.json
COPY backend/db/schema.sql /app/backend/db/schema.sql
COPY docs/evidence/sample_pm25_groth16_proof_3_2_0.json /app/docs/evidence/sample_pm25_groth16_proof_3_2_0.json

RUN mkdir -p /tmp/airtrace-data /home/node/.config/stellar \
 && printf '[settings]\ndotenv_parent_resolution = false\n' > /home/node/.config/stellar/config.toml \
 && chown -R node:node /app /tmp/airtrace-data /home/node/.config
USER node

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" || exit 1

CMD ["node", "dist/server.js"]
