#!/usr/bin/env python3
"""Outils pour les sons moteur de F1 25 (fichiers .bdl).

  python outils.py info     fichier.bdl
  python outils.py exporter fichier.bdl dossier_wav/
  python outils.py etouffer fichier.bdl sortie.bdl          (test : son etouffe, tres audible)
  python outils.py greffer  cible.bdl source.bdl sortie.bdl (timbre de 'source' sur la grille de 'cible')
  python outils.py fabriquer cible.bdl enregistrement sortie.bdl
                            (vrai enregistrement, wav/mp3/m4a/mp4... -> fichier pour le jeu)

Dependances : numpy, scipy. Les fichiers .bdl et les sons ne vont pas dans le depot.
"""
import os
import sys
import numpy as np
from scipy import signal
from f1snd.bdlfile import Bundle, SR, write_wav
from f1snd import granular as G


def info(path):
    b = Bundle.load(path)
    print(os.path.basename(path), '- version', b.version, '-', len(b.sections), 'sections')
    for s in b.sections:
        sens = 'montee ' if s.ascending else 'descente'
        print('  section %d : %s %5.0f -> %5.0f tr/min, %6.3f s, %d echantillons, %d grains'
              % (s.index, sens, s.rpm[0], s.rpm[-1], s.seconds, s.count, len(s.marks)))


def exporter(path, outdir):
    b = Bundle.load(path)
    os.makedirs(outdir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(path))[0]
    for s in b.sections:
        write_wav(os.path.join(outdir, '%s_section%d.wav' % (stem, s.index)), b.pcm(s.index))


def etouffer(path, out):
    b = Bundle.load(path)
    sos = signal.butter(6, 500, 'low', fs=SR, output='sos')
    rep = {}
    for s in b.sections:
        x = b.pcm(s.index).astype(np.float64)
        y = signal.sosfiltfilt(sos, x)
        gain = min(np.sqrt((x ** 2).mean() / ((y ** 2).mean() + 1e-9)), 10 ** (9 / 20))
        rep[s.index] = G.to_int16(y * gain)
    open(out, 'wb').write(b.build(rep))


def greffer(cible, source, out):
    t, s = Bundle.load(cible), Bundle.load(source)
    if len(t.sections) != len(s.sections):
        raise SystemExit('nombre de sections different')
    rep = {}
    for ts, ss in zip(t.sections, s.sections):
        if ts.ascending != ss.ascending:
            raise SystemExit('section %d : sens de rampe different' % ts.index)
        y, j, _ = G.retime(s.pcm(ss.index).astype(np.float64), ss.marks, ts.marks, ts.count)
        y = G.match_level(y, t.pcm(ts.index).astype(np.float64))
        rep[ts.index] = G.to_int16(y)
        print('  section %d : %d grains, %.0f %% consecutifs' % (ts.index, len(j), 100 * np.mean(np.diff(j) == 1)))
    open(out, 'wb').write(t.build(rep))


def fabriquer(cible, enregistrement, out):
    from f1snd import source as S
    t = Bundle.load(cible)
    x = S.lire(enregistrement)
    mono = x.mean(axis=0)
    print('enregistrement : %.1f s' % (len(mono) / SR))
    series, tt, rpm, conf = S.analyser(mono)
    # deux prises de micro dans le jeu : on prend le canal gauche pour l'une, le droit pour l'autre
    # s'ils different vraiment ; sinon le meme son avec un tirage de series different.
    c = np.corrcoef(x[0], x[1])[0, 1] if x[0].std() > 0 and x[1].std() > 0 else 1.0
    stereo = c < 0.97
    print('canaux gauche/droite :', 'differents (correlation %.2f), un par prise de micro' % c if stereo else 'identiques, meme son pour les deux prises')
    rep = {}
    for ts in t.sections:
        prise = ts.index // 2
        sig = x[prise] if stereo else mono
        orig = t.pcm(ts.index).astype(np.float64)
        y, poids, info = S.construire_rampe(sig, series, ts.marks, ts.count, charge=ts.ascending, seed=10 + ts.index)
        # mise a niveau globale (un enregistrement peut etre tres faible), puis enveloppe du jeu
        z = poids > 0.5
        if z.any():
            y = y * np.sqrt((orig[z] ** 2).mean() / ((y[z] ** 2).mean() + 1e-9))
        y = G.match_level(y, orig)
        # la ou l'enregistrement n'a pas ce regime, on garde le son d'origine du jeu
        y = np.sqrt(poids) * y + np.sqrt(1 - poids) * orig
        rep[ts.index] = G.to_int16(y)
        pv = info['plage_vraie']
        print('  section %d (%s) : vrai son sur %d grains sur %d (%s), %.0f %% consecutifs ; son du jeu garde ailleurs'
              % (ts.index, 'montee' if ts.ascending else 'descente', info['vrais'], info['grains'],
                 'de %.0f a %.0f tr/min' % pv if pv else 'aucun regime couvert', 100 * info['consecutifs']))
    open(out, 'wb').write(t.build(rep))


if __name__ == '__main__':
    cmds = {'info': (info, 1), 'exporter': (exporter, 2), 'etouffer': (etouffer, 2), 'greffer': (greffer, 3),
            'fabriquer': (fabriquer, 3)}
    if len(sys.argv) < 2 or sys.argv[1] not in cmds or len(sys.argv) - 2 != cmds[sys.argv[1]][1]:
        raise SystemExit(__doc__)
    cmds[sys.argv[1]][0](*sys.argv[2:])
