#!/bin/bash
# Recalcule toutes les images 3D de l'application (Blender en module Python, moteur Cycles, sans carte graphique).
#
# Préparation, dans ce dossier :
#   python -m venv venv && venv/bin/pip install bpy pillow numpy
#   venv/bin/python bake_maps.py        # stries et gravures des boules -> maps/
#
# Compter environ une minute par vue sur 4 cœurs.
set -e
cd "$(dirname "$0")"
P=${PY:-venv/bin/python}
Q="SPP=56 SEUIL=0.012"

# Classement, Grande Finale, Web TV, fiches d'étape
env $Q SHOT=podium RES=1080x720 ANGLES=0 OUT=out/final/podium $P scene.py
env $Q SHOT=or RES=1080x720 ANGLES=-18 OUT=out/final/or $P scene.py
env $Q SHOT=macro RES=900x900 ANGLES=0 OUT=out/final/macro $P scene.py
env $Q SHOT=trio RES=1080x720 ANGLES=20 OUT=out/final/etape1 $P scene.py
env $Q SHOT=ligne RES=1080x720 ANGLES=-12 OUT=out/final/etape2 $P scene.py

# Boule seule sur fond transparent : 24 vues pour la boule qui tourne pendant le paiement
env SPP=40 SHOT=seule ALPHA=1 RES=264x264 ANGLES=$(python3 -c "print(','.join(str(i * 15) for i in range(24)))") OUT=out/final/tour $P scene.py

# Accueil : la boule tourne sur elle-même, 40 vues à partir de 225°, calculées du plus grossier au plus fin
# (un tour complet tous les 36°, puis tous les 18°, puis tous les 9°) : on peut assembler l'appli avant la fin.
ORDRE=$(python3 -c "
i=list(range(40)); o=[k for k in i if k%4==0]+[k for k in i if k%4==2]+[k for k in i if k%2==1]
print(','.join(str((225+9*k)%360) for k in o))")
env SPP=40 SEUIL=0.015 SHOT=hero RES=720x900 ANGLES=$ORDRE OUT=out/orbite/b $P scene.py

# Puis : python ../images.py out <images du site> ../../assets/img && node ../build.mjs
