"""
Modèle 3D du PC gaming du site, construit entièrement par ce script (aucun fichier 3D importé).

Une tour vitrée « panoramique » à double chambre : carte mère, mémoire RGB, watercooling avec
radiateur latéral, carte graphique trois ventilateurs, dix ventilateurs de boîtier, câbles gainés.
Deux variantes : boîtier noir ou blanc. Lumières bleu glacé et violet.

Toutes les cotes sont en mètres. X = profondeur (arrière négatif, façade positive),
Y = largeur (vitre latérale côté négatif), Z = hauteur.

S'utilise depuis rendre.py (voir ce fichier pour lancer les rendus).
"""
import math
import warnings

import bmesh
import bpy
from mathutils import Matrix, Vector

warnings.filterwarnings('ignore', category=DeprecationWarning)
rad = math.radians

# ---------- lumières ----------
GLACE = (0.10, 0.52, 1.0)
VIOLET = (0.42, 0.10, 1.0)


def teinte(t):
    """Couleur entre le bleu glacé (0) et le violet (1)."""
    t = max(0.0, min(1.0, t))
    return tuple(GLACE[i] * (1 - t) + VIOLET[i] * t for i in range(3))


# ---------- cotes du boîtier ----------
D, W, H = 0.465, 0.285, 0.460
Z0 = 0.022                    # hauteur des pieds
XR, XF = -D / 2, D / 2        # arrière, façade
YG = -W / 2                   # vitre latérale
YP = YG + 0.188               # plateau de la carte mère (cloison entre les deux chambres)
ZT = Z0 + H                   # dessus du boîtier
YC = YP - 0.0095              # face visible de la carte mère
BX0 = XR + 0.014              # carte mère : bord arrière
BX1 = BX0 + 0.244
BZ1 = ZT - 0.047              # carte mère : bord haut
BZ0 = BZ1 - 0.305
CX, CZ = BX0 + 0.104, BZ1 - 0.072   # centre du processeur
XS = BX1 + 0.105              # axe des ventilateurs latéraux
ZB = Z0 + 0.032               # bas de la colonne de ventilateurs latéraux
YM = YG + 0.096               # milieu de la chambre principale
ZS = BZ1 - 0.160              # hauteur du premier port PCIe


class PC:
    def __init__(self, variante='noir', image_ecran=None):
        self.variante = variante
        self.image_ecran = image_ecran
        self.noir = variante == 'noir'
        self.scene = bpy.context.scene
        # deux collections : les pièces pleines et les vitres, pour choisir ce que chaque lumière éclaire
        self.ensemble = bpy.data.collections.new('pc')
        self.scene.collection.children.link(self.ensemble)
        self.col = bpy.data.collections.new('pc_pieces')
        self.col_verre = bpy.data.collections.new('pc_vitres')
        self.col_lueur = bpy.data.collections.new('pc_lueurs')
        for c in (self.col, self.col_verre, self.col_lueur):
            self.ensemble.children.link(c)
        self.racine = bpy.data.objects.new('pc', None)
        self.col.objects.link(self.racine)
        self.groupes = {}
        self.M = {}
        self._leds = {}
        self._materiaux()
        self._construire()

    # ------------------------------------------------------------------ outils
    def groupe(self, nom, centre):
        vide = bpy.data.objects.new('g_' + nom, None)
        self.col.objects.link(vide)
        vide.parent = self.racine
        vide.location = centre
        self.groupes[nom] = {'vide': vide, 'centre': Vector(centre), 'objets': []}

    def _objet(self, nom, mesh, groupe, mat, matrice):
        o = bpy.data.objects.new(nom, mesh)
        if mat is self.M.get('verre'):
            self.col_verre.objects.link(o)
        elif mat is not None and mat.name.startswith('pale'):
            self.col_lueur.objects.link(o)
        else:
            self.col.objects.link(o)
        if mat is not None:
            mesh.materials.append(mat)
        g = self.groupes[groupe]
        o.parent = g['vide']
        o.matrix_parent_inverse = Matrix.Translation(-g['centre'])
        o.matrix_basis = matrice
        g['objets'].append(o)
        return o

    @staticmethod
    def _finir(o, biseau, seg=2):
        me = o.data
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if biseau and biseau > 0:
            mod = o.modifiers.new('biseau', 'BEVEL')
            mod.width = biseau
            mod.segments = seg
            mod.limit_method = 'ANGLE'
            mod.angle_limit = rad(40)
            mod.harden_normals = True
        else:
            me.set_sharp_from_angle(angle=rad(40))

    @staticmethod
    def _matrice(centre, rot=None, base=None):
        m = Matrix.Translation(Vector(centre))
        if rot is not None:
            m = m @ rot
        return (base @ m) if base is not None else m

    def boite(self, nom, taille, centre, mat, groupe, biseau=0.0012, rot=None, base=None, seg=2):
        me = bpy.data.meshes.new(nom)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(taille), verts=bm.verts)
        bm.to_mesh(me)
        bm.free()
        o = self._objet(nom, me, groupe, mat, self._matrice(centre, rot, base))
        self._finir(o, min(biseau, min(taille) / 2.4) if biseau else 0, seg)
        return o

    def cylindre(self, nom, rayon, longueur, centre, mat, groupe, axe='Z', seg=48, biseau=0.0006, base=None, rayon2=None):
        me = bpy.data.meshes.new(nom)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=rayon, radius2=rayon if rayon2 is None else rayon2, depth=longueur)
        if axe == 'Y':
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rad(90), 3, 'X'), verts=bm.verts)
        elif axe == 'X':
            bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rad(90), 3, 'Y'), verts=bm.verts)
        bm.to_mesh(me)
        bm.free()
        o = self._objet(nom, me, groupe, mat, self._matrice(centre, None, base))
        self._finir(o, min(biseau, rayon / 3, longueur / 2.4) if biseau else 0)
        return o

    def galet(self, nom, demi_axes, centre, mat, groupe):
        """Demi-ellipsoïde posé à plat (une souris, par exemple)."""
        me = bpy.data.meshes.new(nom)
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=1.0)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS')
        bmesh.ops.scale(bm, vec=Vector(demi_axes), verts=bm.verts)
        bm.to_mesh(me)
        bm.free()
        o = self._objet(nom, me, groupe, mat, self._matrice(centre))
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        return o

    def anneau(self, nom, r_int, r_ext, epaisseur, centre, mat, groupe, axe='Z', seg=72, base=None):
        """Couronne plate (rondelle) d'axe donné."""
        verts, faces = [], []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, s = math.cos(a), math.sin(a)
            for r in (r_int, r_ext):
                for z in (-epaisseur / 2, epaisseur / 2):
                    verts.append((r * c, r * s, z))
        for i in range(seg):
            a, b = i * 4, ((i + 1) % seg) * 4
            faces += [(a + 1, b + 1, b + 3, a + 3), (a, a + 2, b + 2, b), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
        me = bpy.data.meshes.new(nom)
        me.from_pydata(verts, [], faces)
        if axe in ('X', 'Y'):
            me.transform(Matrix.Rotation(rad(90), 4, 'X' if axe == 'Y' else 'Y'))
        o = self._objet(nom, me, groupe, mat, self._matrice(centre, None, base))
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=rad(50))
        return o

    def courbe(self, nom, points, rayon, mat, groupe, resolution=5):
        """Tuyau ou câble passant par une suite de points."""
        cu = bpy.data.curves.new(nom, 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = rayon
        cu.bevel_resolution = resolution
        cu.use_fill_caps = True
        sp = cu.splines.new('NURBS')
        sp.points.add(len(points) - 1)
        for p, co in zip(sp.points, points):
            p.co = (co[0], co[1], co[2], 1.0)
        sp.order_u = min(4, len(points))
        sp.use_endpoint_u = True
        sp.resolution_u = 16
        o = bpy.data.objects.new(nom, cu)
        self.col.objects.link(o)
        cu.materials.append(mat)
        g = self.groupes[groupe]
        o.parent = g['vide']
        o.matrix_parent_inverse = Matrix.Translation(-g['centre'])
        g['objets'].append(o)
        return o

    # ------------------------------------------------------------------ matières
    def _principled(self, nom, couleur, rugosite=0.5, metal=0.0, **plus):
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*couleur, 1.0)
        b.inputs['Roughness'].default_value = rugosite
        b.inputs['Metallic'].default_value = metal
        noms = {'transmission': 'Transmission Weight', 'emission': 'Emission Color', 'force': 'Emission Strength', 'vernis': 'Coat Weight',
                'vernis_rugosite': 'Coat Roughness', 'aniso': 'Anisotropic', 'ior': 'IOR', 'alpha': 'Alpha', 'speculaire': 'Specular IOR Level'}
        for cle, valeur in plus.items():
            entree = b.inputs[noms[cle]]
            entree.default_value = (*valeur, 1.0) if cle == 'emission' else valeur
        return m

    def _relief(self, m, type_texture, echelle, force, distance=0.0004, **reglages):
        """Ajoute un relief procédural (grain, stries, perforations) à une matière."""
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        tex = nt.nodes.new(type_texture)
        for cle, valeur in reglages.items():
            if cle in tex.inputs:
                tex.inputs[cle].default_value = valeur
            elif hasattr(tex, cle):
                setattr(tex, cle, valeur)
        if 'Scale' in tex.inputs:
            tex.inputs['Scale'].default_value = echelle
        coord = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(coord.outputs['Object'], tex.inputs['Vector'])
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = force
        bump.inputs['Distance'].default_value = distance
        sortie = tex.outputs.get('Fac') or tex.outputs.get('Distance') or tex.outputs[0]
        nt.links.new(sortie, bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
        return tex

    def _eclaire_plus(self, m, facteur=None):
        """La LED garde sa force à l'image, mais éclaire `facteur` fois plus les pièces autour d'elle."""
        facteur = (self.RAYONNEMENT if self.noir else 2.2) if facteur is None else (facteur if self.noir else min(facteur, 2.0))
        nt = m.node_tree
        entree = nt.nodes['Principled BSDF'].inputs['Emission Strength']
        chemin = nt.nodes.new('ShaderNodeLightPath')
        vu = nt.nodes.new('ShaderNodeMath')
        vu.operation = 'MAXIMUM'
        nt.links.new(chemin.outputs['Is Camera Ray'], vu.inputs[0])
        nt.links.new(chemin.outputs['Is Transmission Ray'], vu.inputs[1])
        k = nt.nodes.new('ShaderNodeMath')
        k.operation = 'MULTIPLY_ADD'
        k.inputs[1].default_value = 1 - facteur
        k.inputs[2].default_value = facteur
        nt.links.new(vu.outputs[0], k.inputs[0])
        produit = nt.nodes.new('ShaderNodeMath')
        produit.operation = 'MULTIPLY'
        if entree.is_linked:
            source = entree.links[0].from_socket
            nt.links.remove(entree.links[0])
            nt.links.new(source, produit.inputs[0])
        else:
            produit.inputs[0].default_value = entree.default_value
        nt.links.new(k.outputs[0], produit.inputs[1])
        nt.links.new(produit.outputs[0], entree)
        return m

    RAYONNEMENT = 7.0

    def led(self, couleur, force=10.0):
        cle = (tuple(round(c, 3) for c in couleur), force)
        if cle not in self._leds:
            self._leds[cle] = self._eclaire_plus(self._principled('led', (0.02, 0.02, 0.02), 0.4, emission=couleur, force=force))
        return self._leds[cle]

    def led_degrade(self, c1, c2, force=10.0, axe=0):
        """Barre lumineuse dont la couleur passe de c1 à c2 d'un bout à l'autre."""
        m = bpy.data.materials.new('led_degrade')
        m.use_nodes = True
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        coord = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs['A'].default_value = (*c1, 1.0)
        mix.inputs['B'].default_value = (*c2, 1.0)
        nt.links.new(coord.outputs['Generated'], sep.inputs['Vector'])
        nt.links.new(sep.outputs[axe], mix.inputs['Factor'])
        nt.links.new(mix.outputs['Result'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = force
        b.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
        return self._eclaire_plus(m)

    def pale(self, couleur, r0=0.020, r1=0.0525):
        """Pale de ventilateur translucide, éclairée par l'anneau : plus lumineuse vers le bord."""
        cle = ('pale', tuple(round(c, 3) for c in couleur), r1)
        if cle in self._leds:
            return self._leds[cle]
        base = tuple(0.5 * (1 - 0.45) + c * 0.45 * 0.6 for c in couleur)
        m = self._principled('pale', base, 0.3, transmission=0.55, emission=couleur, force=1.0, ior=1.45)
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        coord = nt.nodes.new('ShaderNodeTexCoord')
        plat = nt.nodes.new('ShaderNodeVectorMath')
        plat.operation = 'MULTIPLY'
        plat.inputs[1].default_value = (1, 1, 0)
        rayon = nt.nodes.new('ShaderNodeVectorMath')
        rayon.operation = 'LENGTH'
        plage = nt.nodes.new('ShaderNodeMapRange')
        plage.interpolation_type = 'SMOOTHSTEP'
        plage.inputs['From Min'].default_value = r0
        plage.inputs['From Max'].default_value = r1
        plage.inputs['To Min'].default_value = 0.16
        plage.inputs['To Max'].default_value = 1.15
        nt.links.new(coord.outputs['Object'], plat.inputs[0])
        nt.links.new(plat.outputs['Vector'], rayon.inputs[0])
        nt.links.new(rayon.outputs['Value'], plage.inputs['Value'])
        nt.links.new(plage.outputs['Result'], b.inputs['Emission Strength'])
        self._leds[cle] = self._eclaire_plus(m, 4.0)
        return m

    def _verre(self):
        m = bpy.data.materials.new('verre')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        sortie = nt.nodes.new('ShaderNodeOutputMaterial')
        verre = nt.nodes.new('ShaderNodeBsdfGlass')
        verre.inputs['Color'].default_value = (0.86, 0.9, 0.96, 1)
        verre.inputs['Roughness'].default_value = 0.0
        verre.inputs['IOR'].default_value = 1.5
        clair = nt.nodes.new('ShaderNodeBsdfTransparent')
        clair.inputs['Color'].default_value = (0.84, 0.88, 0.94, 1)
        chemin = nt.nodes.new('ShaderNodeLightPath')
        maxi = nt.nodes.new('ShaderNodeMath')
        maxi.operation = 'MAXIMUM'
        melange = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(chemin.outputs['Is Shadow Ray'], maxi.inputs[0])
        nt.links.new(chemin.outputs['Is Diffuse Ray'], maxi.inputs[1])
        nt.links.new(maxi.outputs[0], melange.inputs['Fac'])
        nt.links.new(verre.outputs[0], melange.inputs[1])
        nt.links.new(clair.outputs[0], melange.inputs[2])
        nt.links.new(melange.outputs[0], sortie.inputs['Surface'])
        return m

    def _materiaux(self):
        n = self.noir
        P = self._principled
        M = self.M
        M['chassis'] = P('chassis', (0.012, 0.013, 0.016) if n else (0.80, 0.81, 0.83), 0.34 if n else 0.36)
        self._relief(M['chassis'], 'ShaderNodeTexNoise', 900.0, 0.12)
        M['carrosserie'] = P('carrosserie', (0.010, 0.011, 0.014) if n else (0.82, 0.83, 0.85), 0.17 if n else 0.30, vernis=0.3, vernis_rugosite=0.12)
        M['acier_sombre'] = P('acier_sombre', (0.16, 0.165, 0.18), 0.34, metal=1.0)
        M['facade'] = P('facade', (0.020, 0.021, 0.026) if n else (0.80, 0.81, 0.83), 0.30, metal=1.0 if n else 0.0, aniso=0.75 if n else 0.0)
        M['grille'] = P('grille', (0.006, 0.006, 0.008) if n else (0.62, 0.63, 0.65), 0.6, metal=0.6)
        self._relief(M['grille'], 'ShaderNodeTexVoronoi', 520.0, 0.9, 0.0008)
        M['verre'] = self._verre()
        M['pcb'] = P('pcb', (0.004, 0.005, 0.009) if n else (0.70, 0.71, 0.73), 0.5, vernis=0.14, vernis_rugosite=0.3)
        M['serigraphie'] = P('serigraphie', (0.34, 0.36, 0.40) if n else (0.42, 0.43, 0.46), 0.6)
        self._relief(M['pcb'], 'ShaderNodeTexBrick', 46.0, 0.25, 0.0002)
        M['armure'] = P('armure', (0.075, 0.078, 0.090) if n else (0.82, 0.83, 0.85), 0.30, metal=1.0 if n else 0.0, aniso=0.5 if n else 0.0)
        M['alu'] = P('alu', (0.62, 0.64, 0.68), 0.26, metal=1.0, aniso=0.55)
        M['alu_sombre'] = P('alu_sombre', (0.11, 0.115, 0.13) if n else (0.72, 0.73, 0.76), 0.28, metal=1.0, aniso=0.6)
        M['plastique'] = P('plastique', (0.008, 0.008, 0.010) if n else (0.84, 0.85, 0.87), 0.24 if n else 0.3)
        M['plastique_mat'] = P('plastique_mat', (0.012, 0.012, 0.014) if n else (0.80, 0.81, 0.83), 0.58)
        M['noir_brillant'] = P('noir_brillant', (0.004, 0.004, 0.006), 0.06)
        M['noir_mat'] = P('noir_mat', (0.008, 0.008, 0.009), 0.7)
        M['caoutchouc'] = P('caoutchouc', (0.009, 0.009, 0.010) if n else (0.86, 0.87, 0.88), 0.62)
        self._relief(M['caoutchouc'], 'ShaderNodeTexWave', 520.0, 0.35, 0.0003)
        M['gaine'] = P('gaine', (0.010, 0.010, 0.012) if n else (0.88, 0.89, 0.90), 0.78)
        self._relief(M['gaine'], 'ShaderNodeTexWave', 900.0, 0.5, 0.0002)
        M['acier'] = P('acier', (0.55, 0.56, 0.58), 0.28, metal=1.0)
        M['radiateur'] = P('radiateur', (0.012, 0.012, 0.014) if n else (0.78, 0.79, 0.80), 0.5, metal=0.7 if n else 0.0)
        self._relief(M['radiateur'], 'ShaderNodeTexWave', 260.0, 1.0, 0.0012)
        M['nickel'] = P('nickel', (0.66, 0.65, 0.62), 0.22, metal=1.0, aniso=0.3)
        M['or'] = P('or', (0.83, 0.62, 0.22), 0.3, metal=1.0)
        M['substrat'] = P('substrat', (0.012, 0.035, 0.022), 0.4, vernis=0.5, vernis_rugosite=0.2)
        M['puce'] = P('puce', (0.012, 0.012, 0.014), 0.22)
        M['etiquette'] = P('etiquette', (0.30, 0.31, 0.33), 0.35, metal=1.0, aniso=0.6)
        M['miroir'] = P('miroir', (0.75, 0.8, 0.9), 0.03, metal=1.0)
        M['sol'] = P('sol', (0.010, 0.011, 0.016), 0.16, vernis=0.3, vernis_rugosite=0.05)

    # ------------------------------------------------------------------ pièces
    def _cadre_ventilateur(self, nom, cote, rayon, epaisseur, mat, groupe, base, seg=64):
        """Cadre carré percé d'un trou rond."""
        s = cote / 2
        verts, faces = [], []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            c, sn = math.cos(a), math.sin(a)
            k = s / max(abs(c), abs(sn))
            for (x, y) in ((rayon * c, rayon * sn), (k * c, k * sn)):
                for z in (-epaisseur / 2, epaisseur / 2):
                    verts.append((x, y, z))
        for i in range(seg):
            a, b = i * 4, ((i + 1) % seg) * 4
            faces += [(a + 1, b + 1, b + 3, a + 3), (a, a + 2, b + 2, b), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
        me = bpy.data.meshes.new(nom)
        me.from_pydata(verts, [], faces)
        o = self._objet(nom, me, groupe, mat, base)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=rad(35))
        return o

    def _pales(self, nom, nombre, r0, r1, mat, groupe, base, corde0=0.020, corde1=0.036, epaisseur=0.0013, sens=1):
        """Hélice : des pales vrillées autour du moyeu."""
        nr, nc = 9, 5
        verts, faces = [], []
        for k in range(nombre):
            decal = 2 * math.pi * k / nombre
            depart = len(verts)
            for i in range(nr + 1):
                t = i / nr
                r = r0 + (r1 - r0) * t
                pas = rad(40 - 17 * t)
                corde = corde0 + (corde1 - corde0) * math.sin(math.pi * (0.12 + 0.88 * t) / 1.25)
                balayage = decal - sens * rad(34) * (t ** 1.25)
                for j in range(nc + 1):
                    u = j / nc - 0.5
                    ang = balayage + sens * (u * corde * math.cos(pas)) / r
                    verts.append((r * math.cos(ang), r * math.sin(ang), u * corde * math.sin(pas)))
            for i in range(nr):
                for j in range(nc):
                    a = depart + i * (nc + 1) + j
                    faces.append((a, a + 1, a + nc + 2, a + nc + 1))
        me = bpy.data.meshes.new(nom)
        me.from_pydata(verts, [], faces)
        o = self._objet(nom, me, groupe, mat, base)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        ep = o.modifiers.new('epaisseur', 'SOLIDIFY')
        ep.thickness = epaisseur
        ep.offset = 0
        return o

    def ventilateur(self, nom, groupe, centre, face, t_couleur, barres=True):
        """Ventilateur RGB de 120 mm. `face` : direction vers laquelle regarde l'hélice (-Y, +Z, -Z, +X)."""
        rotations = {'-Y': Matrix.Rotation(rad(90), 4, 'X'), '+Z': Matrix.Identity(4), '-Z': Matrix.Rotation(rad(180), 4, 'X'), '+X': Matrix.Rotation(rad(90), 4, 'Y')}
        base = Matrix.Translation(Vector(centre)) @ rotations[face]
        couleur = teinte(t_couleur)
        M = self.M
        e = 0.025
        self._cadre_ventilateur(nom + '_cadre', 0.120, 0.0575, e, M['plastique'], groupe, base)
        self.anneau(nom + '_halo', 0.0535, 0.0575, 0.004, (0, 0, e / 2 - 0.0035), self.led(couleur, 2.0), groupe, base=base)
        self.anneau(nom + '_halo_dos', 0.0535, 0.0575, 0.004, (0, 0, -e / 2 + 0.0035), self.led(couleur, 1.2), groupe, base=base)
        self._pales(nom + '_pales', 9, 0.0205, 0.0525, self.pale(couleur), groupe, base @ Matrix.Translation((0, 0, 0.001)))
        self.cylindre(nom + '_moyeu', 0.0205, 0.013, (0, 0, 0.0005), M['plastique'], groupe, base=base, biseau=0.002)
        self.cylindre(nom + '_pastille', 0.0145, 0.0006, (0, 0, 0.0073), M['alu_sombre'], groupe, base=base, biseau=0)
        self.anneau(nom + '_halo_moyeu', 0.0205, 0.0222, 0.006, (0, 0, 0.002), self.led(couleur, 1.5), groupe, base=base, seg=48)
        for k in range(4):
            r = Matrix.Rotation(rad(45 + 90 * k), 4, 'Z')
            self.boite(f'{nom}_bras{k}', (0.040, 0.005, 0.003), (0.038, 0, -e / 2 + 0.0025), M['plastique'], groupe, biseau=0.0008, base=base @ r)
            self.cylindre(f'{nom}_vis{k}', 0.0032, 0.0016, (0.0525 * (1 if k in (0, 3) else -1), 0.0525 * (1 if k < 2 else -1), e / 2), M['acier'], groupe, base=base, seg=16, biseau=0)
        if barres:
            for k, sgn in enumerate((-1, 1)):
                self.boite(f'{nom}_barre{k}', (0.004, 0.106, 0.0085), (sgn * 0.0603, 0, 0), self.led(couleur, 1.7), groupe, biseau=0.001, base=base)

    def _carte_mere(self):
        g, M = 'carte_mere', self.M
        self.boite('pcb', (0.244, 0.0016, 0.305), ((BX0 + BX1) / 2, YC + 0.0008, (BZ0 + BZ1) / 2), M['pcb'], g, biseau=0.0003)
        # dissipateurs de l'étage d'alimentation : un grand capot le long de l'arrière, un bloc à ailettes au-dessus du processeur
        self.boite('capot_io', (0.044, 0.040, 0.158), (BX0 + 0.027, YC - 0.020, BZ1 - 0.086), M['armure'], g, biseau=0.004, seg=3)
        self.boite('capot_io2', (0.030, 0.047, 0.084), (BX0 + 0.020, YC - 0.0235, BZ1 - 0.060), M['alu_sombre'], g, biseau=0.005, seg=3)
        self.boite('capot_io_led', (0.0016, 0.003, 0.120), (BX0 + 0.0498, YC - 0.036, BZ1 - 0.090), self.led_degrade(GLACE, VIOLET, 2.2, 2), g, biseau=0)
        for k in range(11):
            self.boite(f'vrm_haut{k}', (0.0058, 0.026, 0.031), (BX0 + 0.062 + k * 0.0092, YC - 0.013, BZ1 - 0.0235), M['alu_sombre'], g, biseau=0.0008)
        self.boite('vrm_socle', (0.104, 0.008, 0.031), (BX0 + 0.108, YC - 0.004, BZ1 - 0.0235), M['alu_sombre'], g, biseau=0.0008)
        # support du processeur
        self.boite('socket', (0.060, 0.004, 0.060), (CX, YC - 0.002, CZ), M['acier'], g, biseau=0.001)
        for k in range(6):
            self.cylindre(f'condo_g{k}', 0.0032, 0.009, (CX - 0.042, YC - 0.0045, CZ - 0.030 + k * 0.012), M['alu_sombre'], g, axe='Y', seg=16, biseau=0.0005)
        for k in range(5):
            self.cylindre(f'condo_b{k}', 0.0032, 0.009, (CX - 0.026 + k * 0.012, YC - 0.0045, CZ - 0.043), M['alu_sombre'], g, axe='Y', seg=16, biseau=0.0005)
        # emplacements mémoire, connecteur 24 broches
        for k in range(4):
            self.boite(f'slot_ram{k}', (0.0062, 0.0085, 0.140), (BX0 + 0.176 + k * 0.0096, YC - 0.00425, BZ1 - 0.088), M['plastique_mat'], g, biseau=0.0005)
        self.boite('atx24', (0.010, 0.013, 0.053), (BX1 - 0.007, YC - 0.0065, BZ1 - 0.118), M['plastique_mat'], g, biseau=0.0008)
        self.boite('eps', (0.022, 0.012, 0.010), (BX0 + 0.030, YC - 0.006, BZ1 - 0.004), M['plastique_mat'], g, biseau=0.0008)
        # ports PCIe : le premier est blindé
        for k, z in enumerate((ZS, ZS - 0.0406, ZS - 0.1218)):
            self.boite(f'pcie{k}', (0.089, 0.0115, 0.0078), (BX0 + 0.071, YC - 0.00575, z), M['acier'] if k == 0 else M['plastique_mat'], g, biseau=0.0008)
        # capots des SSD M.2 et grande armure du bas
        self.boite('m2_haut', (0.112, 0.0058, 0.027), (BX0 + 0.126, YC - 0.0029, BZ1 - 0.134), M['alu_sombre'], g, biseau=0.0015)
        self.boite('armure_bas', (0.176, 0.0075, 0.092), (BX0 + 0.152, YC - 0.00375, BZ1 - 0.246), M['armure'], g, biseau=0.003, seg=3)
        self.boite('armure_led', (0.118, 0.0012, 0.0018), (BX0 + 0.150, YC - 0.0078, BZ1 - 0.2885), self.led_degrade(GLACE, VIOLET, 2.2, 0), g, biseau=0)
        self.boite('chipset', (0.060, 0.0125, 0.060), (BX1 - 0.046, YC - 0.00625, BZ0 + 0.062), M['alu_sombre'], g, biseau=0.004, seg=3)
        self.boite('chipset_led', (0.034, 0.0012, 0.0022), (BX1 - 0.046, YC - 0.013, BZ0 + 0.062), self.led(teinte(0.85), 2.2), g, biseau=0, rot=Matrix.Rotation(rad(45), 4, 'Y'))
        # connecteurs du bord bas et du bord droit
        for k in range(7):
            self.boite(f'broche{k}', (0.016, 0.008, 0.0052), (BX0 + 0.030 + k * 0.029, YC - 0.004, BZ0 + 0.006), M['plastique_mat'], g, biseau=0.0005)
        for k in range(2):
            self.boite(f'sata{k}', (0.013, 0.015, 0.016), (BX1 - 0.007, YC - 0.0075, BZ0 + 0.130 + k * 0.020), M['plastique_mat'], g, biseau=0.0006)
        # sérigraphie : le cadre du support, des filets le long des emplacements, quelques repères
        ys = YC - 0.00008
        for (dx, dz, lx, lz) in ((0, 0.036, 0.076, 0.0006), (0, -0.036, 0.076, 0.0006), (-0.038, 0, 0.0006, 0.072), (0.038, 0, 0.0006, 0.072)):
            self.boite('seri_socket', (lx, 0.0002, lz), (CX + dx, ys, CZ + dz), M['serigraphie'], g, biseau=0)
        for k in range(5):
            self.boite('seri_ram', (0.0004, 0.0002, 0.142), (BX0 + 0.1712 + k * 0.0096, ys, BZ1 - 0.088), M['serigraphie'], g, biseau=0)
        for k in range(9):
            self.boite('seri_bas', (0.0006, 0.0002, 0.007 if k % 3 else 0.012), (BX0 + 0.020 + k * 0.026, ys, BZ0 + 0.018), M['serigraphie'], g, biseau=0)
        for k in range(6):
            self.boite('seri_droite', (0.010 if k % 2 else 0.016, 0.0002, 0.0006), (BX1 - 0.020, ys, BZ0 + 0.100 + k * 0.012), M['serigraphie'], g, biseau=0)
        self.boite('seri_cadre', (0.090, 0.0002, 0.0006), (BX0 + 0.071, ys, ZS - 0.012), M['serigraphie'], g, biseau=0)
        # fentes d'aération de la grande armure
        for k in range(6):
            self.boite('armure_fente', (0.030, 0.0006, 0.0022), (BX0 + 0.094 + k * 0.004, YC - 0.0077, BZ1 - 0.214 - k * 0.0075), M['noir_mat'], g, biseau=0, rot=Matrix.Rotation(rad(-32), 4, 'Y'))
        # afficheur de diagnostic à deux chiffres (« A0 » : tout va bien)
        ax, az = BX1 - 0.030, BZ1 - 0.016
        self.boite('diag_fond', (0.018, 0.0030, 0.013), (ax, YC - 0.0015, az), M['noir_brillant'], g, biseau=0.0004)
        segments = {'a': (0, 0.0042, 1), 'g': (0, 0, 1), 'd': (0, -0.0042, 1), 'f': (-0.0021, 0.0021, 0), 'b': (0.0021, 0.0021, 0), 'e': (-0.0021, -0.0021, 0), 'c': (0.0021, -0.0021, 0)}
        for chiffre, (dx, allumes) in enumerate(((-0.0042, 'abcefg'), (0.0042, 'abcdef'))):
            for nom_seg in allumes:
                sx, sz, horizontal = segments[nom_seg]
                self.boite('diag_seg', (0.0032, 0.0004, 0.0007) if horizontal else (0.0007, 0.0004, 0.0034), (ax + dx + sx, YC - 0.0031, az + sz), self.led(GLACE, 2.6), g, biseau=0)
        for (x, z) in ((0.007, 0.007), (0.007, 0.160), (0.007, 0.298), (0.158, 0.007), (0.158, 0.160), (0.158, 0.298), (0.237, 0.007), (0.237, 0.160), (0.237, 0.298)):
            self.cylindre('vis_cm', 0.0030, 0.0016, (BX0 + x, YC - 0.0008, BZ0 + z), M['acier'], g, axe='Y', seg=14, biseau=0)

    def _memoire(self):
        g, M = 'memoire', self.M
        for k in range(4):
            x = BX0 + 0.176 + k * 0.0096
            self.boite(f'ram{k}', (0.0074, 0.034, 0.133), (x, YC - 0.0085 - 0.017, BZ1 - 0.088), M['alu_sombre'], g, biseau=0.0012)
            self.boite(f'ram_led{k}', (0.0058, 0.0105, 0.127), (x, YC - 0.0425 - 0.00525, BZ1 - 0.088), self.led(teinte(k / 3), 1.6), g, biseau=0.0018, seg=3)
            self.boite(f'ram_pcb{k}', (0.0013, 0.006, 0.133), (x, YC - 0.0058, BZ1 - 0.088), M['pcb'], g, biseau=0)
            self.boite(f'ram_contacts{k}', (0.0015, 0.0030, 0.126), (x, YC - 0.0034, BZ1 - 0.088), M['or'], g, biseau=0)
            for cote in (-1, 1):
                self.boite(f'ram_rainure{k}', (0.0005, 0.0016, 0.104), (x + cote * 0.0037, YC - 0.031, BZ1 - 0.088), M['noir_mat'], g, biseau=0)
                self.boite(f'ram_plaque{k}', (0.0005, 0.011, 0.040), (x + cote * 0.0037, YC - 0.019, BZ1 - 0.088), M['alu'], g, biseau=0)

    def _processeur(self):
        g, M = 'processeur', self.M
        self.boite('cpu_substrat', (0.040, 0.0012, 0.040), (CX, YC - 0.0046, CZ), M['substrat'], g, biseau=0.0003)
        self.boite('cpu_capot', (0.034, 0.0026, 0.034), (CX, YC - 0.0065, CZ), M['nickel'], g, biseau=0.0012, seg=3)
        self.boite('cpu_capot_socle', (0.037, 0.0008, 0.037), (CX, YC - 0.0056, CZ), M['nickel'], g, biseau=0.0003)
        self.boite('cpu_contacts', (0.036, 0.0004, 0.036), (CX, YC - 0.0040, CZ), M['or'], g, biseau=0)
        for k in range(4):
            a = rad(90 * k)
            for j in (-1, 0, 1):
                dx, dz = math.cos(a) * 0.0188 - math.sin(a) * j * 0.006, math.sin(a) * 0.0188 + math.cos(a) * j * 0.006
                self.boite('cpu_condo', (0.0018, 0.0008, 0.0010) if k % 2 else (0.0010, 0.0008, 0.0018), (CX + dx, YC - 0.0055, CZ + dz), M['etiquette'], g, biseau=0)
        self.boite('cpu_repere', (0.0030, 0.0003, 0.0030), (CX - 0.0175, YC - 0.0052, CZ - 0.0175), M['or'], g, biseau=0, rot=Matrix.Rotation(rad(45), 4, 'Y'))

    def _ssd(self):
        g, M = 'ssd', self.M
        x, y, z = BX0 + 0.126, YC - 0.0012, BZ1 - 0.134
        self.boite('ssd_pcb', (0.080, 0.0008, 0.022), (x, y, z), M['pcb'], g, biseau=0)
        self.boite('ssd_contacts', (0.0030, 0.0009, 0.019), (x - 0.0387, y, z), M['or'], g, biseau=0)
        self.boite('ssd_controleur', (0.012, 0.0012, 0.012), (x - 0.022, y - 0.0010, z), M['puce'], g, biseau=0.0002)
        self.boite('ssd_cache', (0.008, 0.0010, 0.010), (x - 0.007, y - 0.0009, z), M['puce'], g, biseau=0.0002)
        for k in range(2):
            self.boite(f'ssd_memoire{k}', (0.018, 0.0012, 0.014), (x + 0.012 + k * 0.021, y - 0.0010, z), M['puce'], g, biseau=0.0002)
        self.boite('ssd_etiquette', (0.050, 0.0002, 0.019), (x + 0.010, y - 0.0017, z), M['etiquette'], g, biseau=0)
        self.boite('ssd_trait', (0.018, 0.0002, 0.0012), (x - 0.002, y - 0.0019, z - 0.005), self.led(teinte(0.3), 1.6), g, biseau=0)
        self.cylindre('ssd_vis', 0.0026, 0.0012, (x + 0.0385, y - 0.0008, z), M['acier'], g, axe='Y', seg=16, biseau=0)

    def _alimentation(self):
        g, M = 'alimentation', self.M
        lx, ly, lz = 0.160, 0.086, 0.150
        cx, cy, cz = XR + 0.006 + lx / 2, YP + 0.052, Z0 + 0.100
        self.boite('alim_caisse', (lx, ly, lz), (cx, cy, cz), M['plastique_mat'], g, biseau=0.002, seg=3)
        # grille ronde du ventilateur, côté panneau droit
        yg = cy + ly / 2
        self.cylindre('alim_puits', 0.064, 0.002, (cx - 0.004, yg - 0.0004, cz), M['noir_mat'], g, axe='Y', seg=64, biseau=0)
        for k, r in enumerate((0.012, 0.024, 0.036, 0.048, 0.060)):
            self.anneau(f'alim_fil{k}', r - 0.0009, r + 0.0009, 0.0018, (cx - 0.004, yg + 0.0012, cz), M['acier_sombre'], g, axe='Y', seg=56)
        for k in range(4):
            self.boite(f'alim_croix{k}', (0.124, 0.0016, 0.0022), (cx - 0.004, yg + 0.0016, cz), M['acier_sombre'], g, biseau=0, rot=Matrix.Rotation(rad(45 * k), 4, 'Y'))
        self.cylindre('alim_moyeu', 0.014, 0.0026, (cx - 0.004, yg + 0.0016, cz), M['plastique'], g, axe='Y', seg=32, biseau=0.0006)
        self._pales('alim_helice', 9, 0.014, 0.058, M['plastique'], g, Matrix.Translation((cx - 0.004, yg - 0.006, cz)) @ Matrix.Rotation(rad(-90), 4, 'X'), corde0=0.016, corde1=0.034)
        # face modulaire : rangées de prises
        xf = cx + lx / 2
        for i in range(3):
            for j in range(5):
                self.boite('alim_prise_mod', (0.0030, 0.013, 0.019), (xf + 0.0006, cy - 0.030 + i * 0.030, cz - 0.052 + j * 0.026), M['noir_brillant'], g, biseau=0.0006)
        self.boite('alim_bandeau', (lx * 0.72, 0.0030, 0.0006), (cx - 0.010, cy + 0.024, cz + lz / 2 + 0.0002), self.led_degrade(GLACE, VIOLET, 1.8, 0), g, biseau=0)
        self.boite('alim_plaque', (0.070, 0.028, 0.0006), (cx - 0.030, cy - 0.012, cz + lz / 2 + 0.0002), M['etiquette'], g, biseau=0)

    def _ecran(self, image=None):
        """Un écran 27 pouces et un clavier éclairé, posés à l'écart du PC (pour l'image « sites web »)."""
        g, M = 'ecran', self.M
        ox, oy = 0.0, 2.0            # loin du PC : ce groupe n'apparaît que présenté seul
        la, ha, ep = 0.612, 0.352, 0.011
        zc = 0.118 + ha / 2
        self.boite('ecran_dalle', (la, ep, ha), (ox, oy, zc), M['plastique_mat'], g, biseau=0.003, seg=3)
        self.boite('ecran_dos', (0.30, 0.030, 0.20), (ox, oy + 0.018, zc - 0.01), M['plastique_mat'], g, biseau=0.012, seg=4)
        self.boite('ecran_bandeau', (la - 0.012, 0.0012, 0.012), (ox, oy - ep / 2 - 0.0002, zc - ha / 2 + 0.008), M['noir_brillant'], g, biseau=0)
        self.boite('ecran_voyant', (0.006, 0.0014, 0.0016), (ox + la / 2 - 0.03, oy - ep / 2 - 0.0006, zc - ha / 2 + 0.008), self.led(GLACE, 2.0), g, biseau=0)
        # pied : une colonne inclinée et une semelle
        self.boite('ecran_colonne', (0.058, 0.014, 0.25), (ox, oy + 0.060, 0.135), M['alu_sombre'], g, biseau=0.004, seg=3, rot=Matrix.Rotation(rad(-9), 4, 'X'))
        self.boite('ecran_semelle', (0.26, 0.20, 0.008), (ox, oy + 0.035, 0.004), M['alu_sombre'], g, biseau=0.003, seg=3)
        self.boite('ecran_liseré', (0.22, 0.004, 0.0016), (ox, oy + 0.036, zc - 0.11), self.led_degrade(GLACE, VIOLET, 2.2, 0), g, biseau=0)
        # l'image affichée
        l2, h2 = la - 0.014, ha - 0.030
        me = bpy.data.meshes.new('ecran_image')
        y = -ep / 2 - 0.0004
        me.from_pydata([(-l2 / 2, y, -h2 / 2), (l2 / 2, y, -h2 / 2), (l2 / 2, y, h2 / 2), (-l2 / 2, y, h2 / 2)], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(name='uv')
        for boucle, co in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
            boucle.uv = co
        m = bpy.data.materials.new('ecran_image')
        m.use_nodes = True
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (0.005, 0.005, 0.008, 1)
        b.inputs['Roughness'].default_value = 0.12
        b.inputs['Emission Strength'].default_value = 1.35
        if image and __import__('os').path.exists(image):
            tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = bpy.data.images.load(image)
            tex.extension = 'EXTEND'
            nt.links.new(tex.outputs['Color'], b.inputs['Emission Color'])
        else:
            b.inputs['Emission Color'].default_value = (0.02, 0.05, 0.12, 1)
        self._objet('ecran_image', me, g, m, Matrix.Translation((ox, oy, zc + 0.008)))
        # clavier : un socle, des touches, la lumière qui passe entre elles
        kx, ky, kz = ox - 0.02, oy - 0.30, 0.0
        self.boite('clavier_socle', (0.360, 0.130, 0.014), (kx, ky, kz + 0.008), M['alu_sombre'], g, biseau=0.003, seg=3)
        self.boite('clavier_lumiere', (0.346, 0.116, 0.0012), (kx, ky, kz + 0.0156), self.led_degrade(GLACE, VIOLET, 1.5, 0), g, biseau=0)
        rangs = [(15, 0.0), (15, 0.004), (14, 0.008), (13, 0.014), (9, 0.0)]
        for r, (nb, retrait) in enumerate(rangs):
            yk = ky + 0.046 - r * 0.0232
            if r < 4:
                for k in range(nb):
                    self.boite('touche', (0.0188, 0.0188, 0.0085), (kx - 0.163 + retrait + k * 0.0228 + (0.346 - nb * 0.0228 - retrait) * 0, yk, kz + 0.0205), M['plastique'], g, biseau=0.002, seg=3)
            else:
                x = kx - 0.163
                for largeur in (0.026, 0.026, 0.026, 0.142, 0.026, 0.026, 0.026, 0.020):
                    self.boite('touche', (largeur - 0.004, 0.0188, 0.0085), (x + largeur / 2 - 0.002, yk, kz + 0.0205), M['plastique'], g, biseau=0.002, seg=3)
                    x += largeur
        # souris
        self.galet('souris', (0.032, 0.058, 0.036), (kx + 0.27, ky + 0.005, 0.002), M['plastique'], g)
        self.boite('souris_fente', (0.0012, 0.046, 0.004), (kx + 0.27, ky + 0.038, 0.0335), M['noir_mat'], g, biseau=0, rot=Matrix.Rotation(rad(-24), 4, 'X'))
        self.cylindre('souris_molette', 0.0062, 0.0060, (kx + 0.27, ky + 0.034, 0.0340), self.led(teinte(0.6), 1.6), g, axe='X', seg=20, biseau=0.001)
        self.galet('souris_lisere', (0.0338, 0.0598, 0.0030), (kx + 0.27, ky + 0.005, 0.0004), self.led_degrade(GLACE, VIOLET, 1.4, 1), g)

    def _pompe(self):
        g, M = 'pompe', self.M
        self.cylindre('pompe_base', 0.033, 0.030, (CX, YC - 0.019, CZ), M['plastique_mat'], g, axe='Y', seg=64, biseau=0.002)
        self.cylindre('pompe_bague', 0.0365, 0.014, (CX, YC - 0.041, CZ), M['alu_sombre'], g, axe='Y', seg=64, biseau=0.003)
        self.cylindre('pompe_fond', 0.0318, 0.002, (CX, YC - 0.0475, CZ), M['miroir'], g, axe='Y', seg=64, biseau=0)
        self.anneau('pompe_halo1', 0.0245, 0.0285, 0.0016, (CX, YC - 0.0488, CZ), self.led(GLACE, 2.4), g, axe='Y')
        self.anneau('pompe_halo2', 0.0150, 0.0172, 0.0016, (CX, YC - 0.0488, CZ), self.led(VIOLET, 2.4), g, axe='Y')
        self.cylindre('pompe_point', 0.0042, 0.0016, (CX, YC - 0.0488, CZ), self.led(teinte(0.4), 2.2), g, axe='Y', seg=24, biseau=0)
        self.cylindre('pompe_verre', 0.0318, 0.0022, (CX, YC - 0.0508, CZ), M['verre'], g, axe='Y', seg=64, biseau=0)
        for k, dz in enumerate((0.011, -0.011)):
            self.cylindre(f'raccord_p{k}', 0.0082, 0.020, (CX + 0.041, YC - 0.021, CZ + dz), M['acier'], g, axe='X', seg=24, biseau=0.001)

    def _tuyaux(self):
        g, M = 'tuyaux', self.M
        xt, yt = XS - 0.071, YP - 0.014
        for k, (dz, zt) in enumerate(((0.011, ZB + 0.385), (-0.011, ZB + 0.3665))):
            p0 = Vector((CX + 0.052, YC - 0.021, CZ + dz))
            p3 = Vector((xt, yt, zt))
            pts = [p0, p0 + Vector((0.034, -0.012, 0.0)), p0 + Vector((0.072, -0.058 - 0.01 * k, 0.012)),
                   p3 + Vector((-0.060, -0.052 - 0.01 * k, -0.004)), p3 + Vector((-0.026, -0.006, 0.0)), p3]
            self.courbe(f'tuyau{k}', pts, 0.0064, M['caoutchouc'], g, resolution=8)
            self.cylindre(f'raccord_r{k}', 0.0082, 0.018, (xt + 0.004, yt, zt), M['acier'], g, axe='X', seg=24, biseau=0.001)

    def _radiateur_lateral(self):
        g, M = 'lateral', self.M
        self.boite('radiateur', (0.120, 0.027, 0.360), (XS, YP + 0.0165, ZB + 0.180), M['radiateur'], g, biseau=0.002)
        self.boite('reservoir_haut', (0.122, 0.052, 0.034), (XS, YP + 0.004, ZB + 0.378), M['plastique_mat'], g, biseau=0.004, seg=3)
        self.boite('reservoir_bas', (0.122, 0.030, 0.010), (XS, YP + 0.0165, ZB - 0.004), M['plastique_mat'], g, biseau=0.002)
        for k in range(3):
            self.ventilateur(f'vl{k}', g, (XS, YP - 0.0125, ZB + 0.060 + k * 0.120), '-Y', (2 - k) / 2)

    def _ventilateurs(self):
        for k in range(3):
            x = XR + 0.092 + k * 0.121
            self.ventilateur(f'vh{k}', 'haut', (x, YM, ZT - 0.0165), '-Z', k / 2)
            self.ventilateur(f'vb{k}', 'bas', (x, YM, Z0 + 0.0165), '+Z', 1 - k / 2)
        self.ventilateur('va', 'arriere', (XR + 0.0165, YM, CZ), '+X', 0.15)

    def _carte_graphique(self):
        g, M = 'gpu', self.M
        gx0, gl = XR + 0.007, 0.326
        gy1 = YC - 0.003
        gy0 = gy1 - 0.136
        gxc, gyc = gx0 + gl / 2, (gy0 + gy1) / 2
        zb = ZS - 0.056
        self.boite('gpu_dos', (gl, 0.136, 0.0026), (gxc, gyc, ZS + 0.0062), M['alu_sombre'], g, biseau=0.001)
        self.boite('gpu_dos_pli', (gl, 0.003, 0.013), (gxc, gy0 + 0.0015, ZS + 0.0002), M['alu_sombre'], g, biseau=0.001)
        self.boite('gpu_dos_ligne', (gl * 0.5, 0.0016, 0.0008), (gxc + 0.02, gy0 + 0.030, ZS + 0.0077), self.led_degrade(VIOLET, GLACE, 1.8, 0), g, biseau=0)
        self.boite('gpu_pcb', (gl - 0.02, 0.112, 0.0016), (gxc - 0.006, gyc + 0.010, ZS + 0.0025), M['pcb'], g, biseau=0)
        # ailettes en aluminium, visibles par les ouvertures du carénage
        ailette = self.boite('gpu_ailette', (0.0007, 0.128, 0.040), (gx0 + 0.016, gyc, ZS - 0.021), M['alu'], g, biseau=0)
        rang = ailette.modifiers.new('rang', 'ARRAY')
        rang.count = 118
        rang.use_relative_offset = False
        rang.use_constant_offset = True
        rang.constant_offset_displace = (0.0025, 0, 0)
        for k in range(5):
            self.cylindre(f'gpu_caloduc{k}', 0.003, gl - 0.05, (gxc, gy0 + 0.022 + k * 0.022, ZS - 0.003), M['acier'], g, axe='X', seg=16, biseau=0)
        # carénage : deux longerons, deux embouts, deux montants
        self.boite('gpu_longeron_haut', (gl, 0.0045, 0.0065), (gxc, gy0 + 0.00225, ZS - 0.0095), M['plastique'], g, biseau=0.001)
        self.boite('gpu_longeron_bas', (gl, 0.0065, 0.0135), (gxc, gy0 + 0.00325, zb + 0.00675), M['plastique'], g, biseau=0.002)
        self.boite('gpu_embout_av', (0.036, 0.137, 0.060), (gx0 + gl - 0.018, gyc, ZS - 0.0265), M['plastique'], g, biseau=0.006, seg=3)
        self.boite('gpu_embout_ar', (0.020, 0.137, 0.060), (gx0 + 0.010, gyc, ZS - 0.0265), M['plastique'], g, biseau=0.003, seg=3)
        zf = ZS - 0.0276   # milieu de la fenêtre entre les deux longerons
        self.boite('gpu_plaque', (0.084, 0.0050, 0.031), (gx0 + 0.156, gy0 + 0.0022, zf), M['plastique'], g, biseau=0.0012)
        self.boite('gpu_plaque_alu', (0.070, 0.0008, 0.019), (gx0 + 0.156, gy0 - 0.0005, zf), M['alu'], g, biseau=0.0003)
        for k in range(3):
            self.boite(f'gpu_embleme{k}', (0.0030, 0.0010, 0.0115), (gx0 + 0.134 + k * 0.0068, gy0 - 0.0011, zf), self.led(teinte(k / 2), 2.4), g, biseau=0,
                       rot=Matrix.Rotation(rad(-24), 4, 'Y'))
        self.boite('gpu_embleme_trait', (0.026, 0.0010, 0.0016), (gx0 + 0.170, gy0 - 0.0011, zf - 0.0045), self.led(teinte(0.5), 2.0), g, biseau=0)
        for k, x in enumerate((gx0 + 0.066, gx0 + 0.246)):
            self.boite(f'gpu_montant{k}', (0.006, 0.0040, 0.040), (x, gy0 + 0.0020, zf), M['plastique'], g, biseau=0.0008, rot=Matrix.Rotation(rad(-22), 4, 'Y'))
        # dos : fenêtre ajourée au bout de la carte, vis, rainures
        self.boite('gpu_dos_fenetre', (0.074, 0.094, 0.0006), (gx0 + 0.270, gyc, ZS + 0.0076), M['noir_mat'], g, biseau=0)
        for k in range(8):
            self.boite(f'gpu_dos_lame{k}', (0.074, 0.0042, 0.0016), (gx0 + 0.270, gyc - 0.0406 + k * 0.0116, ZS + 0.0082), M['alu_sombre'], g, biseau=0.0004)
        for k in range(2):
            self.boite(f'gpu_dos_rainure{k}', (0.150, 0.0014, 0.0005), (gx0 + 0.105, gy0 + 0.052 + k * 0.050, ZS + 0.0076), M['noir_mat'], g, biseau=0)
        for (dx, dy) in ((0.012, 0.012), (0.012, 0.124), (0.215, 0.012), (0.215, 0.124), (0.118, 0.068)):
            self.cylindre('gpu_vis', 0.0026, 0.0010, (gx0 + dx, gy0 + dy, ZS + 0.0078), M['acier'], g, seg=14, biseau=0)
        self.boite('gpu_barre', (0.214, 0.0022, 0.0052), (gxc - 0.012, gy0 - 0.0006, zb + 0.0075), self.led_degrade(GLACE, VIOLET, 2.4, 0), g, biseau=0.0008)
        # dessous : trois ventilateurs dans leurs ouvertures
        for k in range(3):
            xk = gx0 + 0.062 + k * 0.098
            base = Matrix.Translation((xk, gyc, zb + 0.004)) @ Matrix.Rotation(rad(180), 4, 'X')
            self._cadre_ventilateur(f'gpu_capot{k}', 0.098, 0.0445, 0.006, M['plastique'], g, base)
            self.anneau(f'gpu_cercle{k}', 0.0425, 0.0445, 0.003, (0, 0, 0.003), self.led(teinte(k / 2), 1.5), g, base=base)
            self._pales(f'gpu_helice{k}', 11, 0.0125, 0.0415, M['plastique'], g, base @ Matrix.Translation((0, 0, -0.002)), corde0=0.012, corde1=0.026, sens=-1)
            self.cylindre(f'gpu_moyeu{k}', 0.0125, 0.008, (0, 0, -0.001), M['plastique'], g, base=base, biseau=0.0015)
            self.cylindre(f'gpu_pastille{k}', 0.0095, 0.0005, (0, 0, 0.0032), M['alu_sombre'], g, base=base, biseau=0)
        self.boite('gpu_capot_bord', (gl, 0.019, 0.006), (gxc, gy1 - 0.0095, zb + 0.004), M['plastique'], g, biseau=0.001)
        self.boite('gpu_capot_bord2', (gl, 0.019, 0.006), (gxc, gy0 + 0.0095, zb + 0.004), M['plastique'], g, biseau=0.001)
        # équerre et connecteur d'alimentation
        self.boite('gpu_equerre', (0.0015, 0.122, 0.052), (XR + 0.0052, gy1 - 0.058, ZS - 0.020), M['acier'], g, biseau=0)
        self.boite('gpu_prise', (0.024, 0.013, 0.012), (gx0 + 0.196, gy0 + 0.016, ZS + 0.013), M['plastique_mat'], g, biseau=0.001)
        self.gpu = {'x0': gx0, 'l': gl, 'y0': gy0, 'y1': gy1, 'prise': (gx0 + 0.196, gy0 + 0.016, ZS + 0.019)}

    def _cables(self):
        g, M = 'cables', self.M
        r = 0.0021
        # 24 broches : douze brins sur deux rangs, de la cloison vers le bord de la carte mère
        for k in range(12):
            z = BZ1 - 0.094 - (k // 2) * 0.0092
            rang = (k % 2) * 0.0048
            self.courbe(f'atx{k}', [(BX1 + 0.030, YP - 0.001, z), (BX1 + 0.030, YP - 0.018 - rang, z), (BX1 + 0.016, YC - 0.036 - rang, z),
                                   (BX1 - 0.002, YC - 0.030 - rang, z), (BX1 - 0.007, YC - 0.012 - rang * 0.5, z)], r, M['gaine'], g)
        for k in range(2):
            self.boite(f'peigne_atx{k}', (0.004, 0.012, 0.062), (BX1 + 0.022 - k * 0.012, YC - 0.031 - k * 0.002, BZ1 - 0.117), M['plastique'], g, biseau=0.0008)
        self.boite('passe_cable', (0.012, 0.004, 0.090), (BX1 + 0.030, YP - 0.001, BZ1 - 0.117), M['caoutchouc'], g, biseau=0.0015)
        # carte graphique : huit brins qui montent de la prise et repartent vers la cloison
        px, py, pz = self.gpu['prise']
        for k in range(8):
            dx = (k // 2 - 1.5) * 0.0052
            dy = (k % 2) * 0.0048
            self.courbe(f'pcie{k}', [(px + dx, py + dy, pz), (px + dx, py + dy, pz + 0.030), (px + 0.020 + dx, py + 0.020 + dy, pz + 0.060),
                                     (BX1 + 0.012 + dx * 0.5, YC - 0.050 + dy, pz + 0.058), (BX1 + 0.030, YP - 0.020 + dy, pz + 0.040), (BX1 + 0.030, YP - 0.001, pz + 0.034 - dx)],
                        r, M['gaine'], g)
        self.boite('passe_cable2', (0.012, 0.004, 0.050), (BX1 + 0.030, YP - 0.001, pz + 0.036), M['caoutchouc'], g, biseau=0.0015)
        # petits câbles de façade, du bas de la carte mère vers les passe-câbles
        for i, (kb, kp) in enumerate(((1, 0), (3, 1), (6, 2))):
            xb, xp = BX0 + 0.030 + kb * 0.029, BX0 + 0.045 + kp * 0.078
            for j in range(4):
                dx = (j - 1.5) * 0.0028
                self.courbe(f'facade{i}_{j}', [(xb + dx, YC - 0.008, BZ0 + 0.004), (xb + dx, YC - 0.017, BZ0 - 0.004), (xp + dx, YC - 0.015, BZ0 - 0.015),
                                             (xp + dx, YP - 0.001, BZ0 - 0.021)], 0.0012, M['gaine'], g, resolution=3)
        # alimentation du processeur, en haut à gauche
        for k in range(8):
            dx = (k // 2) * 0.0052
            dy = (k % 2) * 0.0048
            self.courbe(f'eps{k}', [(BX0 + 0.022 + dx, YP - 0.001, BZ1 + 0.012), (BX0 + 0.022 + dx, YC - 0.018 - dy, BZ1 + 0.014),
                                    (BX0 + 0.022 + dx, YC - 0.020 - dy, BZ1 + 0.004), (BX0 + 0.022 + dx, YC - 0.010 - dy * 0.5, BZ1 - 0.002)], r, M['gaine'], g)

    def _boitier(self):
        g, M = 'chassis', self.M
        zc = Z0 + H / 2
        self.boite('plancher', (D, W, 0.004), (0, 0, Z0 + 0.002), M['chassis'], g, biseau=0.0015)
        self.boite('toit', (D, W, 0.004), (0, 0, ZT - 0.002), M['carrosserie'], g, biseau=0.0015)
        self.boite('toit_grille', (0.376, 0.132, 0.0012), (XR + 0.213, YM, ZT + 0.0003), M['grille'], g, biseau=0)
        self.boite('fond', (0.004, W, H - 0.008), (XR + 0.002, 0, zc), M['carrosserie'], g, biseau=0.001)
        self.boite('flanc_droit', (D, 0.003, H - 0.008), (0, W / 2 - 0.0015, zc), M['carrosserie'], g, biseau=0.001)
        self.boite('flanc_grille', (0.150, 0.001, 0.380), (XS, W / 2 + 0.0002, ZB + 0.180), M['grille'], g, biseau=0)
        # cloison : un pan derrière la carte mère, un pan vers la façade, ouverte au niveau du radiateur
        x1 = XS - 0.062
        self.boite('cloison', (x1 - XR, 0.003, H - 0.008), ((XR + x1) / 2, YP + 0.0015, zc), M['chassis'], g, biseau=0.0008)
        x2 = XS + 0.062
        self.boite('cloison_avant', (XF - x2, 0.003, H - 0.008), ((x2 + XF) / 2, YP + 0.0015, zc), M['chassis'], g, biseau=0.0008)
        self.boite('cloison_haut', (0.124, 0.003, ZT - 0.004 - (ZB + 0.395)), (XS, YP + 0.0015, (ZT - 0.004 + ZB + 0.395) / 2), M['chassis'], g, biseau=0)
        for k in range(3):
            self.boite(f'passe_bas{k}', (0.062, 0.004, 0.013), (BX0 + 0.045 + k * 0.078, YP - 0.001, BZ0 - 0.021), M['caoutchouc'], g, biseau=0.0015)
        for k in range(2):
            self.boite(f'passe_haut{k}', (0.062, 0.004, 0.013), (BX0 + 0.070 + k * 0.110, YP - 0.001, BZ1 + 0.016), M['caoutchouc'], g, biseau=0.0015)
        # façade de la seconde chambre, avec le bouton et les prises
        lf = W / 2 - YP
        self.boite('facade', (0.004, lf, H - 0.008), (XF - 0.002, YP + lf / 2, zc), M['facade'], g, biseau=0.001)
        self.boite('lisere', (0.0030, 0.0042, H - 0.034), (XF - 0.0006, YP + 0.0002, zc), self.led_degrade(GLACE, VIOLET, 3.4, 2), g, biseau=0)
        self.boite('sous_caisse', (D - 0.110, 0.150, 0.0016), (0, 0, Z0 - 0.0012), self.led_degrade(GLACE, VIOLET, 1.6, 0), g, biseau=0)
        yb = YP + lf / 2
        self.cylindre('bouton', 0.0062, 0.003, (XF + 0.0012, yb, ZT - 0.040), M['alu_sombre'], g, axe='X', seg=32, biseau=0.0008)
        self.anneau('bouton_halo', 0.0064, 0.0078, 0.0012, (XF + 0.0004, yb, ZT - 0.040), self.led(GLACE, 2.2), g, axe='X', seg=40)
        for k in range(2):
            self.boite(f'usb{k}', (0.0014, 0.0135, 0.0058), (XF + 0.0002, yb, ZT - 0.066 - k * 0.014), M['noir_brillant'], g, biseau=0)
        self.boite('usbc', (0.0014, 0.0090, 0.0036), (XF + 0.0002, yb, ZT - 0.094), M['noir_brillant'], g, biseau=0)
        self.cylindre('jack', 0.0020, 0.0014, (XF + 0.0002, yb, ZT - 0.108), M['noir_brillant'], g, axe='X', seg=16, biseau=0)
        # montants et bandeaux qui encadrent les vitres
        self.boite('bandeau_bas', (D, 0.007, 0.014), (0, YG + 0.0035, Z0 + 0.007), M['chassis'], g, biseau=0.0015)
        self.boite('bandeau_haut', (D, 0.007, 0.010), (0, YG + 0.0035, ZT - 0.005), M['chassis'], g, biseau=0.0015)
        self.boite('bandeau_bas_av', (0.007, 0.188, 0.014), (XF - 0.0035, YG + 0.094, Z0 + 0.007), M['chassis'], g, biseau=0.0015)
        self.boite('bandeau_haut_av', (0.007, 0.188, 0.010), (XF - 0.0035, YG + 0.094, ZT - 0.005), M['chassis'], g, biseau=0.0015)
        self.boite('montant_arriere', (0.010, 0.007, H - 0.008), (XR + 0.005, YG + 0.0035, zc), M['chassis'], g, biseau=0.0015)
        # pieds
        for k, y in enumerate((YG + 0.040, W / 2 - 0.040)):
            self.boite(f'pied{k}', (D - 0.070, 0.026, Z0 - 0.003), (0, y, (Z0 - 0.003) / 2 + 0.0015), M['chassis'], g, biseau=0.003, seg=3)
            self.boite(f'patin{k}', (D - 0.090, 0.018, 0.003), (0, y, 0.0015), M['noir_mat'], g, biseau=0.001)
        # arrière : grille du ventilateur, plaque des prises, caches des ports, alimentation
        for k, r in enumerate((0.018, 0.031, 0.044, 0.056)):
            self.anneau(f'grille_ar{k}', r - 0.0011, r + 0.0011, 0.002, (XR - 0.0006, YM, CZ), M['chassis'], g, axe='X', seg=48)
        for k in range(2):
            self.boite(f'grille_ar_croix{k}', (0.002, 0.116, 0.0026), (XR - 0.0006, YM, CZ), M['chassis'], g, biseau=0, rot=Matrix.Rotation(rad(45 + 90 * k), 4, 'X'))
        self.boite('plaque_io', (0.0016, 0.044, 0.158), (XR - 0.0003, YC - 0.024, BZ1 - 0.086), M['acier_sombre'], g, biseau=0)
        for k in range(6):
            self.boite(f'port_io{k}', (0.002, 0.014 + (k % 2) * 0.006, 0.012), (XR - 0.0008, YC - 0.024, BZ1 - 0.024 - k * 0.024), M['noir_brillant'], g, biseau=0)
        for k in range(7):
            self.boite(f'cache_pci{k}', (0.0016, 0.118, 0.0165), (XR - 0.0003, YC - 0.064, ZS - 0.020 - k * 0.0203 + 0.040), M['grille'], g, biseau=0)
        self.boite('alim_dos', (0.0016, 0.086, 0.150), (XR - 0.0003, YP + 0.052, Z0 + 0.100), M['grille'], g, biseau=0)
        self.boite('alim_prise', (0.003, 0.030, 0.024), (XR - 0.0010, YP + 0.052, Z0 + 0.046), M['noir_brillant'], g, biseau=0.001)
        # vitres
        self.boite('vitre_cote', (D - 0.012, 0.004, H - 0.020), (0.001, YG + 0.002, zc + 0.001), M['verre'], 'vitre_cote', biseau=0.0006)
        self.boite('vitre_avant', (0.004, 0.184, H - 0.020), (XF - 0.002, YG + 0.004 + 0.092, zc + 0.001), M['verre'], 'vitre_avant', biseau=0.0006)

    def _construire(self):
        centres = {
            'chassis': (0, 0, Z0 + H / 2), 'vitre_cote': (0, YG, Z0 + H / 2), 'vitre_avant': (XF, YG + 0.094, Z0 + H / 2),
            'carte_mere': ((BX0 + BX1) / 2, YC, (BZ0 + BZ1) / 2), 'memoire': (BX0 + 0.190, YC - 0.03, BZ1 - 0.088), 'pompe': (CX, YC - 0.03, CZ),
            'tuyaux': (CX, YC, CZ), 'lateral': (XS, YP, ZB + 0.180), 'haut': (XR + 0.213, YM, ZT - 0.0165), 'bas': (XR + 0.213, YM, Z0 + 0.0165),
            'arriere': (XR + 0.0165, YM, CZ), 'gpu': (XR + 0.170, YC - 0.071, ZS - 0.024), 'cables': (BX1, YC, BZ1 - 0.1),
            'processeur': (CX, YC - 0.005, CZ), 'ssd': (BX0 + 0.126, YC - 0.001, BZ1 - 0.134), 'alimentation': (XR + 0.086, YP + 0.052, Z0 + 0.100),
            'ecran': (0.0, 1.85, 0.15),
        }
        for nom, centre in centres.items():
            self.groupe(nom, centre)
        self._boitier()
        self._carte_mere()
        self._processeur()
        self._ssd()
        self._alimentation()
        self._memoire()
        self._pompe()
        self._radiateur_lateral()
        self._ventilateurs()
        self._carte_graphique()
        self._tuyaux()
        self._cables()
        self._ecran(self.image_ecran)
        for o in self.groupes['ecran']['objets']:        # hors du PC : affiché seulement quand on le demande
            o.hide_render = True

    # ------------------------------------------------------------------ mises en scène
    def tourner(self, degres):
        self.racine.rotation_euler = (0, 0, rad(degres))

    def montrer(self, groupes=None):
        """N'affiche que les groupes cités (tous si None)."""
        for nom, g in self.groupes.items():
            cache = groupes is not None and nom not in groupes
            for o in g['objets']:
                o.hide_render = cache

    ECLATEMENT = {
        'vitre_cote': (-0.36, -0.48, 0.0), 'vitre_avant': (0.30, -0.10, 0.0), 'gpu': (0.02, -0.40, -0.02), 'memoire': (0.02, -0.22, 0.05),
        'pompe': (0.0, -0.30, 0.03), 'processeur': (0.0, -0.14, 0.0), 'ssd': (0.0, -0.16, 0.0), 'lateral': (0.22, -0.06, 0.0),
        'haut': (0.0, 0.0, 0.20), 'bas': (0.04, -0.30, 0.0), 'arriere': (-0.20, -0.10, 0.12), 'alimentation': (-0.36, 0.0, 0.0),
        'carte_mere': (0.0, -0.07, 0.0),
    }

    def eclater(self, facteur):
        """Écarte les pièces du boîtier (0 = monté, 1 = vue éclatée). Tuyaux et câbles sont masqués dès que ça bouge."""
        for nom, g in self.groupes.items():
            d = Vector(self.ECLATEMENT.get(nom, (0, 0, 0))) * facteur
            g['vide'].location = g['centre'] + d
        for nom in ('tuyaux', 'cables'):
            for o in self.groupes[nom]['objets']:
                o.hide_render = facteur > 0.02
