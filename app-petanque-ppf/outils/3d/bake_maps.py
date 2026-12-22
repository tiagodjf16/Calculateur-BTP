# Cartes de relief des boules (projection équirectangulaire, 8k) : stries fines et gravures frappées.
# Usage : python bake_maps.py   -> maps/{a,b,c,d}_h.png (hauteur 16 bits) et _m.png (masque du creux)
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ICI = os.path.dirname(os.path.abspath(__file__))
W, H = 8192, 4096
R_MM = 37.0
PX_MM = W / (2 * np.pi * R_MM)          # pixels par millimètre à l'équateur
lon = ((np.arange(W) + 0.5) / W * 2 * np.pi - np.pi).astype(np.float32)
lat = (np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi).astype(np.float32)
LON, LAT = np.meshgrid(lon, lat)
N = np.stack([np.cos(LAT) * np.cos(LON), np.cos(LAT) * np.sin(LON), np.sin(LAT)], -1)
FONTE = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'

def strie(axe, c, largeur_mm=0.55):
    """Cercle gravé : plan perpendiculaire à `axe`, à la hauteur c (sinus de la latitude)."""
    a = np.array(axe, np.float32); a /= np.linalg.norm(a)
    d = np.abs(np.arcsin(np.clip(N @ a, -1, 1)) - np.arcsin(c)) * R_MM
    g = np.clip(1 - d / (largeur_mm / 2), 0, 1)
    return g * g * (3 - 2 * g)

def frappe(texte, lon_deg, lat_deg, h_mm=4.2, espace=0.06):
    """Texte frappé, corrigé de l'étirement de la projection à cette latitude."""
    taille = int(h_mm * PX_MM / 0.72)
    f = ImageFont.truetype(FONTE, taille)
    # dessin à plat, lettre par lettre pour maîtriser l'approche
    larg = [f.getlength(ch) for ch in texte]; pas = taille * espace
    lw = int(sum(larg) + pas * (len(texte) - 1)) + 8; lh = int(taille * 1.3)
    im = Image.new('L', (lw, lh), 0); d = ImageDraw.Draw(im); x = 4
    for ch, w in zip(texte, larg):
        d.text((x, lh / 2), ch, font=f, fill=255, anchor='lm'); x += w + pas
    im = im.resize((int(lw / np.cos(np.radians(lat_deg))), lh), Image.LANCZOS)
    plein = Image.new('L', (W, H), 0)
    cx = (lon_deg + 180) / 360 * W; cy = (90 - lat_deg) / 180 * H
    plein.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)))
    plein = plein.filter(ImageFilter.GaussianBlur(1.6))      # bords de frappe légèrement arrondis
    return np.asarray(plein, np.float32) / 255

def boule(nom, stries, frappes, largeur=0.55):
    g = np.zeros((H, W), np.float32)
    for axe, c in stries:
        g = np.maximum(g, strie(axe, c, largeur))
    s = np.zeros((H, W), np.float32)
    for fr in frappes:
        s = np.maximum(s, frappe(*fr))
    h = 1 - np.maximum(g, s * 0.7)                # 1 = surface, 0 = fond de strie
    Image.fromarray((h * 65535).astype(np.uint16)).save(os.path.join(ICI, 'maps', nom + '_h.png'))
    m = np.maximum(g, s)
    Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(ICI, 'maps', nom + '_m.png'))
    Image.fromarray((m * 255).astype(np.uint8)).resize((1024, 512)).save(os.path.join(ICI, 'maps', nom + '_apercu.png'))
    print(nom, 'ok', flush=True)

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
d = 0.052
# A : trois ceintures de triples stries fines, croisées
boule('a', [(ax, c) for ax in (X, Y, Z) for c in (-d, 0, d)],
      [('710', 45, 30, 5.6), ('PPF', -135, -30, 6.0), ('J27', 135, -30, 4.0)])
# B : double ceinture et cercles concentriques aux deux pôles
boule('b', [(Z, c) for c in (0.032, -0.032, 0.80, 0.86, 0.915, -0.80, -0.86, -0.915)],
      [('700', 20, 24, 5.6), ('PPF', -160, -24, 6.0), ('K04', 110, 24, 4.0)])
# C : une strie par axe et deux tropiques
boule('c', [(X, 0), (Y, 0), (Z, 0), (Z, 0.5), (Z, -0.5)],
      [('690', 45, 22, 5.6), ('PPF', -135, -22, 6.0), ('M12', 135, 22, 4.0)])
# D : lisse, gravures seules
boule('d', [], [('710', 0, 14, 6.4), ('PPF TOUR', 0, -11, 3.8, 0.12), ('H31', 180, 0, 4.0)])
