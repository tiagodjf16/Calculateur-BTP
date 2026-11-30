"""
Calcule les images 3D du site à partir du modèle de pc3d.py.

    python rendre.py vue    --sortie dossier [--nom image] [--variante noir|blanc] [--angle 0] [--camera trois-quarts]
    python rendre.py tour   --sortie dossier [--images 72]     la rotation complète, une image par pas
    python rendre.py eclate --sortie dossier [--images 24]     du PC monté à la vue éclatée (écrit aussi les repères des étiquettes)
    python rendre.py piece  --sortie dossier --piece carte-graphique   un composant seul, posé sur le sol du studio

Options communes : --taille 1000x1000, --echantillons 128, --eclate 0..1, --groupes a,b,c (n'afficher que ces pièces).
Les images sortent en PNG 16 bits ; finition.py les convertit ensuite pour le site.
Il faut le module bpy (pip install bpy) : voir LISEZ-MOI.md.
"""
import argparse
import math
import os
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pc3d  # noqa: E402

rad = math.radians

# Cadrages : position de la caméra, point visé, focale (mm), ouverture (0 = tout net)
CAMERAS = {
    'trois-quarts': {'pos': (1.02, -1.30, 0.50), 'vise': (0.0, 0.0, 0.232), 'focale': 78, 'ouverture': 0},
    'face-vitre': {'pos': (0.10, -1.75, 0.34), 'vise': (0.0, 0.0, 0.25), 'focale': 80, 'ouverture': 0},
    'plongee': {'pos': (0.95, -1.15, 0.95), 'vise': (0.0, 0.0, 0.22), 'focale': 65, 'ouverture': 0},
    'large': {'pos': (1.25, -1.60, 0.52), 'vise': (0.0, -0.02, 0.24), 'focale': 62, 'ouverture': 0},
    'gros-plan-haut': {'pos': (0.36, -0.64, 0.41), 'vise': (0.03, 0.0, 0.318), 'focale': 85, 'ouverture': 2.8},
    'gros-plan-bas': {'pos': (-0.40, -0.60, 0.21), 'vise': (0.05, -0.04, 0.125), 'focale': 70, 'ouverture': 2.8},
}


# Pièces présentées seules : groupes affichés, rotation de l'ensemble (degrés, X puis Y puis Z),
# caméra (azimut : 0 = face à la vitre latérale, positif vers la façade ; élévation), focale, ouverture, force des projecteurs.
PIECES = {
    'carte-graphique': {'groupes': ['gpu'], 'rot': (-90, 0, 22), 'vue': (18, 16), 'focale': 85, 'ouverture': 5.6, 'lumiere': 1.3},
    'carte-mere': {'groupes': ['carte_mere', 'memoire', 'processeur'], 'rot': (-72, 0, 24), 'vue': (10, 34), 'focale': 80, 'ouverture': 5.6, 'lumiere': 0.75},
    'memoire': {'groupes': ['memoire'], 'rot': (-90, 0, -58), 'vue': (0, 15), 'focale': 100, 'ouverture': 4.0, 'lumiere': 1.0},
    'processeur': {'groupes': ['processeur'], 'rot': (-90, 0, 28), 'vue': (0, 36), 'focale': 100, 'ouverture': 5.6, 'lumiere': 0.42},
    'stockage': {'groupes': ['ssd'], 'rot': (-90, 0, -28), 'vue': (0, 30), 'focale': 100, 'ouverture': 5.6, 'lumiere': 0.6},
    'alimentation': {'groupes': ['alimentation'], 'rot': (90, 0, -32), 'vue': (0, 26), 'focale': 85, 'ouverture': 5.6, 'lumiere': 0.8},
    'refroidissement': {'groupes': ['pompe', 'tuyaux', 'lateral'], 'rot': (0, 0, 24), 'vue': (0, 12), 'focale': 85, 'ouverture': 0, 'lumiere': 1.0},
    'ventilateur': {'groupes': ['bas'], 'rot': (90, 0, 26), 'vue': (0, 12), 'focale': 85, 'ouverture': 4.0, 'lumiere': 1.0},
    'ecran': {'groupes': ['ecran'], 'rot': (0, 0, 26), 'vue': (0, 13), 'focale': 62, 'ouverture': 0, 'lumiere': 0.9},
    'boitier': {'groupes': ['chassis', 'vitre_cote', 'vitre_avant', 'haut', 'bas', 'arriere'], 'rot': (0, 0, -38), 'vue': (0, 9), 'focale': 78, 'ouverture': 0, 'lumiere': 1.0},
}

# Vue éclatée : de combien chaque groupe s'écarte (mètres, repère du PC), et le cadrage
ECLATE = {'vue': (36, 19), 'focale': 62}


def lumiere(nom, pos, vise, taille, puissance, couleur=(1, 1, 1), pour=None):
    """Boîte à lumière rectangulaire. `pour` : collection à éclairer seule (le sol ne la reflète alors pas)."""
    l = bpy.data.lights.new(nom, 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y = taille
    l.energy = puissance
    l.color = couleur
    o = bpy.data.objects.new(nom, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(vise) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    if pour is not None:
        o.light_linking.receiver_collection = pour
    return o


def reflet(nom, pos, vise, taille, force, pour, couleur=(1, 1, 1)):
    """Panneau lumineux aux bords fondus, que seules les vitres reflètent : c'est lui qui « montre » le verre."""
    sx, sy = taille
    me = bpy.data.meshes.new(nom)
    me.from_pydata([(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    sortie = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1)
    coord = nt.nodes.new('ShaderNodeTexCoord')
    ech = nt.nodes.new('ShaderNodeMapping')
    ech.inputs['Scale'].default_value = (2 / sx, 2 / sy, 1)
    fondu = nt.nodes.new('ShaderNodeTexGradient')
    fondu.gradient_type = 'QUADRATIC_SPHERE'
    mult = nt.nodes.new('ShaderNodeMath')
    mult.operation = 'MULTIPLY'
    mult.inputs[1].default_value = force
    nt.links.new(coord.outputs['Object'], ech.inputs['Vector'])
    nt.links.new(ech.outputs['Vector'], fondu.inputs['Vector'])
    nt.links.new(fondu.outputs['Fac'], mult.inputs[0])
    nt.links.new(mult.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], sortie.inputs['Surface'])
    me.materials.append(m)
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(vise) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    o.visible_diffuse = False
    o.visible_shadow = False
    o.light_linking.receiver_collection = pour
    return o


def lueur_de_fond(cam_pos, vise, distance=4.6, rayon=2.3, force=0.16):
    """Halo coloré derrière le PC : il détache la silhouette du boîtier du fond noir."""
    axe = (Vector(vise) - Vector(cam_pos))
    axe.z = 0
    axe.normalize()
    pos = Vector(vise) + axe * distance + Vector((0, 0, 0.35))
    me = bpy.data.meshes.new('lueur')
    me.from_pydata([(-rayon, -rayon, 0), (rayon, -rayon, 0), (rayon, rayon, 0), (-rayon, rayon, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new('lueur')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    sortie = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    coord = nt.nodes.new('ShaderNodeTexCoord')
    ech = nt.nodes.new('ShaderNodeMapping')
    ech.inputs['Scale'].default_value = (1 / rayon, 1 / rayon, 1)
    fondu = nt.nodes.new('ShaderNodeTexGradient')
    fondu.gradient_type = 'QUADRATIC_SPHERE'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    plage = nt.nodes.new('ShaderNodeMapRange')
    plage.inputs['From Min'].default_value = -0.55
    plage.inputs['From Max'].default_value = 0.55
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*pc3d.GLACE, 1)
    mix.inputs['B'].default_value = (*pc3d.VIOLET, 1)
    mult = nt.nodes.new('ShaderNodeMath')
    mult.operation = 'MULTIPLY'
    mult.inputs[1].default_value = force
    nt.links.new(coord.outputs['Object'], ech.inputs['Vector'])
    nt.links.new(ech.outputs['Vector'], fondu.inputs['Vector'])
    nt.links.new(ech.outputs['Vector'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['X'], plage.inputs['Value'])
    nt.links.new(plage.outputs['Result'], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], em.inputs['Color'])
    nt.links.new(fondu.outputs['Fac'], mult.inputs[0])
    nt.links.new(mult.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], sortie.inputs['Surface'])
    me.materials.append(m)
    o = bpy.data.objects.new('lueur', me)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(cam_pos) - pos).to_track_quat('-Z', 'Y').to_euler()
    o.visible_diffuse = False
    o.visible_shadow = False
    return o


def lueur_au_sol(centre, rayon, force=0.12, angle=0.0):
    """Nappe de lumière colorée sur le sol, autour de la pièce (vues plongeantes, où le fond n'est plus que le sol)."""
    me = bpy.data.meshes.new('nappe')
    me.from_pydata([(-rayon, -rayon, 0), (rayon, -rayon, 0), (rayon, rayon, 0), (-rayon, rayon, 0)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new('nappe')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    sortie = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    clair = nt.nodes.new('ShaderNodeBsdfTransparent')
    somme = nt.nodes.new('ShaderNodeAddShader')
    coord = nt.nodes.new('ShaderNodeTexCoord')
    ech = nt.nodes.new('ShaderNodeMapping')
    ech.inputs['Scale'].default_value = (1 / rayon, 1 / rayon, 1)
    fondu = nt.nodes.new('ShaderNodeTexGradient')
    fondu.gradient_type = 'QUADRATIC_SPHERE'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    plage = nt.nodes.new('ShaderNodeMapRange')
    plage.inputs['From Min'].default_value = -0.5
    plage.inputs['From Max'].default_value = 0.5
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*pc3d.GLACE, 1)
    mix.inputs['B'].default_value = (*pc3d.VIOLET, 1)
    mult = nt.nodes.new('ShaderNodeMath')
    mult.operation = 'MULTIPLY'
    mult.inputs[1].default_value = force
    nt.links.new(coord.outputs['Object'], ech.inputs['Vector'])
    nt.links.new(ech.outputs['Vector'], fondu.inputs['Vector'])
    nt.links.new(ech.outputs['Vector'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['X'], plage.inputs['Value'])
    nt.links.new(plage.outputs['Result'], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], em.inputs['Color'])
    nt.links.new(fondu.outputs['Fac'], mult.inputs[0])
    nt.links.new(mult.outputs[0], em.inputs['Strength'])
    nt.links.new(clair.outputs[0], somme.inputs[0])
    nt.links.new(em.outputs[0], somme.inputs[1])
    nt.links.new(somme.outputs[0], sortie.inputs['Surface'])
    me.materials.append(m)
    o = bpy.data.objects.new('nappe', me)
    bpy.context.scene.collection.objects.link(o)
    o.location = (centre[0], centre[1], 0.0003)
    o.rotation_euler = (0, 0, rad(angle))
    o.visible_diffuse = False
    o.visible_glossy = False
    o.visible_shadow = False
    return o


def preparer(largeur, hauteur, echantillons, fond=(0.0, 0.0, 0.0), exposition=0.4):
    """Remet la scène à zéro et règle le moteur de rendu."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    c.samples = echantillons
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 9
    c.diffuse_bounces = 3
    c.glossy_bounces = 5
    c.transmission_bounces = 9
    c.transparent_max_bounces = 24
    c.sample_clamp_indirect = 8.0
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 0.6
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = largeur, hauteur, 100
    r.threads_mode = 'FIXED'
    r.threads = os.cpu_count() or 4
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    r.image_settings.color_depth = '16'
    r.use_persistent_data = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Punchy'
    sc.view_settings.exposure = exposition
    monde = bpy.data.worlds.new('monde')
    monde.use_nodes = True
    monde.node_tree.nodes['Background'].inputs['Color'].default_value = (*fond, 1)
    monde.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    sc.world = monde
    return sc


def studio(pc, force=1.0):
    """Sol sombre et brillant, boîtes à lumière : une principale, une au-dessus, deux contre-jours colorés."""
    sc = bpy.context.scene
    me = bpy.data.meshes.new('sol')
    t = 12.0
    me.from_pydata([(-t, -t, 0), (t, -t, 0), (t, t, 0), (-t, t, 0)], [], [(0, 1, 2, 3)])
    sol = bpy.data.objects.new('sol', me)
    sc.collection.objects.link(sol)
    me.materials.append(pc.M['sol'])
    c, v = pc.col, pc.col_verre
    k = force * (1.0 if pc.noir else 0.16)    # une tour blanche renvoie bien plus de lumière qu'une noire
    lumiere('principale', (1.5, -2.1, 1.7), (0, -0.1, 0.25), (1.8, 1.2), 330 * k, pour=c)
    lumiere('dessus', (0.0, 0.0, 1.9), (0, 0, 0.3), (1.4, 1.0), 120 * k, pour=c)
    lumiere('debouchage', (-1.6, -1.6, 0.5), (0, 0, 0.25), (1.2, 1.2), 50 * k, (0.75, 0.85, 1.0), pour=c)
    lumiere('contre_glace', (-1.8, 0.7, 0.9), (0, 0, 0.3), (0.5, 1.7), 420 * (k if pc.noir else 0.1), pc3d.GLACE, pour=c)
    lumiere('contre_violet', (0.9, 1.9, 0.9), (0, 0, 0.3), (0.5, 1.7), 320 * (k if pc.noir else 0.1), pc3d.VIOLET, pour=c)
    # les vitres ne reflètent que ces panneaux aux bords fondus : on devine le verre sans cacher l'intérieur
    reflet('reflet_vitre_1', (-1.45, -1.55, 0.62), (0, -0.14, 0.3), (0.5, 1.5), 4.0, v)
    reflet('reflet_vitre_2', (1.95, -0.25, 0.85), (0.23, 0, 0.3), (0.45, 1.6), 3.0, v, (0.75, 0.82, 1.0))
    return sol


def halo(force=0.7, taille=0.55, seuil=0.9):
    """Halo autour des lumières fortes (LED), comme sur une photo."""
    sc = bpy.context.scene
    sc.render.compositor_device = 'CPU'   # pas de carte graphique nécessaire
    sc.render.compositor_precision = 'FULL'
    ng = bpy.data.node_groups.new('finition', 'CompositorNodeTree')
    sc.compositing_node_group = ng
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    entree = ng.nodes.new('CompositorNodeRLayers')
    lueur = ng.nodes.new('CompositorNodeGlare')
    lueur.inputs['Type'].default_value = 'Bloom'
    lueur.inputs['Quality'].default_value = 'High'
    lueur.inputs['Threshold'].default_value = seuil
    lueur.inputs['Smoothness'].default_value = 0.3
    lueur.inputs['Strength'].default_value = force
    lueur.inputs['Saturation'].default_value = 1.0
    lueur.inputs['Size'].default_value = taille
    sortie = ng.nodes.new('NodeGroupOutput')
    ng.links.new(entree.outputs['Image'], lueur.inputs['Image'])
    ng.links.new(lueur.outputs[0], sortie.inputs[0])


def coins_visibles(pc):
    """Coins des boîtes englobantes de tout ce qui est affiché."""
    bpy.context.view_layer.update()
    coins = []
    for g in pc.groupes.values():
        for o in g['objets']:
            if not o.hide_render:
                coins += [o.matrix_world @ Vector(c) for c in o.bound_box]
    return coins


def direction(azimut, elevation):
    """Du point visé vers la caméra."""
    a, e = rad(azimut), rad(elevation)
    return Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))


def cadrer(coins, azimut, elevation, focale, remplissage=0.84):
    """Position de caméra qui fait tenir tous les coins dans l'image, et point visé."""
    sc = bpy.context.scene
    mini = Vector((min(c[i] for c in coins) for i in range(3)))
    maxi = Vector((max(c[i] for c in coins) for i in range(3)))
    centre = (mini + maxi) / 2
    vers_cam = direction(azimut, elevation)
    droite = (-vers_cam).cross(Vector((0, 0, 1))).normalized()
    haut = droite.cross(-vers_cam)
    tx = 18 / focale * remplissage
    ty = tx * sc.render.resolution_y / sc.render.resolution_x
    # recentrage dans le plan de l'image, puis recul nécessaire
    xs = [(c - centre).dot(droite) for c in coins]
    ys = [(c - centre).dot(haut) for c in coins]
    centre = centre + droite * (min(xs) + max(xs)) / 2 + haut * (min(ys) + max(ys)) / 2
    d = 0.0
    for c in coins:
        q = c - centre
        d = max(d, abs(q.dot(droite)) / tx + q.dot(vers_cam), abs(q.dot(haut)) / ty + q.dot(vers_cam))
    return centre + vers_cam * d, centre


def poser_camera(pos, vise, focale, ouverture=0, mise_au_point=None):
    sc = bpy.context.scene
    o = sc.camera
    if o is None:
        cam = bpy.data.cameras.new('camera')
        cam.sensor_width = 36
        o = bpy.data.objects.new('camera', cam)
        sc.collection.objects.link(o)
        sc.camera = o
    cam = o.data
    cam.lens = focale
    d = (Vector(vise) - Vector(pos)).length
    cam.clip_start, cam.clip_end = max(0.005, d * 0.02), 80
    o.location = pos
    o.rotation_euler = (Vector(vise) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = bool(ouverture)
    if ouverture:
        cam.dof.aperture_fstop = ouverture
        cam.dof.focus_distance = mise_au_point or d
    return o


def presenter(pc, nom):
    """Montre un composant seul : on tourne l'ensemble, on le pose au sol au centre du studio, on cadre."""
    r = PIECES[nom]
    pc.montrer(r['groupes'])
    pc.racine.rotation_euler = tuple(rad(v) for v in r['rot'])
    pc.racine.location = (0, 0, 0)
    coins = coins_visibles(pc)
    mini = [min(c[i] for c in coins) for i in range(3)]
    maxi = [max(c[i] for c in coins) for i in range(3)]
    pc.racine.location = (-(mini[0] + maxi[0]) / 2, -(mini[1] + maxi[1]) / 2, -mini[2] + 0.0005)
    coins = coins_visibles(pc)
    pos, vise = cadrer(coins, r['vue'][0], r['vue'][1], r['focale'], 0.74)
    # mise au point un peu en avant du centre : le premier plan net, le fond qui file
    profondeur = max((c - vise).dot(direction(*r['vue'])) for c in coins)
    poser_camera(pos, vise, r['focale'], r['ouverture'], (pos - vise).length - profondeur * 0.45)
    return pos, vise


def reperes(pc, chemin):
    """Position à l'image (0..1) du centre de chaque groupe : sert à placer les étiquettes de la vue éclatée."""
    import json
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    points = {}
    for nom, g in pc.groupes.items():
        visibles = [o for o in g['objets'] if not o.hide_render]
        if not visibles:
            continue
        coins = [o.matrix_world @ Vector(c) for o in visibles for c in o.bound_box]
        centre = sum(coins, Vector()) / len(coins)
        v = world_to_camera_view(sc, sc.camera, centre)
        points[nom] = [round(v.x, 4), round(1 - v.y, 4)]
    with open(chemin, 'w', encoding='utf-8') as f:
        json.dump(points, f, indent=1)


def calculer(chemin):
    sc = bpy.context.scene
    sc.render.filepath = chemin
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'[rendu] {os.path.basename(chemin)} en {time.time() - t:.0f} s', flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('mode', choices=['vue', 'tour', 'eclate', 'piece'])
    p.add_argument('--sortie', required=True)
    p.add_argument('--nom', default='')
    p.add_argument('--variante', default='noir', choices=['noir', 'blanc'])
    p.add_argument('--camera', default='trois-quarts', choices=list(CAMERAS))
    p.add_argument('--piece', default='carte-graphique', choices=list(PIECES))
    p.add_argument('--taille', default='1000x1000')
    p.add_argument('--echantillons', type=int, default=128)
    p.add_argument('--angle', type=float, default=0.0)
    p.add_argument('--eclate', type=float, default=0.0)
    p.add_argument('--groupes', default='')
    p.add_argument('--images', type=int, default=72)
    p.add_argument('--debut', type=int, default=0)
    p.add_argument('--fin', type=int, default=-1)
    p.add_argument('--ouverture', type=float, default=0.0)
    p.add_argument('--refaire', action='store_true')
    p.add_argument('--image-ecran', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ecran.png'))
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else None)

    largeur, hauteur = (int(v) for v in a.taille.split('x'))
    os.makedirs(a.sortie, exist_ok=True)
    if a.mode in ('vue', 'piece') and not a.refaire:
        prevue = os.path.join(a.sortie, (a.nom or (a.piece if a.mode == 'piece' else 'vue')) + '.png')
        if os.path.exists(prevue):
            print(f'[déjà fait] {os.path.basename(prevue)}', flush=True)
            return
    preparer(largeur, hauteur, a.echantillons)
    pc = pc3d.PC(a.variante, a.image_ecran)
    halo()

    if a.mode == 'piece':
        studio(pc, PIECES[a.piece]['lumiere'])
        pos, vise = presenter(pc, a.piece)
        recul = (pos - vise).length
        lueur_de_fond(pos, vise, distance=recul * 2.6, rayon=recul * 1.3, force=0.13)
        etendue = max((Vector((c.x, c.y, 0))).length for c in coins_visibles(pc))
        lueur_au_sol((0, 0), etendue * 3.4, 0.05 + 0.10 * min(1.0, PIECES[a.piece]['vue'][1] / 30), PIECES[a.piece]['vue'][0] + 20)
        calculer(os.path.join(a.sortie, (a.nom or a.piece) + '.png'))
        return

    studio(pc)
    cachees = ('processeur', 'ssd', 'alimentation', 'ecran')    # invisibles dans le PC monté, ou hors du PC

    if a.mode in ('vue', 'tour'):
        r = CAMERAS[a.camera]
        poser_camera(r['pos'], r['vise'], r['focale'], a.ouverture or r['ouverture'])
        lueur_de_fond(r['pos'], r['vise'])
        if a.groupes:
            pc.montrer(a.groupes.split(','))
        elif a.eclate < 0.02:
            pc.montrer([g for g in pc.groupes if g not in cachees])
        if a.mode == 'vue':
            pc.tourner(a.angle)
            pc.eclater(a.eclate)
            calculer(os.path.join(a.sortie, (a.nom or 'vue') + '.png'))
            return
        fin = a.images if a.fin < 0 else a.fin
        for i in range(a.debut, fin):
            chemin = os.path.join(a.sortie, f"{a.nom or 't'}-{i:03d}.png")
            if os.path.exists(chemin):
                continue
            pc.tourner(a.angle + 360.0 * i / a.images)
            calculer(chemin)
        return

    # vue éclatée : la caméra recule et glisse à mesure que les pièces s'écartent
    pc.tourner(a.angle)
    az, el = ECLATE['vue']
    pc.eclater(0)
    cam0, vise0 = cadrer(coins_visibles(pc), az, el, ECLATE['focale'], 0.70)
    pc.eclater(1)
    cam1, vise1 = cadrer(coins_visibles(pc), az, el, ECLATE['focale'], 0.94)
    lueur_de_fond(cam1, vise1, distance=5.2, rayon=3.0, force=0.14)
    lueur_au_sol((vise1.x, vise1.y), 1.9, 0.11, az + 20)
    fin = a.images if a.fin < 0 else a.fin
    for i in range(a.debut, fin):
        chemin = os.path.join(a.sortie, f"{a.nom or 'e'}-{i:03d}.png")
        t = i / max(1, a.images - 1)
        t = t * t * (3 - 2 * t)
        pc.eclater(t)
        poser_camera(cam0.lerp(cam1, t), vise0.lerp(vise1, t), ECLATE['focale'])
        if i == a.images - 1:
            reperes(pc, os.path.join(a.sortie, 'reperes.json'))
        if not os.path.exists(chemin):
            calculer(chemin)


if __name__ == '__main__':
    main()
