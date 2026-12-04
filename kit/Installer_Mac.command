#!/bin/bash
# Roseau Gestion — installation sur Mac (double-cliquer ce fichier)
cd "$(dirname "$0")" || exit 1
clear
echo "=============================================="
echo "   Installation de Roseau Gestion (Mac)"
echo "=============================================="
echo
erreur() { echo; echo "❌ $1"; echo "   Que faire : $2"; echo; read -n 1 -s -r -p "Appuyez sur une touche pour fermer…"; exit 1; }

# 1. Node.js
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  echo "▶ Étape 1/4 : Node.js est absent ou trop ancien, téléchargement de Node.js 20…"
  curl -fL --progress-bar -o /tmp/node.pkg "https://nodejs.org/dist/v20.18.0/node-v20.18.0.pkg" || erreur "Téléchargement de Node.js impossible." "Vérifiez la connexion Internet, ou installez Node.js 20 depuis nodejs.org puis relancez."
  echo "  Votre mot de passe Mac va être demandé pour installer Node.js."
  sudo installer -pkg /tmp/node.pkg -target / || erreur "Installation de Node.js refusée." "Relancez et saisissez le mot de passe de votre session Mac."
  export PATH="/usr/local/bin:$PATH"
else
  echo "▶ Étape 1/4 : Node.js $(node -v) déjà présent ✓"
fi

# 2. Dépendances
echo "▶ Étape 2/4 : téléchargement des composants (environ 150 Mo, quelques minutes)…"
npm install --no-audit --no-fund || erreur "Téléchargement des composants impossible." "Vérifiez Internet et relancez. Si le problème continue, envoyez une photo de cette fenêtre."

# 3. Construction de l'application
echo "▶ Étape 3/4 : construction de l'application…"
npm run build-mac || erreur "La construction a échoué." "Envoyez une photo de cette fenêtre."

# 4. Installation dans Applications
echo "▶ Étape 4/4 : installation dans le dossier Applications…"
APPSRC="dist/Roseau Gestion-darwin-x64/Roseau Gestion.app"
[ -d "$APPSRC" ] || APPSRC="$(ls -d dist/*/Roseau\ Gestion.app | head -1)"
rm -rf "/Applications/Roseau Gestion.app"
ditto "$APPSRC" "/Applications/Roseau Gestion.app" || erreur "Copie dans Applications impossible." "Vérifiez les droits, ou glissez vous-même $APPSRC dans Applications."
xattr -cr "/Applications/Roseau Gestion.app" 2>/dev/null

echo
echo "✅ Roseau Gestion est installé dans Applications."
echo "   Vos données seront dans : Documents/Roseau Gestion"
echo
open "/Applications/Roseau Gestion.app"
read -n 1 -s -r -p "Appuyez sur une touche pour fermer…"
