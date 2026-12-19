#!/usr/bin/env bash
# Publica o site no Cloudflare Pages (D-api-ipr-005): testa, monta e envia o dist/.
# Uso: ./publicar.sh           publica
#      ./publicar.sh --checar  só confere se o token alcança o projeto
set -euo pipefail
cd "$(dirname "$0")"
PROJETO=painel-cbs-gtech
# Segredos ficam fora do projeto e de qualquer repositório: arquivo 600 em ~/.config (mesmo
# padrão de healthchecks.env e dev-monitor.token). Precisa de CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID.
SEGREDOS="${PAINEL_CBS_ENV:-$HOME/.config/painel-cbs.env}"
[ -r "$SEGREDOS" ] || { echo "✗ não achei $SEGREDOS"; exit 1; }
[ "$(stat -c %a "$SEGREDOS")" = 600 ] || { echo "✗ $SEGREDOS precisa ser 600 (chmod 600)"; exit 1; }
set -a; . "$SEGREDOS"; set +a
: "${CLOUDFLARE_API_TOKEN:?falta CLOUDFLARE_API_TOKEN em $SEGREDOS}" "${CLOUDFLARE_ACCOUNT_ID:?falta CLOUDFLARE_ACCOUNT_ID em $SEGREDOS}"
[ "${1:-}" = "--checar" ] && { npx -y wrangler pages project list 2>&1 | grep -E "$PROJETO|ERROR|error" ; exit; }
npm test
npm run build
# script embutido seria bloqueado pelo CSP e a tela pararia de funcionar sem aviso
! grep -rlE "<script type=\"module\">" dist || { echo "✗ há script embutido no HTML; o CSP vai bloquear"; exit 1; }
# O projeto já existe no Cloudflare (criado em 19/12/2026 com `pages project create --force`).
npx -y wrangler pages deploy dist --project-name "$PROJETO" --branch main --commit-dirty=true
