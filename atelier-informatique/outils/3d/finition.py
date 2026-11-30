"""
Met au format du site les images calculées par rendre.py.

    python finition.py <dossier des rendus>

- tour/t-NNN.png    -> site/ressources/images/3d/tour/g-NNN.webp (840 px) et p-NNN.webp (480 px, téléphones)
- eclate/e-NNN.png  -> site/ressources/images/3d/eclate/g-NN.webp et p-NN.webp, plus les repères des étiquettes
- fixes/<nom>.png   -> site/ressources/images/3d/<nom>-<largeur>.webp et .jpg

Les bords des séquences et des pièces seules sont fondus au noir : posées sur le fond sombre du site
(mode de fusion « écran »), elles n'ont plus de cadre. Écrit rendus.json (images fixes) et sequences.json.
Les rendus sont lus en 16 bits et tramés avant le passage en 8 bits, pour éviter les bandes dans les dégradés sombres.
Les fichiers déjà à jour ne sont pas refaits.
"""
import glob
import json
import os
import sys

import bpy
import numpy as np
from PIL import Image, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, '..', '..', 'site', 'ressources', 'images', '3d'))
LARGEURS = [640, 1024, 1600]

# Images fixes : texte alternatif, et fondu des bords (None = image pleine, pour les bandeaux)
FIXES = {
    'tour-noire-large': ('Tour gaming noire à parois de verre, ventilateurs éclairés en bleu glacé et violet', (0.80, 1.0)),
    'tour-blanche': ('Tour gaming blanche à parois de verre, vue de trois quarts', (0.76, 1.0)),
    'tour-blanche-large': ('Tour gaming blanche à parois de verre, éclairage bleu et violet', (0.80, 1.0)),
    'gros-plan-haut': ('Intérieur du PC : pompe de watercooling, barrettes de mémoire et câbles gainés', None),
    'gros-plan-bas': ('Intérieur du PC : ventilateurs éclairés et bas de la carte mère', None),
    'piece-carte-graphique': ('Carte graphique à trois ventilateurs', (0.74, 1.0)),
    'piece-carte-mere': ('Carte mère avec son processeur et quatre barrettes de mémoire', (0.74, 1.0)),
    'piece-memoire': ('Quatre barrettes de mémoire vive éclairées', (0.74, 1.0)),
    'piece-processeur': ('Processeur vu de dessus', (0.74, 1.0)),
    'piece-stockage': ('SSD NVMe au format M.2', (0.74, 1.0)),
    'piece-alimentation': ('Bloc d\'alimentation modulaire', (0.74, 1.0)),
    'piece-refroidissement': ('Watercooling tout-en-un : pompe, tuyaux et radiateur à trois ventilateurs', (0.74, 1.0)),
    'piece-ventilateur': ('Trois ventilateurs de boîtier éclairés', (0.74, 1.0)),
    'piece-boitier': ('Boîtier vitré équipé de ses ventilateurs', (0.74, 1.0)),
    'ecran': ('Écran affichant un site web', (0.76, 1.0)),
}


def lire(chemin):
    """PNG 16 bits -> tableau (hauteur, largeur, 3) de flottants entre 0 et 1."""
    image = bpy.data.images.load(chemin)
    image.colorspace_settings.name = 'Non-Color'
    l, h = image.size
    pixels = np.empty(l * h * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(h, l, 4)[::-1, :, :3].copy()


def fondre(tableau, debut, fin, puissance=3.0):
    """Fond les bords au noir (ellipse « carrée » : les coins partent d'abord)."""
    h, l = tableau.shape[:2]
    u = np.abs(np.linspace(-1, 1, l))[None, :]
    v = np.abs(np.linspace(-1, 1, h))[:, None]
    r = (u ** puissance + v ** puissance) ** (1 / puissance)
    t = np.clip((r - debut) / (fin - debut), 0, 1)
    return tableau * (1 - t * t * (3 - 2 * t))[:, :, None]


def huit_bits(tableau, graine=0):
    """Tramage triangulaire d'un demi-pas avant d'arrondir : plus de bandes dans les dégradés."""
    alea = np.random.default_rng(graine)
    bruit = alea.random(tableau.shape, dtype=np.float32) + alea.random(tableau.shape, dtype=np.float32) - 1.0
    return Image.fromarray(np.clip(tableau * 255.0 + bruit * 0.5 + 0.5, 0, 255).astype(np.uint8), 'RGB')


def a_jour(source, cibles):
    return all(os.path.exists(c) and os.path.getmtime(c) >= os.path.getmtime(source) for c in cibles)


def reduire(image, largeur):
    """Met à la largeur voulue, puis redonne du piqué (le débruitage du rendu adoucit les détails)."""
    if largeur >= image.width:
        return image.filter(ImageFilter.UnsharpMask(radius=1.3, percent=90, threshold=1))
    reduite = image.resize((largeur, round(image.height * largeur / image.width)), Image.LANCZOS)
    return reduite.filter(ImageFilter.UnsharpMask(radius=0.8, percent=55, threshold=1))


def sequence(rendus, nom, prefixe, tailles, fondu, qualite=(80, 76)):
    sources = sorted(glob.glob(os.path.join(rendus, nom, prefixe + '-*.png')))
    if not sources:
        return None
    dossier = os.path.join(SORTIE, nom)
    os.makedirs(dossier, exist_ok=True)
    dims = None
    for i, source in enumerate(sources):
        cibles = [os.path.join(dossier, f'{t}-{i:03d}.webp') for t in tailles]
        if not a_jour(source, cibles):
            image = huit_bits(fondre(lire(source), *fondu), i)
            for (t, largeur), cible, q in zip(tailles.items(), cibles, qualite):
                reduire(image, largeur).save(cible, 'WEBP', quality=q, method=6)
        if dims is None:
            with Image.open(cibles[0]) as im:
                dims = im.size
    print(f'✓ {nom} : {len(sources)} images')
    return {'images': len(sources), 'largeur': dims[0], 'hauteur': dims[1], 'tailles': tailles}


def fixes(rendus):
    manifeste = {}
    for nom, (alt, fondu) in FIXES.items():
        source = os.path.join(rendus, 'fixes', nom + '.png')
        if not os.path.exists(source):
            continue
        with Image.open(source) as im:
            l0, h0 = im.size
        largeurs = [l for l in LARGEURS if l <= l0] or [l0]
        cibles = [os.path.join(SORTIE, f'{nom}-{l}.{ext}') for l in largeurs for ext in ('webp', 'jpg')]
        if not a_jour(source, cibles):
            tableau = lire(source)
            if fondu:
                tableau = fondre(tableau, *fondu)
            image = huit_bits(tableau)
            for l in largeurs:
                reduite = reduire(image, l)
                reduite.save(os.path.join(SORTIE, f'{nom}-{l}.webp'), 'WEBP', quality=82, method=6)
                reduite.save(os.path.join(SORTIE, f'{nom}-{l}.jpg'), 'JPEG', quality=84, optimize=True, progressive=True)
        manifeste['3d/' + nom] = {'largeurs': largeurs, 'largeur': largeurs[-1], 'hauteur': round(h0 * largeurs[-1] / l0), 'alt': alt}
        print('✓', nom, largeurs)
    return manifeste


def principal():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    rendus = sys.argv[-1]
    os.makedirs(SORTIE, exist_ok=True)
    sequences = {}
    tour = sequence(rendus, 'tour', 't', {'g': 840, 'p': 480}, (0.74, 1.0))
    if tour:
        sequences['tour'] = tour
    eclate = sequence(rendus, 'eclate', 'e', {'g': 1080, 'p': 640}, (0.84, 1.0), (80, 76))
    if eclate:
        reperes = os.path.join(rendus, 'eclate', 'reperes.json')
        if os.path.exists(reperes):
            eclate['reperes'] = json.load(open(reperes, encoding='utf-8'))
        sequences['eclate'] = eclate
    json.dump(sequences, open(os.path.join(SORTIE, 'sequences.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(fixes(rendus), open(os.path.join(SORTIE, 'rendus.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    principal()
