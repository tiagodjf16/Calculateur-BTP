#!/usr/bin/env python3
"""
Prépare les photos du site : télécharge les originaux listés dans outils/photos.json,
les décline en plusieurs largeurs (JPEG et WebP) dans site/ressources/images/ et écrit
images.json, que le site lit pour afficher chaque photo avec son crédit.

    python3 outils/images.py            (réutilise les originaux déjà téléchargés)

Pour ajouter une de vos photos : posez le fichier dans outils/originaux/<nom>.jpg et ajoutez
une ligne {"nom": "<nom>", "alt": "description de la photo"} dans outils/photos.json.
"""
import json, os, subprocess, sys
from PIL import Image, ImageOps

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'site', 'ressources', 'images')
ORIGINAUX = os.environ.get('ORIGINAUX', os.path.join(ICI, 'originaux'))
LARGEURS = [640, 1024, 1600]

def telecharger(url, cible):
    if os.path.exists(cible) and os.path.getsize(cible) > 10000:
        return
    print('  téléchargement', url)
    subprocess.run(['curl', '-sSL', '--fail', '--retry', '3', '--retry-delay', '5', '-m', '180',
                    '-A', 'Mozilla/5.0 (compatible; preparation-images/1.0)', '-o', cible, url], check=True)

def principal():
    os.makedirs(ORIGINAUX, exist_ok=True)
    os.makedirs(SORTIE, exist_ok=True)
    photos = json.load(open(os.path.join(ICI, 'photos.json'), encoding='utf-8'))
    manifeste = {}
    for p in photos:
        source = os.path.join(ORIGINAUX, p['nom'] + '.jpg')
        if p.get('url'):
            telecharger(p['url'], source)
        if not os.path.exists(source):
            print('  original absent :', source); continue
        image = ImageOps.exif_transpose(Image.open(source)).convert('RGB')
        if p.get('cadre'):                      # recadrage facultatif : [gauche, haut, droite, bas] en fractions
            l, h, d, b = p['cadre']
            image = image.crop((int(l * image.width), int(h * image.height), int(d * image.width), int(b * image.height)))
        largeurs = [l for l in LARGEURS if l <= image.width] or [image.width]
        for l in largeurs:
            reduite = image.resize((l, round(image.height * l / image.width)), Image.LANCZOS)
            reduite.save(os.path.join(SORTIE, f"{p['nom']}-{l}.jpg"), 'JPEG', quality=80, optimize=True, progressive=True)
            reduite.save(os.path.join(SORTIE, f"{p['nom']}-{l}.webp"), 'WEBP', quality=78, method=6)
        fiche = {'largeurs': largeurs, 'largeur': largeurs[-1], 'hauteur': round(image.height * largeurs[-1] / image.width), 'alt': p.get('alt', '')}
        if p.get('auteur'):
            fiche['credit'] = f"Photo : {p['auteur']}, {p['licence']}, via Wikimedia Commons"
            fiche['page'] = p.get('page', '')
        manifeste[p['nom']] = fiche
        print('✓', p['nom'], largeurs)
    json.dump(manifeste, open(os.path.join(SORTIE, 'images.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    principal()
