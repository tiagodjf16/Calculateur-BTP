# Scène pétanque (Blender / Cycles) : boules en acier, but, terrain de gravier.
# Usage : LOOK=jour|nuit SHOT=hero RES=800x1000 SPP=96 ANGLES=0,15 OUT=out/essai venv/bin/python scene.py
import bpy, bmesh, os, math, random
import numpy as np
from mathutils import Vector, Euler
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(ROOT, 'ph')
E = os.environ.get
LOOK = E('LOOK', 'jour')
SHOT = E('SHOT', 'hero')
RW, RH = [int(v) for v in E('RES', '480x600').split('x')]
SPP = int(E('SPP', '48'))
ANGLES = [float(a) for a in E('ANGLES', '0').split(',')]
OUT = E('OUT', os.path.join(ROOT, 'out', 'essai'))
SEED = int(E('SEED', '7'))
random.seed(SEED); rng = np.random.default_rng(SEED)

R = 0.037      # boule 74 mm
RB = 0.015     # but 30 mm
TEX = {'jour': 'gravelly_sand', 'nuit': 'stadium_limestone_gravel_floor'}[E('SOL', LOOK)] if E('SOL', LOOK) in ('jour', 'nuit') else E('SOL')
TILE = float(E('TILE', '1.15'))     # largeur réelle couverte par la texture (m) : grain fin de terrain de boules
RELIEF = float(E('RELIEF', '0.010'))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- rendu
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SPP
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.015
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('denoiser', e)
sc.cycles.max_bounces = 8
sc.cycles.glossy_bounces = 6
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
sc.render.use_persistent_data = True
sc.render.resolution_x = RW; sc.render.resolution_y = RH; sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA' if E('ALPHA') else 'RGB'
sc.render.film_transparent = bool(E('ALPHA'))
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = E('LOOKCM', 'AgX - Medium High Contrast')
except Exception as e: print('look', e)
sc.view_settings.exposure = float(E('EXPO', '0'))
if E('WB'):
    try:
        sc.view_settings.use_white_balance = True
        sc.view_settings.white_balance_temperature = float(E('WB'))
        sc.view_settings.white_balance_tint = float(E('WBT', '10'))
    except Exception as e: print('wb', e)

# ---------- monde (HDRI)
world = bpy.data.worlds.new('monde'); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links; wn.clear()
tc = wn.new('ShaderNodeTexCoord'); mp = wn.new('ShaderNodeMapping')
env = wn.new('ShaderNodeTexEnvironment'); bg = wn.new('ShaderNodeBackground'); wo = wn.new('ShaderNodeOutputWorld')
HDRI = {'jour': 'piazza_martin_lutero_4k.hdr', 'nuit': 'viale_giuseppe_garibaldi_4k.hdr'}[LOOK]
env.image = bpy.data.images.load(os.path.join(PH, HDRI))
mp.inputs['Rotation'].default_value = (0, 0, math.radians(float(E('HROT', {'jour': '200', 'nuit': '60'}[LOOK]))))
bg.inputs['Strength'].default_value = float(E('HSTR', {'jour': '1.0', 'nuit': '2.4'}[LOOK]))
wl.new(tc.outputs['Generated'], mp.inputs['Vector']); wl.new(mp.outputs['Vector'], env.inputs['Vector'])
wl.new(env.outputs['Color'], bg.inputs['Color']); wl.new(bg.outputs['Background'], wo.inputs['Surface'])

# ---------- utilitaires
def img(path, colorspace='sRGB'):
    im = bpy.data.images.load(path); im.colorspace_settings.name = colorspace; return im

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

def mesh_obj(name, verts, faces, uvs=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces); me.update()
    if uvs is not None:
        uvl = me.uv_layers.new(name='UVMap')
        loops = np.zeros(len(me.loops), dtype=np.int32); me.loops.foreach_get('vertex_index', loops)
        uvl.data.foreach_set('uv', np.asarray(uvs, np.float32)[loops].ravel())
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob

# ---------- sol
disp_im = np.asarray(Image.open(os.path.join(PH, TEX + '_Displacement.jpg')).convert('L').resize((2048, 2048)), np.float32) / 255.0
disp_mean = float(disp_im.mean())
def ground_z(x, y):
    u = (np.asarray(x) / TILE) % 1.0; v = (np.asarray(y) / TILE) % 1.0
    fx = u * 2048 - 0.5; fy = (1 - v) * 2048 - 0.5
    x0 = np.floor(fx).astype(int); y0 = np.floor(fy).astype(int)
    tx = fx - x0; ty = fy - y0
    def px(xx, yy): return disp_im[yy % 2048, xx % 2048]
    h = (px(x0, y0) * (1 - tx) + px(x0 + 1, y0) * tx) * (1 - ty) + (px(x0, y0 + 1) * (1 - tx) + px(x0 + 1, y0 + 1) * tx) * ty
    return (h - disp_mean) * RELIEF

def grid(size, n, z_fn=None, center=(0, 0)):
    xs = np.linspace(-size / 2, size / 2, n) + center[0]; ys = np.linspace(-size / 2, size / 2, n) + center[1]
    X, Y = np.meshgrid(xs, ys)
    Z = z_fn(X, Y) if z_fn else np.zeros_like(X)
    verts = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    idx = np.arange(n * n).reshape(n, n)
    faces = np.stack([idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel(), idx[1:, 1:].ravel(), idx[1:, :-1].ravel()], 1)
    uvs = np.stack([X.ravel() / TILE, Y.ravel() / TILE], 1)
    return verts.tolist(), faces.tolist(), uvs

gm, n, l = new_mat('sol')
uvn = n.new('ShaderNodeTexCoord')
def itex(suffix, cs):
    t = n.new('ShaderNodeTexImage'); t.image = img(os.path.join(PH, TEX + suffix), cs); l.new(uvn.outputs['UV'], t.inputs['Vector']); return t
tD = itex('_Diffuse.jpg', 'sRGB'); tN = itex('_nor_gl.jpg', 'Non-Color'); tR = itex('_Rough.jpg', 'Non-Color')
hsv = n.new('ShaderNodeHueSaturation')
hsv.inputs['Saturation'].default_value = float(E('GSAT', {'jour': '0.80', 'nuit': '0.9'}[LOOK]))
hsv.inputs['Value'].default_value = float(E('GVAL', {'jour': '1.15', 'nuit': '1.0'}[LOOK]))
l.new(tD.outputs['Color'], hsv.inputs['Color'])
# grandes variations pour casser la répétition
nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.3; nz.inputs['Detail'].default_value = 3
l.new(uvn.outputs['Object'], nz.inputs['Vector'])
mixc = n.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; mixc.blend_type = 'MULTIPLY'
ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.78, 0.76, 0.72, 1); ramp.color_ramp.elements[1].color = (1.08, 1.06, 1.02, 1)
l.new(nz.outputs['Fac'], ramp.inputs['Fac'])
mixc.inputs[0].default_value = 1.0
l.new(hsv.outputs['Color'], mixc.inputs[6]); l.new(ramp.outputs['Color'], mixc.inputs[7])
nm = n.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.2; l.new(tN.outputs['Color'], nm.inputs['Color'])
pb = n.new('ShaderNodeBsdfPrincipled'); go = n.new('ShaderNodeOutputMaterial')
l.new(mixc.outputs[2], pb.inputs['Base Color']); l.new(tR.outputs['Color'], pb.inputs['Roughness']); l.new(nm.outputs['Normal'], pb.inputs['Normal'])
l.new(pb.outputs['BSDF'], go.inputs['Surface'])

PATCH = float(E('PATCH', '1.9')); PN = int(E('PN', '1000'))
v, f, uv = grid(PATCH, PN, ground_z); patch = mesh_obj('sol_proche', v, f, uv); patch.data.materials.append(gm)
# grand sol : anneau autour du patch (simple plan, légèrement plus bas)
v, f, uv = grid(120, 2); far = mesh_obj('sol_loin', v, f, uv, smooth=False); far.location.z = -RELIEF * 0.5; far.data.materials.append(gm)
if SHOT == 'seule':
    patch.visible_camera = False; far.visible_camera = False

# ---------- disposition des boules
if SHOT == 'hero':
    # « le point » : une boule collée au but, une deuxième à 9 cm, une troisième en retrait
    BUT = (0.0, 0.0)
    BOULES = [  # x, y, motif, finition
        (0.058, -0.012, 'a', 'acier'),
        (-0.095, 0.035, 'b', 'acier'),
        (0.030, 0.125, 'c', 'carbone'),
    ]
elif SHOT == 'podium':
    BUT = (0.047, -0.105)
    BOULES = [(0.0, 0.0, 'a', 'or'), (-0.092, 0.012, 'b', 'acier'), (0.092, 0.012, 'c', 'bronze')]
elif SHOT == 'macro':
    BUT = (0.0, 0.0)
    BOULES = [(0.0535, 0.004, E('MMOTIF', 'd'), E('MFINI', 'acier')), (-0.16, 0.21, 'a', 'acier')]
elif SHOT == 'seule':
    BUT = None
    BOULES = [(0.0, 0.0, E('MOTIF', 'a'), E('FINI', 'acier'))]
else:
    raise SystemExit('SHOT inconnu')

# ---------- cailloux libres (vraie géométrie autour des boules)
bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
bm.verts.ensure_lookup_table()
iv = np.array([vv.co[:] for vv in bm.verts], np.float32); ifc = np.array([[vv.index for vv in ff.verts] for ff in bm.faces], np.int32); bm.free()
NPEB = int(E('NPEB', '9000'))
def rot_mats(k):
    q = rng.normal(size=(k, 4)); q /= np.linalg.norm(q, axis=1, keepdims=True)
    w, x, y, z = q.T
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], 1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], 1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1)], 1)
if NPEB > 0 and SHOT != 'seule':
    rad = 0.62 * np.sqrt(rng.random(NPEB)) ** 1.25; ang = rng.random(NPEB) * 2 * np.pi
    px_, py_ = rad * np.cos(ang), rad * np.sin(ang)
    pr = np.clip(rng.lognormal(mean=math.log(0.0017), sigma=0.42, size=NPEB), 0.0008, 0.0050)
    keep = np.ones(NPEB, bool)
    for bx, by, *_ in BOULES:
        keep &= np.hypot(px_ - bx, py_ - by) > R * 0.80 + pr
    if BUT: keep &= np.hypot(px_ - BUT[0], py_ - BUT[1]) > RB * 0.8 + pr
    px_, py_, pr = px_[keep], py_[keep], pr[keep]; k = len(pr)
    sc3 = np.stack([pr * rng.uniform(0.8, 1.4, k), pr * rng.uniform(0.7, 1.1, k), pr * rng.uniform(0.45, 0.8, k)], 1)
    Rm = rot_mats(k)
    # aplatir : rotation surtout autour de Z pour que les cailloux reposent à plat
    tilt = rng.uniform(0, 1, k) < 0.75
    az = rng.random(k) * 2 * np.pi
    Rz = np.zeros((k, 3, 3)); Rz[:, 0, 0] = np.cos(az); Rz[:, 0, 1] = -np.sin(az); Rz[:, 1, 0] = np.sin(az); Rz[:, 1, 1] = np.cos(az); Rz[:, 2, 2] = 1
    Rm[tilt] = Rz[tilt]
    base = iv[None, :, :] * (1 + rng.normal(0, 0.16, (k, len(iv), 1)))   # bosses
    pts = np.einsum('kij,kvj->kvi', Rm, base * sc3[:, None, :])
    pz = ground_z(px_, py_) + sc3[:, 2] * 0.35
    pts += np.stack([px_, py_, pz], 1)[:, None, :]
    verts = pts.reshape(-1, 3)
    faces = (ifc[None, :, :] + (np.arange(k) * len(iv))[:, None, None]).reshape(-1, 3)
    peb = mesh_obj('cailloux', verts.tolist(), faces.tolist())
    at = peb.data.attributes.new('rnd', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.repeat(rng.random(k).astype(np.float32), len(iv)))
    pm, n, l = new_mat('caillou')
    a = n.new('ShaderNodeAttribute'); a.attribute_name = 'rnd'
    cr = n.new('ShaderNodeValToRGB'); els = cr.color_ramp.elements
    cols = {'jour': [(0.0, (0.36, 0.26, 0.17)), (0.35, (0.52, 0.40, 0.27)), (0.6, (0.62, 0.52, 0.40)), (0.82, (0.70, 0.66, 0.60)), (1.0, (0.30, 0.29, 0.28))],
            'nuit': [(0.0, (0.50, 0.47, 0.42)), (0.35, (0.62, 0.59, 0.53)), (0.6, (0.72, 0.69, 0.64)), (0.82, (0.80, 0.78, 0.74)), (1.0, (0.36, 0.35, 0.34))]}[E('SOL', LOOK) if E('SOL', LOOK) in ('jour', 'nuit') else LOOK]
    els[0].position, els[0].color = cols[0][0], (*cols[0][1], 1); els[1].position, els[1].color = cols[-1][0], (*cols[-1][1], 1)
    for p, c in cols[1:-1]:
        e = cr.color_ramp.elements.new(p); e.color = (*c, 1)
    l.new(a.outputs['Fac'], cr.inputs['Fac'])
    nt = n.new('ShaderNodeTexNoise'); nt.inputs['Scale'].default_value = 900; nt.inputs['Detail'].default_value = 4
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 0.5
    l.new(cr.outputs['Color'], mx.inputs[6]); l.new(nt.outputs['Color'], mx.inputs[7])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.0004; l.new(nt.outputs['Fac'], bp.inputs['Height'])
    pp = n.new('ShaderNodeBsdfPrincipled'); pp.inputs['Roughness'].default_value = 0.82
    l.new(mx.outputs[2], pp.inputs['Base Color']); l.new(bp.outputs['Normal'], pp.inputs['Normal'])
    o = n.new('ShaderNodeOutputMaterial'); l.new(pp.outputs['BSDF'], o.inputs['Surface'])
    peb.data.materials.append(pm)

# ---------- matière des boules
DUST = {'jour': (0.46, 0.36, 0.25), 'nuit': (0.55, 0.52, 0.46)}[E('SOL', LOOK) if E('SOL', LOOK) in ('jour', 'nuit') else LOOK]
FINI = {  # couleur de base, rugosité
    'acier':   ((0.74, 0.745, 0.75), 0.21),
    'carbone': ((0.115, 0.115, 0.125), 0.30),
    'or':      ((0.92, 0.70, 0.30), 0.16),
    'bronze':  ((0.62, 0.36, 0.20), 0.24),
}
def boule_mat(motif, fini, dust_amount=1.0):
    col, rough = FINI[fini]
    m, n, l = new_mat(f'boule_{motif}_{fini}')
    tcn = n.new('ShaderNodeTexCoord')
    th = n.new('ShaderNodeTexImage'); th.image = img(os.path.join(ROOT, 'maps', motif + '_h.png'), 'Non-Color'); th.interpolation = 'Cubic'
    tm = n.new('ShaderNodeTexImage'); tm.image = img(os.path.join(ROOT, 'maps', motif + '_m.png'), 'Non-Color'); tm.interpolation = 'Cubic'
    l.new(tcn.outputs['UV'], th.inputs['Vector']); l.new(tcn.outputs['UV'], tm.inputs['Vector'])
    # rugosité : traces de doigts + micro-rayures de tournage
    n1 = n.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 85; n1.inputs['Detail'].default_value = 6; n1.inputs['Roughness'].default_value = 0.6
    n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 260; n2.inputs['Detail'].default_value = 3
    mpn = n.new('ShaderNodeMapping'); mpn.inputs['Scale'].default_value = (1, 1, 26)
    l.new(tcn.outputs['Object'], n1.inputs['Vector']); l.new(tcn.outputs['Object'], mpn.inputs['Vector']); l.new(mpn.outputs['Vector'], n2.inputs['Vector'])
    r1 = math_node(n, l, 'MULTIPLY', n1.outputs['Fac'], 0.16)            # 0..0.16
    r1n = n.new('ShaderNodeMath'); r1n.operation = 'ADD'; r1n.inputs[1].default_value = rough - 0.07; l.new(r1, r1n.inputs[0])
    r2 = math_node(n, l, 'MULTIPLY', n2.outputs['Fac'], 0.07)
    rsum = math_node(n, l, 'ADD', r1n.outputs[0], r2)
    groove = tm.outputs['Color']
    rfin = n.new('ShaderNodeMix'); rfin.data_type = 'FLOAT'; l.new(groove, rfin.inputs[0]); l.new(rsum, rfin.inputs[2]); rfin.inputs[3].default_value = 0.55
    cfin = n.new('ShaderNodeMix'); cfin.data_type = 'RGBA'; l.new(groove, cfin.inputs[0])
    cfin.inputs[6].default_value = (*col, 1); cfin.inputs[7].default_value = (col[0] * 0.30, col[1] * 0.29, col[2] * 0.27, 1)
    b1 = n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 1.0; b1.inputs['Distance'].default_value = 0.00045; l.new(th.outputs['Color'], b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.05; b2.inputs['Distance'].default_value = 0.00008
    l.new(n2.outputs['Fac'], b2.inputs['Height']); l.new(b1.outputs['Normal'], b2.inputs['Normal'])
    metal = n.new('ShaderNodeBsdfPrincipled'); metal.inputs['Metallic'].default_value = 1.0
    l.new(cfin.outputs[2], metal.inputs['Base Color']); l.new(rfin.outputs[0], metal.inputs['Roughness']); l.new(b2.outputs['Normal'], metal.inputs['Normal'])
    # poussière : en bas de la boule et dans les stries
    geo = n.new('ShaderNodeNewGeometry'); oi = n.new('ShaderNodeObjectInfo')
    sp = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sp.inputs[0]); so = n.new('ShaderNodeSeparateXYZ'); l.new(oi.outputs['Location'], so.inputs[0])
    zrel = math_node(n, l, 'SUBTRACT', sp.outputs['Z'], so.outputs['Z'])
    mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value = -R; mr.inputs['From Max'].default_value = R * 0.55; mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.0
    l.new(zrel, mr.inputs['Value'])
    n3 = n.new('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 140; n3.inputs['Detail'].default_value = 8; n3.inputs['Roughness'].default_value = 0.72
    l.new(tcn.outputs['Object'], n3.inputs['Vector'])
    n3r = n.new('ShaderNodeMapRange'); n3r.inputs['From Min'].default_value = 0.42; n3r.inputs['From Max'].default_value = 0.70; l.new(n3.outputs['Fac'], n3r.inputs['Value'])
    low = math_node(n, l, 'POWER', mr.outputs[0], 1.6)
    d1 = math_node(n, l, 'MULTIPLY', low, n3r.outputs[0])
    d1 = math_node(n, l, 'MULTIPLY', d1, 0.85 * dust_amount)
    d2 = math_node(n, l, 'MULTIPLY', groove, math_node(n, l, 'MULTIPLY_ADD', low, 0.55, 0.12))  # stries empoussiérées
    dust = math_node(n, l, 'MAXIMUM', d1, d2, clamp=True)
    # voile très léger partout
    veil = math_node(n, l, 'MULTIPLY', n3r.outputs[0], 0.05 * dust_amount)
    dust = math_node(n, l, 'MAXIMUM', dust, veil, clamp=True)
    df = n.new('ShaderNodeBsdfPrincipled'); df.inputs['Base Color'].default_value = (*DUST, 1); df.inputs['Roughness'].default_value = 0.95
    l.new(b1.outputs['Normal'], df.inputs['Normal'])
    ms = n.new('ShaderNodeMixShader'); l.new(dust, ms.inputs[0]); l.new(metal.outputs['BSDF'], ms.inputs[1]); l.new(df.outputs['BSDF'], ms.inputs[2])
    o = n.new('ShaderNodeOutputMaterial'); l.new(ms.outputs[0], o.inputs['Surface'])
    return m

def uv_sphere(name, radius, seg=192, rings=96):
    me = bpy.data.meshes.new(name); b = bmesh.new(); b.loops.layers.uv.new('UVMap')
    bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=rings, radius=radius, calc_uvs=True)
    b.to_mesh(me); b.free()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

SINK = 0.0035
objs = []
ROTS = {'a': (0.55, 0.35, 0.6), 'b': (1.15, 0.25, 2.2), 'c': (0.7, -0.5, 1.0), 'd': (1.45, 0.1, -1.9)}
for i, (bx, by, motif, fini) in enumerate(BOULES):
    ob = uv_sphere(f'boule{i}', R)
    gz = 0.0 if SHOT == 'seule' else float(ground_z(bx, by))
    ob.location = (bx, by, gz + R - SINK)
    rx, ry, rz = ROTS[motif]
    ob.rotation_euler = Euler((rx + float(E('RX', '0')), ry, rz + math.radians(float(E('SPIN', '0')))), 'XYZ')
    ob.data.materials.append(boule_mat(motif, fini, 0.0 if SHOT == 'seule' else 1.0))
    objs.append(ob)

# ---------- but (cochonnet) : bois peint, éclats et poussière
if BUT:
    but = uv_sphere('but', RB, 96, 48)
    but.location = (BUT[0], BUT[1], float(ground_z(*BUT)) + RB - 0.0015)
    but.rotation_euler = (0.4, 0.9, 0.2)
    m, n, l = new_mat('but')
    tcn = n.new('ShaderNodeTexCoord')
    nA = n.new('ShaderNodeTexNoise'); nA.inputs['Scale'].default_value = 190; nA.inputs['Detail'].default_value = 9; nA.inputs['Roughness'].default_value = 0.75
    l.new(tcn.outputs['Object'], nA.inputs['Vector'])
    chip = n.new('ShaderNodeMapRange'); chip.inputs['From Min'].default_value = 0.64; chip.inputs['From Max'].default_value = 0.69; l.new(nA.outputs['Fac'], chip.inputs['Value'])
    wv = n.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 60; wv.inputs['Distortion'].default_value = 4; l.new(tcn.outputs['Object'], wv.inputs['Vector'])
    wood = n.new('ShaderNodeMix'); wood.data_type = 'RGBA'; l.new(wv.outputs['Fac'], wood.inputs[0])
    wood.inputs[6].default_value = (0.55, 0.36, 0.17, 1); wood.inputs[7].default_value = (0.72, 0.52, 0.28, 1)
    BUTC = {'rouge': (0.56, 0.02, 0.018), 'jaune': (0.86, 0.60, 0.03), 'bois': None}[E('BUTC', 'rouge')]
    colm = n.new('ShaderNodeMix'); colm.data_type = 'RGBA'; l.new(chip.outputs[0], colm.inputs[0])
    if BUTC: colm.inputs[6].default_value = (*BUTC, 1)
    else: l.new(wood.outputs[2], colm.inputs[6])
    l.new(wood.outputs[2], colm.inputs[7])
    rgh = n.new('ShaderNodeMix'); rgh.data_type = 'FLOAT'; l.new(chip.outputs[0], rgh.inputs[0]); rgh.inputs[2].default_value = 0.34; rgh.inputs[3].default_value = 0.8
    bpn = n.new('ShaderNodeBump'); bpn.inputs['Strength'].default_value = 0.5; bpn.inputs['Distance'].default_value = 0.00025; bpn.invert = True; l.new(chip.outputs[0], bpn.inputs['Height'])
    pr_ = n.new('ShaderNodeBsdfPrincipled')
    l.new(colm.outputs[2], pr_.inputs['Base Color']); l.new(rgh.outputs[0], pr_.inputs['Roughness']); l.new(bpn.outputs['Normal'], pr_.inputs['Normal'])
    try: pr_.inputs['Coat Weight'].default_value = 0.25; pr_.inputs['Coat Roughness'].default_value = 0.2
    except Exception as e: print('coat', e)
    geo = n.new('ShaderNodeNewGeometry'); oi = n.new('ShaderNodeObjectInfo')
    sp = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sp.inputs[0]); so = n.new('ShaderNodeSeparateXYZ'); l.new(oi.outputs['Location'], so.inputs[0])
    zrel = math_node(n, l, 'SUBTRACT', sp.outputs['Z'], so.outputs['Z'])
    mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value = -RB; mr.inputs['From Max'].default_value = RB * 0.5; mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.0
    l.new(zrel, mr.inputs['Value'])
    nB = n.new('ShaderNodeTexNoise'); nB.inputs['Scale'].default_value = 300; nB.inputs['Detail'].default_value = 6; l.new(tcn.outputs['Object'], nB.inputs['Vector'])
    nBr = n.new('ShaderNodeMapRange'); nBr.inputs['From Min'].default_value = 0.40; nBr.inputs['From Max'].default_value = 0.66; l.new(nB.outputs['Fac'], nBr.inputs['Value'])
    dust = math_node(n, l, 'MULTIPLY', math_node(n, l, 'POWER', mr.outputs[0], 1.4), nBr.outputs[0])
    dust = math_node(n, l, 'MULTIPLY', dust, 0.8, clamp=True)
    df = n.new('ShaderNodeBsdfPrincipled'); df.inputs['Base Color'].default_value = (*DUST, 1); df.inputs['Roughness'].default_value = 0.95
    ms = n.new('ShaderNodeMixShader'); l.new(dust, ms.inputs[0]); l.new(pr_.outputs['BSDF'], ms.inputs[1]); l.new(df.outputs['BSDF'], ms.inputs[2])
    o = n.new('ShaderNodeOutputMaterial'); l.new(ms.outputs[0], o.inputs['Surface'])
    but.data.materials.append(m)

# ---------- lumières d'appoint
def area(name, loc, target, size, power, color, spread=None):
    ld = bpy.data.lights.new(name, 'AREA'); ld.shape = 'DISK'; ld.size = size; ld.energy = power; ld.color = color
    ob = bpy.data.objects.new(name, ld); sc.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return ob
if LOOK == 'nuit' and not E('NOLIGHT'):
    K = float(E('LK', '1'))
    area('projo', (-1.6, -1.1, 2.3), (0, 0, 0), 0.5, 900 * K, (1.0, 0.80, 0.56))      # réverbère chaud, de 3/4 arrière
    area('bleu', (2.2, 1.6, 0.9), (0, 0, 0.03), 1.4, 150 * K, (0.30, 0.48, 1.0))       # contre bleu
    area('rouge', (1.1, -2.4, 0.5), (0, 0, 0.03), 0.9, 60 * K, (1.0, 0.10, 0.08))      # liseré rouge
if LOOK == 'jour' and E('SUN'):
    sd = bpy.data.lights.new('soleil', 'SUN'); sd.energy = float(E('SUN')); sd.angle = math.radians(1.2); sd.color = (1.0, 0.86, 0.68)
    so_ = bpy.data.objects.new('soleil', sd); sc.collection.objects.link(so_)
    az = math.radians(float(E('SUNAZ', '120'))); el = math.radians(float(E('SUNEL', '16')))
    d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    so_.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()

# ---------- caméra
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
CAMS = {  # distance, hauteur, focale, cible (x,y,z), mise au point (x,y,z), ouverture
    'hero':   (0.80, 0.105, 78, (-0.002, 0.037, -0.010), (0.02, 0.0, 0.03), 7.1),
    'podium': (0.80, 0.085, 85, (0.0, 0.0, 0.040), (0.0, 0.0, 0.037), 8.0),
    'macro':  (0.40, 0.050, 90, (0.02, 0.0, 0.024), (0.02, 0.0, 0.02), 5.6),
    'seule':  (0.47, 0.20, 100, (0.0, 0.0, R * 0.80), (0, 0, R), 16),
}
DIST, CH, FOC, TGT, FPT, FST = CAMS[SHOT]
DIST = float(E('CDIST', DIST)); CH = float(E('CH', CH)); FOC = float(E('FOC', FOC)); FST = float(E('FSTOP', FST))
if E('TZ'): TGT = (TGT[0], TGT[1], float(E('TZ')))
cd.lens = FOC; cd.sensor_width = 36; cd.sensor_fit = 'AUTO'; cd.clip_start = 0.01; cd.clip_end = 500
cd.dof.use_dof = SHOT != 'seule'; cd.dof.aperture_fstop = FST
try: cd.dof.aperture_blades = 9
except Exception: pass
fo = bpy.data.objects.new('focus', None); sc.collection.objects.link(fo); fo.location = FPT; cd.dof.focus_object = fo

os.makedirs(os.path.dirname(OUT), exist_ok=True)
TURN = bool(E('TURN'))
rz0 = objs[0].rotation_euler.z
for a in ANGLES:
    if TURN:
        objs[0].rotation_euler.z = rz0 + math.radians(a); a_cam = float(E('CAMA', '0'))
    else: a_cam = a
    t = math.radians(a_cam - 90)   # 0° = caméra au sud (-Y), regarde vers +Y
    cam.location = (TGT[0] + DIST * math.cos(t), TGT[1] + DIST * math.sin(t), CH)
    cam.rotation_euler = (Vector(TGT) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{OUT}_{int(round(a)):03d}.png'
    if os.path.exists(sc.render.filepath) and not E('FORCE'): continue
    bpy.ops.render.render(write_still=True)
    print('RENDU', sc.render.filepath, flush=True)
