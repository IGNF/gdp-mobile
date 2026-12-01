#!/bin/bash
# Copie la source App Store vers Assets.xcassets (utilisé par Xcode / ios-deploy).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

SRC="${APP_DIR}/resources/apple_app_store_icon_1024.png"
DEST="${APP_DIR}/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"

if [[ ! -f "${SRC}" ]]; then
  echo "Erreur : fichier source absent : ${SRC}"
  exit 1
fi

if [[ ! -d "${APP_DIR}/ios" ]]; then
  echo "Erreur : dossier ios/ absent — lancez d'abord npm run setup-ios"
  exit 1
fi

cp "${SRC}" "${DEST}"
echo "Icône iOS mise à jour : ${DEST}"