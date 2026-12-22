"""Convertit les rendus Blender et les images du site en WebP pour l'application.

Usage : python images.py <dossier des rendus> <dossier des images du site> <assets/img>
  rendus  : orbite/j_<angle>.png (48 vues), final/{podium,macro,or,etape,boule,tour}_*.png
  site    : logo.png, boutique/<produit>.jpg, yt_<id>.jpg
"""
import sys, re
from pathlib import Path
from PIL import Image

rendus, site, sortie = map(Path, sys.argv[1:4])
(sortie / 'orbite').mkdir(parents=True, exist_ok=True)
(sortie / 'prod').mkdir(exist_ok=True)
(sortie / 'yt').mkdir(exist_ok=True)

def webp(im, nom, q=74, **kw):
    im.save(sortie / nom, 'WEBP', quality=q, method=6, **kw)
    return (sortie / nom).stat().st_size

total = 0
# Orbite : la première vue est l'angle 325°, puis on tourne par pas de 7,5°.
vues = sorted((rendus / 'orbite').glob('j_*.png'), key=lambda p: (int(p.stem[2:]) - 325) % 360)
for i, p in enumerate(vues):
    total += webp(Image.open(p).convert('RGB'), f'orbite/{i:02d}.webp', q=82)
print(len(vues), 'vues en orbite')

for src, nom in [('podium_000', 'podium'), ('macro_330', 'macro'), ('or_030', 'or'), ('etape_145', 'etape1'), ('etape_250', 'etape2')]:
    p = rendus / 'final' / f'{src}.png'
    if p.exists():
        total += webp(Image.open(p).convert('RGB'), f'{nom}.webp', q=76)

p = rendus / 'final' / 'boule_045.png'
if p.exists():
    total += webp(Image.open(p).convert('RGBA').resize((232, 232), Image.LANCZOS), 'boule.webp', q=88)

tours = sorted((rendus / 'final').glob('tour_*.png'))
if tours:
    c = Image.open(tours[0]).width
    bande = Image.new('RGBA', (c * len(tours), c), (0, 0, 0, 0))
    for i, p in enumerate(tours):
        bande.paste(Image.open(p).convert('RGBA'), (i * c, 0))
    total += webp(bande, 'tour.webp', q=80)
    print(len(tours), 'vues de la boule qui tourne')

total += webp(Image.open(site / 'logo.png').convert('RGBA').resize((192, 192), Image.LANCZOS), 'logo.webp', q=90)
for p in sorted((site / 'boutique').glob('*.jpg')):
    total += webp(Image.open(p).convert('RGB'), f'prod/{p.stem}.webp', q=78)
for p in sorted(site.glob('yt_*.jpg')):
    total += webp(Image.open(p).convert('RGB'), f'yt/{p.stem[3:]}.webp', q=72)
print(f'{total / 1024:.0f} Ko')
