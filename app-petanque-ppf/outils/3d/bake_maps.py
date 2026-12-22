# Cartes de relief des boules (équirectangulaire) : stries gravées + poinçons.
import numpy as np
from PIL import Image, ImageDraw, ImageFont
W, H = 4096, 2048
R_MM = 37.0
lon = (np.arange(W) + 0.5) / W * 2 * np.pi - np.pi
lat = np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi
LON, LAT = np.meshgrid(lon, lat)
N = np.stack([np.cos(LAT) * np.cos(LON), np.cos(LAT) * np.sin(LON), np.sin(LAT)], -1)

def groove(axis, c, width_mm=0.95):
    a = np.array(axis, float); a /= np.linalg.norm(a)
    t = N @ a
    # distance angulaire -> mm sur la sphère
    d = np.abs(np.arcsin(np.clip(t, -1, 1)) - np.arcsin(c)) * R_MM
    hw = width_mm / 2
    g = np.clip(1 - d / hw, 0, 1)
    return g * g * (3 - 2 * g)  # profil arrondi

def stamp(text, lon_deg, lat_deg, h_mm=4.6, font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
    px_mm = W / (2 * np.pi * R_MM)
    size = int(h_mm * px_mm * 1.35)
    f = ImageFont.truetype(font, size)
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    x = (lon_deg + 180) / 360 * W; y = (90 - lat_deg) / 180 * H
    d.text((x, y), text, font=f, fill=255, anchor='mm')
    return np.asarray(img, np.float32) / 255

def design(name, grooves, stamps):
    g = np.zeros((H, W), np.float32)
    for ax, c in grooves:
        g = np.maximum(g, groove(ax, c))
    s = np.zeros((H, W), np.float32)
    for st in stamps:
        s = np.maximum(s, stamp(*st))
    # hauteur : 1 = surface, 0 = fond de strie (0,45 mm) ; poinçon moins profond
    h = 1 - np.maximum(g, s * 0.45)
    Image.fromarray((h * 65535).astype(np.uint16)).save(f'maps/{name}_h.png')
    m = np.maximum(g, s)
    Image.fromarray((m * 255).astype(np.uint8)).save(f'maps/{name}_m.png')
    Image.fromarray((m * 255).astype(np.uint8)).resize((1024, 512)).save(f'maps/{name}_apercu.png')
    print(name, 'ok')

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
d = 0.075
# A : trois ceintures de triples stries croisées (la boule du logo)
design('a', [(ax, c) for ax in (X, Y, Z) for c in (-d, 0, d)],
       [('690', 45, 38), ('PPF', -135, -38, 5.2)])
# B : cercles concentriques aux deux pôles + double ceinture
design('b', [(Z, c) for c in (0.045, -0.045, 0.78, 0.86, 0.925, -0.78, -0.86, -0.925)],
       [('700', 20, 30), ('K4', -160, -30)])
# C : stries simples en quartiers
design('c', [(X, 0), (Y, 0), (Z, 0), (Z, 0.52), (Z, -0.52)],
       [('680', 45, 24), ('M2', -135, -24)])
# D : lisse, poinçons seuls
design('d', [], [('710', 0, 12), ('PPF TOUR', 180, -10, 4.2)])
