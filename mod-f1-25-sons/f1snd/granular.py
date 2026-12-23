"""Recalage granulaire : place le timbre d'une source sur la grille de grains d'une cible.

La cible garde exactement son nombre d'echantillons et ses positions de grains
(donc son regime a chaque instant) : le jeu lit le nouveau son comme l'ancien.
"""
import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d
from .bdlfile import CYCLE_K, SR

OS = 8  # sur-echantillonnage pour lire la source a des positions fractionnaires


def oversample(x):
    return signal.resample_poly(np.asarray(x, dtype=np.float64), OS, 1)


def read(xo, pos):
    p = np.clip(pos * OS, 0, len(xo) - 2)
    i = np.floor(p).astype(np.int64)
    fr = p - i
    return xo[i] * (1 - fr) + xo[i + 1] * fr


def smooth(v, n):
    if n <= 1 or len(v) < 3:
        return np.asarray(v, dtype=np.float64)
    return uniform_filter1d(np.asarray(v, dtype=np.float64), size=n, mode='nearest')


def choose_grains(src_rpm, tgt_rpm, tol=0.015, edge_run=16):
    """Pour chaque grain cible, l'indice d'un grain source de regime proche.

    On enchaine des grains sources CONSECUTIFS (son naturel) tant que leur regime
    reste a moins de `tol` du regime cible ; quand l'ecart depasse, on repart de
    l'autre bord de la tolerance, pour que la serie suivante soit la plus longue
    possible. Hors de la plage de la source, on tourne sur ses `edge_run` grains
    extremes au lieu de repeter un seul grain."""
    rs, rt = smooth(src_rpm, 5), smooth(tgt_rpm, 5)
    asc = rs[-1] > rs[0]
    mono = np.maximum.accumulate(rs) if asc else np.minimum.accumulate(rs)
    ar = np.arange(len(mono), dtype=np.float64)
    last = len(rs) - 1
    lo_r, hi_r = float(mono.min()), float(mono.max())
    edge_run = max(2, min(edge_run, last))

    def locate(r):
        r = min(max(r, lo_r), hi_r)
        if asc:
            return int(round(float(np.interp(r, mono + 1e-6 * ar, ar))))
        return int(round(float(np.interp(-r, -mono + 1e-6 * ar, ar))))

    j = np.empty(len(rt), dtype=np.int64)
    prev = None
    for k in range(len(rt)):
        r = rt[k]
        if prev is not None and prev + 1 <= last and abs(rs[prev + 1] / r - 1) <= tol:
            c = prev + 1
        elif r > hi_r * (1 + tol) or r < lo_r * (1 - tol):
            at_end = (r > hi_r) == asc  # l'extreme utile est-il a la fin de la source ?
            w0, w1 = (last - edge_run + 1, last) if at_end else (0, edge_run - 1)
            c = prev + 1 if prev is not None and w0 <= prev + 1 <= w1 else w0
        elif prev is None:
            c = locate(r)
        else:
            if prev + 1 > last:      # source epuisee : repartir plus tot dans la source
                want = r * (1 - 0.9 * tol) if asc else r * (1 + 0.9 * tol)
            elif rs[prev + 1] > r:   # source trop haute : repartir sous la cible
                want = r * (1 - 0.9 * tol)
            else:
                want = r * (1 + 0.9 * tol)
            c = locate(want)
            if abs(rs[c] / r - 1) > tol:
                c = locate(r)
            if c > last - 2:
                c = max(0, last - edge_run + 1)
        j[k] = min(max(c, 0), last)
        prev = j[k]
    return j, None


def retime(src, src_marks, tgt_marks, tgt_count, xfade=96, tol=0.015):
    src_marks = np.asarray(src_marks, dtype=np.float64)
    tm = list(np.asarray(tgt_marks, dtype=np.float64))
    ls = np.diff(src_marks)
    lt = np.diff(tm)
    j, idx = choose_grains(CYCLE_K / ls, CYCLE_K / lt, tol=tol)
    j = list(j)
    # grains virtuels pour couvrir la fin de la section, apres la derniere marque
    while tm[-1] < tgt_count + xfade:
        tm.append(tm[-1] + lt[-1])
        j.append(j[-1] + 1 if j[-1] + 1 <= len(ls) - 1 else max(0, len(ls) - 16))
    xo = oversample(src)
    out = np.zeros(tgt_count, dtype=np.float64)
    h = xfade / 2.0
    for k in range(len(tm) - 1):
        a, b = tm[k], tm[k + 1]
        n0 = max(0, int(np.ceil(a - h)))
        n1 = min(tgt_count - 1, int(np.floor(b + h)))
        if n1 < n0:
            continue
        n = np.arange(n0, n1 + 1, dtype=np.float64)
        w_in = np.ones_like(n) if k == 0 else np.clip((n - (a - h)) / xfade, 0, 1)
        w_out = np.clip(((b + h) - n) / xfade, 0, 1)
        jj = j[k]
        sp = src_marks[jj] + (n - a) * (ls[jj] / (b - a))
        out[n0:n1 + 1] += w_in * w_out * read(xo, sp)
    return out, np.array(j[:len(lt)]), idx


def envelope(x, win=0.10):
    n = max(1, int(win * SR))
    return np.sqrt(uniform_filter1d(np.asarray(x, dtype=np.float64) ** 2, size=n, mode='nearest') + 1e-9)


def match_level(x, ref, win=0.25, max_gain_db=6.0):
    """Donne a x l'enveloppe de volume (lente) de ref, pour garder l'equilibre du jeu."""
    g = envelope(ref, win) / envelope(x, win)
    lim = 10 ** (max_gain_db / 20)
    g = uniform_filter1d(np.clip(g, 1 / lim, lim), size=max(1, int(win * SR)), mode='nearest')
    return x * g


def to_int16(x, knee=29000.0):
    """Conversion en 16 bits avec ecretage doux au-dessus de 'knee'."""
    x = np.asarray(x, dtype=np.float64)
    a = np.abs(x)
    over = a > knee
    if over.any():
        room = 32767.0 - knee
        y = a.copy()
        y[over] = knee + room * np.tanh((a[over] - knee) / room)
        x = np.sign(x) * y
    return np.round(x).astype(np.int16)
