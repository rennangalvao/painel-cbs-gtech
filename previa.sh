#!/usr/bin/env bash
# Publica a prévia interna em http://cortex/api-ipr/ (Tailscale e rede de casa; D-geral-017).
# O Caddy não lê /storage/projects, por isso o build é copiado para /srv/api-ipr.
set -euo pipefail
cd "$(dirname "$0")"
npm test
BASE_PATH=/api-ipr/ npx astro build --outDir dist-cortex
sudo rsync -a --delete dist-cortex/ /srv/api-ipr/
echo "prévia: http://cortex/api-ipr/"
