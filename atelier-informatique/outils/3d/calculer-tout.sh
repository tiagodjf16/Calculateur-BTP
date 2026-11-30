#!/bin/sh
# Calcule toutes les images 3D du site, puis les met au format (finition.py).
# Compter environ deux heures et demie sur un processeur à 4 cœurs ; une image déjà calculée n'est pas refaite.
#
#   PYTHON=/chemin/vers/python   (un Python où « pip install bpy pillow numpy » a été fait)
#   RENDUS=/dossier/de/travail   (les PNG bruts, environ 400 Mo ; par défaut outils/3d/rendus)
#   sh outils/3d/calculer-tout.sh
set -e
ICI=$(cd "$(dirname "$0")" && pwd)
PYTHON=${PYTHON:-python3}
RENDUS=${RENDUS:-$ICI/rendus}

r() {
  "$PYTHON" "$ICI/rendre.py" "$@" 2>&1 | grep -E "^\[(rendu|déjà fait)\]|Error|Traceback|^  File " || true
}

# 1. la rotation complète de la tour noire (page d'accueil)
r tour --sortie "$RENDUS/tour" --images 72 --taille 840x840 --echantillons 48

# 2. les composants seuls
for p in carte-graphique carte-mere memoire processeur stockage alimentation refroidissement ventilateur boitier; do
  r piece --piece "$p" --nom "piece-$p" --sortie "$RENDUS/fixes" --taille 1024x820 --echantillons 56
done

# 3. la tour blanche
r vue --variante blanc --nom tour-blanche --sortie "$RENDUS/fixes" --taille 1024x1024 --echantillons 64
r vue --variante blanc --camera large --nom tour-blanche-large --sortie "$RENDUS/fixes" --taille 1600x1000 --echantillons 56

# 4. deux gros plans de l'intérieur et la tour noire en grand
r vue --camera gros-plan-haut --nom gros-plan-haut --sortie "$RENDUS/fixes" --taille 1600x720 --echantillons 64
r vue --camera gros-plan-bas --nom gros-plan-bas --sortie "$RENDUS/fixes" --taille 1600x720 --echantillons 64
r vue --camera large --nom tour-noire-large --sortie "$RENDUS/fixes" --taille 1600x1000 --echantillons 64

# 5. la vue éclatée, du PC monté aux pièces écartées
r eclate --sortie "$RENDUS/eclate" --images 20 --taille 1080x780 --echantillons 36

# 6. l'écran de la page « Sites web » (il affiche outils/3d/ecran.png, une capture de l'accueil)
r piece --piece ecran --nom ecran --sortie "$RENDUS/fixes" --taille 1024x820 --echantillons 56

"$PYTHON" "$ICI/finition.py" "$RENDUS"
