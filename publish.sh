#!/usr/bin/env bash
# Publica a calculadora: gera a pagina metodo, versiona os assets e copia
# para static/ e public/. Correr da raiz do projecto.
set -euo pipefail
cd "$(dirname "$0")"

python3 tools/gen_house.py > /tmp/house.out
python3 gen_metodo.py
python3 tools/version_assets.py
node app/test_model.mjs > /tmp/test_model.out
if grep -q FAIL /tmp/test_model.out; then
  echo "teste de paridade falhou"
  cat /tmp/test_model.out
  exit 1
fi

# Pasta do site Hugo onde a calculadora e publicada. Muda com SITE=... se for outra.
SITE="${SITE:-$HOME/docker/stacks/web/hugo-site}"
rsync -a --delete app/ "$SITE/static/calor/"
rsync -a --delete app/ "$SITE/public/calor/"
echo "publicado; teste de paridade ok"
