#!/usr/bin/env bash
# Le serveur 5G n'a souvent pas Internet : on construit les images ici, on les copie, on les charge là-bas.
#
#   ./deploy/5g/images-hors-ligne.sh exporter [complet|statique]   (machine avec Internet)
#   ./deploy/5g/images-hors-ligne.sh charger                        (serveur 5G, dans le dossier du .tar)
set -euo pipefail
cd "$(dirname "$0")/../.."

ARCHIVE=campus-guide-images.tar

case "${1:-}" in
  exporter)
    if [ "${2:-complet}" = "statique" ]; then
      docker compose -f deploy/5g/docker-compose.statique.yml build
      images="campus-guide-statique-campus-guide"
    else
      docker compose -f docker-compose.yml -f deploy/5g/docker-compose.5g.yml build
      docker pull postgres:17-alpine
      images="postgres:17-alpine $(docker compose -f docker-compose.yml -f deploy/5g/docker-compose.5g.yml config --images | grep '^campus-guide-' | tr '\n' ' ')"
    fi
    # shellcheck disable=SC2086
    docker save -o "$ARCHIVE" $images
    echo "Images enregistrées dans $ARCHIVE ($(du -h "$ARCHIVE" | cut -f1)) : $images"
    echo "Copiez ce fichier et le dossier du projet sur le serveur, puis : $0 charger"
    ;;
  charger)
    docker load -i "$ARCHIVE"
    echo "Images chargées. Lancez ensuite docker compose ... up -d (sans --build)."
    ;;
  *)
    sed -n '2,6p' "$0"; exit 1 ;;
esac
