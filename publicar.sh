#!/usr/bin/env bash
# Publica o site no Cloudflare Pages (D-api-ipr-005): testa, monta e envia o dist/.
# O token vem de Specter/.env (variável CLOUDFLARE_API_KEY) e só existe dentro deste processo.
set -euo pipefail
cd "$(dirname "$0")"
PROJETO=painel-cbs-gtech
ENV_FILE="${SPECTER_ENV:-/storage/projects/developer/Specter/.env}"
CLOUDFLARE_API_TOKEN="$(grep -E '^CLOUDFLARE_API_KEY=' "$ENV_FILE" | cut -d= -f2- | tr -d "\"'\r ")"
[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "✗ CLOUDFLARE_API_KEY não encontrado em $ENV_FILE"; exit 1; }
export CLOUDFLARE_API_TOKEN
npm test
npm run build
# criar o projeto falha se ele já existe; o deploy abaixo mostra qualquer erro de verdade
npx -y wrangler pages project create "$PROJETO" --production-branch main 2>&1 | tail -3 || true
npx -y wrangler pages deploy dist --project-name "$PROJETO" --branch main --commit-dirty=true
