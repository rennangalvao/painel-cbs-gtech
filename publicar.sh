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
# Token sem permissão de listar contas precisa do ID da conta (não é segredo; fica no mesmo .env).
CLOUDFLARE_ACCOUNT_ID="$(grep -E '^CLOUDFLARE_ACCOUNT_ID=' "$ENV_FILE" | cut -d= -f2- | tr -d "\"'\r " || true)"
[ -z "$CLOUDFLARE_ACCOUNT_ID" ] || export CLOUDFLARE_ACCOUNT_ID
npm test
npm run build
# O projeto já existe no Cloudflare (criado em 19/12/2026 com `pages project create --force`).
npx -y wrangler pages deploy dist --project-name "$PROJETO" --branch main --commit-dirty=true
