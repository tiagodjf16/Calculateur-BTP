# Studio noir (Blender / Cycles) : boules carbone, but en buis, sol sombre satiné, boîtes à lumière.
# Usage : SHOT=hero RES=640x800 SPP=64 ANGLES=0,15 OUT=out/essai venv/bin/python scene.py
# L'appareil et les lumières ne bougent pas : ANGLES fait tourner le plateau qui porte les boules.
import bpy, bmesh, os, math
import numpy as np
from mathutils import Vector, Euler

ICI = os.path.dirname(os.path.abspath(__file__))
E = os.environ.get
SHOT = E('SHOT', 'hero')
RW, RH = [int(v) for v in E('RES', '400x500').split('x')]
SPP = int(E('SPP', '48'))
ANGLES = [float(a) for a in E('ANGLES', '0').split(',')]
OUT = E('OUT', os.path.join(ICI, 'out', 'essai'))
ALPHA = bool(E('ALPHA'))
R = 0.037      # boule de 74 mm
RB = 0.015     # but de 30 mm

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- rendu
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SPP
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = float(E('SEUIL', '0.01'))
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('denoiser', e)
sc.cycles.max_bounces = 8
sc.cycles.glossy_bounces = 6
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.cycles.sample_clamp_indirect = 6.0
sc.render.threads_mode = 'FIXED'; sc.render.threads = int(E('THREADS', '4'))
sc.render.use_persistent_data = True
sc.render.resolution_x = RW; sc.render.resolution_y = RH; sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA' if ALPHA else 'RGB'
sc.render.film_transparent = ALPHA
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = E('LOOKCM', 'AgX - High Contrast')
except Exception as e: print('look', e)
sc.view_settings.exposure = float(E('EXPO', '0'))

world = bpy.data.worlds.new('monde'); sc.world = world; world.use_nodes = True
bgn = world.node_tree.nodes['Background']
bgn.inputs['Color'].default_value = (0.5, 0.55, 0.65, 1); bgn.inputs['Strength'].default_value = float(E('AMB', '0.004'))

# ---------- utilitaires
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; n.clear()
    return m, n, m.node_tree.links

def math_node(n, l, op, *vals, clamp=False):
    nd = n.new('ShaderNodeMath'); nd.operation = op; nd.use_clamp = clamp
    for i, v in enumerate(vals):
        if v is None: continue
        if isinstance(v, (int, float)): nd.inputs[i].default_value = v
        else: l.new(v, nd.inputs[i])
    return nd.outputs[0]

def img(path, colorspace='Non-Color'):
    im = bpy.data.images.load(path); im.colorspace_settings.name = colorspace; return im

def uv_sphere(name, radius, seg=256, rings=128):
    me = bpy.data.meshes.new(name); b = bmesh.new(); b.loops.layers.uv.new('UVMap')
    bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=rings, radius=radius, calc_uvs=True)
    b.to_mesh(me); b.free()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

# ---------- sol : pierre sombre satinée, reflets flous
sm, n, l = new_mat('sol')
tc = n.new('ShaderNodeTexCoord')
g1 = n.new('ShaderNodeTexNoise'); g1.inputs['Scale'].default_value = 6; g1.inputs['Detail'].default_value = 5; g1.inputs['Roughness'].default_value = 0.6
g2 = n.new('ShaderNodeTexNoise'); g2.inputs['Scale'].default_value = 2600; g2.inputs['Detail'].default_value = 3
l.new(tc.outputs['Object'], g1.inputs['Vector']); l.new(tc.outputs['Object'], g2.inputs['Vector'])
rg = n.new('ShaderNodeMapRange'); rg.inputs['From Min'].default_value = 0.3; rg.inputs['From Max'].default_value = 0.7
rg.inputs['To Min'].default_value = float(E('SOLR', '0.30')); rg.inputs['To Max'].default_value = float(E('SOLR', '0.30')) + 0.16
l.new(g1.outputs['Fac'], rg.inputs['Value'])
bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = float(E('SOLB', '0.12')); bp.inputs['Distance'].default_value = 0.0002; l.new(g2.outputs['Fac'], bp.inputs['Height'])
sp = n.new('ShaderNodeBsdfPrincipled'); v = float(E('SOLV', '0.007')); sp.inputs['Base Color'].default_value = (v, v, v * 1.06, 1)
l.new(rg.outputs[0], sp.inputs['Roughness']); l.new(bp.outputs['Normal'], sp.inputs['Normal'])
sp.inputs['Specular IOR Level'].default_value = float(E('SOLS', '0.18'))
so = n.new('ShaderNodeOutputMaterial'); l.new(sp.outputs['BSDF'], so.inputs['Surface'])
me = bpy.data.meshes.new('sol'); me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
sol = bpy.data.objects.new('sol', me); sc.collection.objects.link(sol); me.materials.append(sm)
if ALPHA: sol.visible_camera = False

# ---------- matière des boules
FINI = {  # couleur du métal, rugosité, anisotropie (traces de tournage)
    'carbone': ((0.165, 0.17, 0.182), 0.24, 0.50),
    'inox':    ((0.70, 0.71, 0.72), 0.23, 0.50),
    'or':      ((1.0, 0.64, 0.20), 0.20, 0.40),
    'bronze':  ((0.66, 0.33, 0.15), 0.25, 0.45),
}
def boule_mat(motif, fini):
    col, rough, aniso = FINI[fini]
    rough = float(E('BR', rough)); aniso = float(E('BA', aniso))
    m, n, l = new_mat(f'boule_{motif}_{fini}')
    tcn = n.new('ShaderNodeTexCoord')
    th = n.new('ShaderNodeTexImage'); th.image = img(os.path.join(ICI, 'maps', motif + '_h.png')); th.interpolation = 'Cubic'
    tm = n.new('ShaderNodeTexImage'); tm.image = img(os.path.join(ICI, 'maps', motif + '_m.png')); tm.interpolation = 'Cubic'
    l.new(tcn.outputs['UV'], th.inputs['Vector']); l.new(tcn.outputs['UV'], tm.inputs['Vector'])
    creux = tm.outputs['Color']
    # traces de doigts (grandes taches douces) et lignes de tournage (bandes fines autour de l'axe)
    n1 = n.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 70; n1.inputs['Detail'].default_value = 5; n1.inputs['Roughness'].default_value = 0.55
    n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 300; n2.inputs['Detail'].default_value = 2
    mpn = n.new('ShaderNodeMapping'); mpn.inputs['Scale'].default_value = (0.4, 0.4, 40)
    l.new(tcn.outputs['Object'], n1.inputs['Vector']); l.new(tcn.outputs['Object'], mpn.inputs['Vector']); l.new(mpn.outputs['Vector'], n2.inputs['Vector'])
    r1 = math_node(n, l, 'MULTIPLY_ADD', n1.outputs['Fac'], 0.12, rough - 0.06)
    r2 = math_node(n, l, 'MULTIPLY_ADD', n2.outputs['Fac'], 0.05, r1)
    rfin = n.new('ShaderNodeMix'); rfin.data_type = 'FLOAT'; l.new(creux, rfin.inputs[0]); l.new(r2, rfin.inputs[2]); rfin.inputs[3].default_value = 0.62
    # teinte : très légère patine, creux plus sombres
    n4 = n.new('ShaderNodeTexNoise'); n4.inputs['Scale'].default_value = 22; n4.inputs['Detail'].default_value = 3; l.new(tcn.outputs['Object'], n4.inputs['Vector'])
    pat = n.new('ShaderNodeMix'); pat.data_type = 'RGBA'; l.new(n4.outputs['Fac'], pat.inputs[0])
    pat.inputs[6].default_value = (col[0] * 0.92, col[1] * 0.93, col[2] * 0.97, 1); pat.inputs[7].default_value = (col[0] * 1.08, col[1] * 1.05, col[2] * 1.0, 1)
    cfin = n.new('ShaderNodeMix'); cfin.data_type = 'RGBA'; l.new(creux, cfin.inputs[0]); l.new(pat.outputs[2], cfin.inputs[6])
    cfin.inputs[7].default_value = (col[0] * 0.35, col[1] * 0.35, col[2] * 0.35, 1)
    b1 = n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 1.0; b1.inputs['Distance'].default_value = float(E('PROF', '0.00032')); l.new(th.outputs['Color'], b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = float(E('TOUR', '0.07')); b2.inputs['Distance'].default_value = 0.00005
    l.new(n2.outputs['Fac'], b2.inputs['Height']); l.new(b1.outputs['Normal'], b2.inputs['Normal'])
    tg = n.new('ShaderNodeTangent'); tg.direction_type = 'RADIAL'; tg.axis = 'Z'
    metal = n.new('ShaderNodeBsdfPrincipled'); metal.inputs['Metallic'].default_value = 1.0
    metal.inputs['Anisotropic'].default_value = aniso; l.new(tg.outputs['Tangent'], metal.inputs['Tangent'])
    l.new(cfin.outputs[2], metal.inputs['Base Color']); l.new(rfin.outputs[0], metal.inputs['Roughness']); l.new(b2.outputs['Normal'], metal.inputs['Normal'])
    o = n.new('ShaderNodeOutputMaterial'); l.new(metal.outputs['BSDF'], o.inputs['Surface'])
    return m

def but_mat():
    """Buis verni : veines fines, vernis satiné."""
    m, n, l = new_mat('but')
    tcn = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 0.25); l.new(tcn.outputs['Object'], mp.inputs['Vector'])
    wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.inputs['Scale'].default_value = 420; wv.inputs['Distortion'].default_value = 9; wv.inputs['Detail'].default_value = 3; wv.inputs['Detail Scale'].default_value = 1.4
    l.new(mp.outputs['Vector'], wv.inputs['Vector'])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900; nz.inputs['Detail'].default_value = 4; l.new(mp.outputs['Vector'], nz.inputs['Vector'])
    c = n.new('ShaderNodeMix'); c.data_type = 'RGBA'; l.new(wv.outputs['Fac'], c.inputs[0])
    c.inputs[6].default_value = (0.74, 0.45, 0.14, 1); c.inputs[7].default_value = (0.60, 0.33, 0.09, 1)
    c2 = n.new('ShaderNodeMix'); c2.data_type = 'RGBA'; c2.blend_type = 'MULTIPLY'; c2.inputs[0].default_value = 0.25
    l.new(c.outputs[2], c2.inputs[6]); l.new(nz.outputs['Color'], c2.inputs[7])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.08; bp.inputs['Distance'].default_value = 0.0002; l.new(wv.outputs['Fac'], bp.inputs['Height'])
    p = n.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = 0.42
    l.new(c2.outputs[2], p.inputs['Base Color']); l.new(bp.outputs['Normal'], p.inputs['Normal'])
    try: p.inputs['Coat Weight'].default_value = 0.7; p.inputs['Coat Roughness'].default_value = 0.16
    except Exception as e: print('coat', e)
    o = n.new('ShaderNodeOutputMaterial'); l.new(p.outputs['BSDF'], o.inputs['Surface'])
    return m

def socle_mat():
    m, n, l = new_mat('socle')
    p = n.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (0.016, 0.016, 0.018, 1); p.inputs['Roughness'].default_value = 0.22
    try: p.inputs['Coat Weight'].default_value = 0.5; p.inputs['Coat Roughness'].default_value = 0.08
    except Exception as e: print('coat', e)
    o = n.new('ShaderNodeOutputMaterial'); l.new(p.outputs['BSDF'], o.inputs['Surface'])
    return m

# ---------- plateau tournant
plateau = bpy.data.objects.new('plateau', None); sc.collection.objects.link(plateau)
sujets = bpy.data.collections.new('sujets')
def pose(ob): ob.parent = plateau; sujets.objects.link(ob)

ROTS = {'a': (0.62, 0.30, 0.6), 'b': (1.15, 0.25, 2.2), 'c': (0.7, -0.5, 1.0), 'd': (0.0, 0.0, 0.0)}
def boule(x, y, motif, fini, z=0.0, rot=None, seg=256):
    ob = uv_sphere('boule', R, seg, seg // 2)
    ob.location = (x, y, z + R)
    ob.rotation_euler = Euler(rot or ROTS[motif], 'XYZ')
    ob.data.materials.append(boule_mat(motif, fini)); pose(ob); return ob

def but(x, y, z=0.0, fixe=False):
    ob = uv_sphere('but', RB, 128, 64); ob.location = (x, y, z + RB); ob.rotation_euler = (0.5, 0.9, 0.3)
    ob.data.materials.append(but_mat())
    if fixe: sujets.objects.link(ob)      # reste en place quand la boule tourne
    else: pose(ob)
    return ob

def socle(x, y, h, r=0.052):
    me = bpy.data.meshes.new('socle'); b = bmesh.new()
    bmesh.ops.create_cone(b, cap_ends=True, segments=128, radius1=r, radius2=r, depth=h)
    b.to_mesh(me); b.free()
    ob = bpy.data.objects.new('socle', me); sc.collection.objects.link(ob); ob.location = (x, y, h / 2)
    bv = ob.modifiers.new('biseau', 'BEVEL'); bv.width = 0.0016; bv.segments = 4; bv.limit_method = 'ANGLE'
    for p in me.polygons: p.use_smooth = True
    try: me.use_auto_smooth = True
    except Exception: pass
    ws = ob.modifiers.new('lisse', 'WEIGHTED_NORMAL'); ws.keep_sharp = True
    me.materials.append(socle_mat()); pose(ob); return ob

FI = E('FINI', 'carbone'); MO = E('MOTIF', 'a')
if SHOT in ('hero', 'or'):
    rz = math.radians(float(E('RZ', '0')))
    boule(0, 0, MO, 'or' if SHOT == 'or' else FI, rot=(ROTS[MO][0], ROTS[MO][1], ROTS[MO][2] + rz))
    a = math.radians(float(E('BUTA', '-52')))
    but((R + RB + 0.0004) * math.cos(a), (R + RB + 0.0004) * math.sin(a), fixe=True)
elif SHOT == 'trio':
    boule(0.058, -0.012, 'a', FI); boule(-0.095, 0.035, 'b', FI); boule(0.030, 0.125, 'd', FI, rot=(0.3, 0.2, -1.2))
    but(0.0, 0.0)
elif SHOT == 'ligne':
    boule(0.0, 0.0, 'c', FI); boule(0.070, 0.105, 'a', FI); boule(0.140, 0.215, 'b', FI)
    but(-0.060, -0.030)
elif SHOT == 'podium':
    socle(0, 0, 0.058); socle(-0.108, 0.01, 0.036); socle(0.108, 0.01, 0.018)
    boule(0, 0, 'a', 'or', z=0.058); boule(-0.108, 0.01, 'b', 'inox', z=0.036); boule(0.108, 0.01, 'c', 'bronze', z=0.018)
elif SHOT == 'macro':
    boule(0, 0, 'd', FI, rot=(0.0, 0.0, math.radians(float(E('RZ', '-97')))), seg=512)
    but(0.047, 0.030)
elif SHOT == 'seule':
    boule(0, 0, MO, FI)
else:
    raise SystemExit('SHOT inconnu')

# ---------- boîtes à lumière : plans émissifs au dégradé doux, vus dans les reflets seulement
def boite(name, loc, cible, larg, haut, force, couleur=(1, 1, 1), dur=0.55, sans_sol=False):
    me = bpy.data.meshes.new(name); me.from_pydata([(-larg / 2, -haut / 2, 0), (larg / 2, -haut / 2, 0), (larg / 2, haut / 2, 0), (-larg / 2, haut / 2, 0)], [], [(0, 1, 2, 3)])
    uvl = me.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector(cible) - Vector(loc)).to_track_quat('Z', 'Y').to_euler()
    m, n, l = new_mat(name)
    tcn = n.new('ShaderNodeTexCoord'); sx = n.new('ShaderNodeSeparateXYZ'); l.new(tcn.outputs['UV'], sx.inputs[0])
    def bord(u):   # 0 au bord, 1 au centre
        a = math_node(n, l, 'MULTIPLY_ADD', u, 2, -1); a = math_node(n, l, 'ABSOLUTE', a)
        a = math_node(n, l, 'SUBTRACT', 1, a); return math_node(n, l, 'POWER', a, dur, clamp=True)
    f = math_node(n, l, 'MULTIPLY', bord(sx.outputs['X']), bord(sx.outputs['Y']))
    geo = n.new('ShaderNodeNewGeometry'); f = math_node(n, l, 'MULTIPLY', f, math_node(n, l, 'SUBTRACT', 1, geo.outputs['Backfacing']))
    em = n.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*couleur, 1)
    l.new(math_node(n, l, 'MULTIPLY', f, force), em.inputs['Strength'])
    o = n.new('ShaderNodeOutputMaterial'); l.new(em.outputs['Emission'], o.inputs['Surface'])
    me.materials.append(m); ob.visible_camera = False
    if sans_sol and not E('TOUT'): ob.light_linking.receiver_collection = sujets
    return ob

K = float(E('LK', '1'))
BLEU = (0.16, 0.40, 1.0)
if SHOT == 'podium': C = (0, 0, 0.07)
else: C = (0, 0, R)
boite('haut', (-0.10, 0.10, 0.60), C, 0.62, 0.46, 26 * K * float(E('LH', '1')), (1.0, 0.98, 0.96), 0.7)
boite('bande_g', (-0.50, -0.22, 0.30), C, 0.16, 0.90, 40 * K * float(E('LG', '1')), (1.0, 0.99, 0.97), 0.5, sans_sol=True)
boite('bande_d', (0.50, 0.42, 0.22), C, 0.10, 0.70, 70 * K * float(E('LB', '1')), BLEU, 0.5, sans_sol=True)
# Contre-jour rouge à gauche, liseré bleu à droite, lumière blanche au-dessus : les trois couleurs du logo PPF.
ROUGE = (1.0, 0.03, 0.07)
boite('contre', (float(E('CX', '-0.42')), float(E('CY', '0.62')), float(E('CZ', '0.24'))), C, float(E('CW', '0.2')), 0.62, 30 * K * float(E('LC', '1.3')), ROUGE if E('TRI', '1') != '0' else (1.0, 0.97, 0.93), 0.5, sans_sol=True)
boite('face', (0.30, -1.0, 0.16), C, 0.9, 0.4, 0.5 * K * float(E('LF', '1')), (0.9, 0.94, 1.0))

# ---------- appareil
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
CAMS = {  # distance, élévation (°), azimut (°), focale, cible, mise au point, ouverture
    'hero':   (0.56, 13, 0, 135, (0.004, 0.0, 0.024), (0.0, -0.030, 0.040), 9.0),
    'or':     (0.56, 11, 0, 120, (0.012, 0.0, 0.034), (0.0, -0.030, 0.040), 8.0),
    'trio':   (0.72, 8, 0, 85, (-0.012, 0.030, 0.032), (0.03, -0.02, 0.035), 6.3),
    'ligne':  (0.52, 7, 0, 85, (0.040, 0.050, 0.032), (0.0, -0.03, 0.037), 8.0),
    'podium': (0.86, 6, 0, 85, (0.0, 0.0, 0.064), (0.0, -0.03, 0.09), 8.0),
    'macro':  (0.30, 3, 0, 105, (0.008, 0.0, 0.037), (0.0, -0.036, 0.038), 9.0),
    'seule':  (0.47, 20, 0, 226, (0.0, 0.0, R), (0.0, 0.0, R), 22),
}
DIST, EL, AZ, FOC, TGT, FPT, FST = CAMS[SHOT]
DIST = float(E('CDIST', DIST)); EL = float(E('CEL', EL)); AZ = float(E('CAZ', AZ)); FOC = float(E('FOC', FOC)); FST = float(E('FSTOP', FST))
TGT = (float(E('TX', TGT[0])), float(E('TY', TGT[1])), float(E('TZ', TGT[2])))
cd.lens = FOC; cd.sensor_width = 36; cd.sensor_fit = 'AUTO'; cd.clip_start = 0.01; cd.clip_end = 200
cd.dof.use_dof = SHOT != 'seule'; cd.dof.aperture_fstop = FST
try: cd.dof.aperture_blades = 9
except Exception: pass
fo = bpy.data.objects.new('focus', None); sc.collection.objects.link(fo); fo.location = FPT; cd.dof.focus_object = fo
el = math.radians(EL); t = math.radians(AZ - 90)      # azimut 0 = appareil au sud (-Y), regarde vers +Y
cam.location = (TGT[0] + DIST * math.cos(el) * math.cos(t), TGT[1] + DIST * math.cos(el) * math.sin(t), TGT[2] + DIST * math.sin(el))
cam.rotation_euler = (Vector(TGT) - cam.location).to_track_quat('-Z', 'Y').to_euler()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
for a in ANGLES:
    plateau.rotation_euler = (0, 0, math.radians(a))
    sc.render.filepath = f'{OUT}_{int(round(a)):03d}.png'
    if os.path.exists(sc.render.filepath) and not E('FORCE'): continue
    bpy.ops.render.render(write_still=True)
    print('RENDU', sc.render.filepath, flush=True)
