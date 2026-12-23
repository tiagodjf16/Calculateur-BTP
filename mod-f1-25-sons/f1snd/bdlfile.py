"""Lecture / ecriture des bundles moteur EGO (.bdl, versions 118 et 119) de F1 25.

Structure (apprise en lisant le code GPL-3.0 de l'outil public
"Ego Engine Sound Editor", fichier BdlDocument.cs, puis verifiee sur les fichiers) :

  fichier  = "bndl" + int32 version + en-tete (108 octets au total) + sections
  section  = "egoe" + int32 version + en-tete de 0x554C octets
             (frequence d'echantillonnage a +0x34, nombre d'echantillons a +0x5548)
             + PCM mono 16 bits little-endian
             + int32 1024 + 1024 float32 : regime (tr/min) reparti uniformement dans le temps
             + int32 N    + N float64    : position (en echantillons) du debut de chaque grain
             + queue : definitions de boucles ("Unnamed loop") par regime

Un grain = un cycle moteur complet = 2 tours de vilebrequin.
Seul le PCM est modifie par build() ; tout le reste est recopie octet pour octet.
"""
import struct
import numpy as np

SR = 48000
CYCLE_K = 2 * 60 * SR  # regime = CYCLE_K / longueur du grain en echantillons


class Section:
    def __init__(self, index, start, limit, data):
        self.index = index
        self.start = start
        self.limit = limit
        self.rate = struct.unpack_from('<i', data, start + 0x34)[0]
        if self.rate != SR or struct.unpack_from('<i', data, start + 0x44)[0] != 21760:
            raise ValueError('structure PCM inconnue')
        self.count = struct.unpack_from('<i', data, start + 0x5548)[0]
        self.pcm_off = start + 0x554C
        end = self.pcm_off + self.count * 2
        if self.count <= 0 or end + 4104 > limit:
            raise ValueError('limites PCM invalides')
        if struct.unpack_from('<i', data, end)[0] != 1024:
            raise ValueError('table de regime invalide')
        self.rpm = np.frombuffer(data, dtype='<f4', count=1024, offset=end + 4).astype(np.float64)
        tab = end + 4100
        n = struct.unpack_from('<i', data, tab)[0]
        if not (0 < n < 100000) or tab + 4 + n * 8 > limit:
            raise ValueError('table de positions invalide')
        self.marks = np.frombuffer(data, dtype='<f8', count=n, offset=tab + 4).copy()
        if np.any(np.diff(self.marks) < 0) or self.marks[-1] > self.count:
            raise ValueError('positions de grains invalides')

    @property
    def seconds(self):
        return self.count / SR

    @property
    def ascending(self):
        return self.rpm[-1] > self.rpm[0]

    def grain_rpm(self):
        return CYCLE_K / np.diff(self.marks)


class Bundle:
    def __init__(self, data):
        self.data = bytes(data)
        d = self.data
        if len(d) < 8 or d[:4] != b'bndl':
            raise ValueError('pas un bundle moteur .bdl')
        self.version = struct.unpack_from('<i', d, 4)[0]
        if self.version not in (118, 119):
            raise ValueError('version %d non geree' % self.version)
        key = b'egoe' + struct.pack('<i', self.version)
        offs, i = [], d.find(key)
        while i >= 0:
            offs.append(i)
            i = d.find(key, i + 4)
        if not offs or offs[0] != 108:
            raise ValueError('structure de sections inconnue')
        self.sections = [Section(k, st, offs[k + 1] if k + 1 < len(offs) else len(d), d)
                         for k, st in enumerate(offs)]

    @classmethod
    def load(cls, path):
        with open(path, 'rb') as f:
            return cls(f.read())

    def pcm(self, index):
        s = self.sections[index]
        return np.frombuffer(self.data, dtype='<i2', count=s.count, offset=s.pcm_off).copy()

    def build(self, replacements):
        """replacements : {index de section: tableau int16 de meme longueur}."""
        out = bytearray(self.data)
        for index, pcm in replacements.items():
            s = self.sections[index]
            pcm = np.asarray(pcm)
            if pcm.dtype != np.int16 or pcm.ndim != 1 or len(pcm) != s.count:
                raise ValueError('section %d : il faut exactement %d echantillons int16' % (index, s.count))
            out[s.pcm_off:s.pcm_off + s.count * 2] = pcm.astype('<i2').tobytes()
        out = bytes(out)
        # controle : meme taille, et rien d'autre que le PCM n'a bouge
        if len(out) != len(self.data):
            raise AssertionError('taille modifiee')
        chk = Bundle(out)
        pos = 0
        for s in self.sections:
            if out[pos:s.pcm_off] != self.data[pos:s.pcm_off]:
                raise AssertionError('donnees hors PCM modifiees')
            pos = s.pcm_off + s.count * 2
        if out[pos:] != self.data[pos:]:
            raise AssertionError('donnees hors PCM modifiees')
        assert len(chk.sections) == len(self.sections)
        return out


def write_wav(path, pcm):
    pcm = np.asarray(pcm, dtype='<i2')
    body = pcm.tobytes()
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', len(body) + 36) + b'WAVEfmt ')
        f.write(struct.pack('<IHHIIHH', 16, 1, 1, SR, SR * 2, 2, 16))
        f.write(b'data' + struct.pack('<I', len(body)) + body)
