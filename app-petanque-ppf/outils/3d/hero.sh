#!/bin/bash
# Les 40 vues de la boule de l'accueil, calculées du plus grossier au plus fin :
# un tour complet tous les 36°, puis tous les 18°, puis tous les 9°. Les vues déjà faites sont gardées.
cd "$(dirname "$0")"
P=${PY:-venv/bin/python}
ORDRE=$(python3 -c "
i=list(range(40)); o=[k for k in i if k%4==0]+[k for k in i if k%4==2]+[k for k in i if k%2==1]
print(','.join(str((225+9*k)%360) for k in o))")
env SPP=40 SEUIL=0.015 SHOT=hero RES=720x900 ANGLES=$ORDRE OUT=out/orbite/b $P scene.py
env SPP=56 SEUIL=0.012 SHOT=or RES=1080x720 ANGLES=-18 FORCE=1 OUT=out/final/or $P scene.py
