#!/bin/bash
# Recalcule toutes les images 3D de l'application (Blender en module Python, moteur Cycles, sans carte graphique).
#
# Préparation, dans ce dossier :
#   python -m venv venv && venv/bin/pip install bpy pillow numpy
#   ph/ : textures et ciel de polyhaven.com (licence CC0), en 4k
#         gravelly_sand_{Diffuse,nor_gl,Rough,Displacement}.jpg et piazza_martin_lutero_4k.hdr
#   venv/bin/python bake_maps.py        # stries et gravures des boules -> maps/
#
# Compter environ une minute par vue sur 4 cœurs.
set -e
cd "$(dirname "$0")"
P=venv/bin/python
J="LOOK=jour HROT=215"

# Accueil : 48 vues autour des boules, en partant de 325°
ANGLES=$(python3 -c "print(','.join(str((325 + i * 7.5) % 360) for i in range(48)))")
env $J SHOT=hero RES=640x800 SPP=48 ANGLES=$ANGLES OUT=out/orbite/j $P scene.py

# Classement, Web TV, Grande Finale, fiches d'étape
env $J SHOT=podium RES=900x600 SPP=64 ANGLES=0 OUT=out/final/podium $P scene.py
env $J SHOT=macro RES=800x800 SPP=64 ANGLES=330 OUT=out/final/macro $P scene.py
env $J SHOT=macro MFINI=or MMOTIF=a RES=900x600 SPP=64 ANGLES=30 OUT=out/final/or $P scene.py
env $J SHOT=hero RES=900x600 SPP=56 ANGLES=145,250 CDIST=0.62 OUT=out/final/etape $P scene.py

# Boule seule sur fond transparent : bouton Billets, puis 24 vues pour la boule qui tourne
env $J SHOT=seule NPEB=0 PN=300 ALPHA=1 TURN=1 FOC=226 TZ=0.037 RES=400x400 SPP=64 ANGLES=45 OUT=out/final/boule $P scene.py
env $J SHOT=seule NPEB=0 PN=300 ALPHA=1 TURN=1 FOC=226 TZ=0.037 RES=264x264 SPP=48 ANGLES=$(python3 -c "print(','.join(str(i * 15) for i in range(24)))") OUT=out/final/tour $P scene.py

# Puis : python ../images.py out <images du site> ../../assets/img && node ../build.mjs
