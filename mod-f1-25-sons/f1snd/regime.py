"""Suivi du regime moteur (tr/min) dans un enregistrement, sans autre information que le son.

Principe : un moteur 4 temps produit des raies a tous les multiples de la frequence
de cycle f_c = regime / 120. Pour chaque regime candidat on mesure le contraste entre
l'energie sur ces raies et l'energie entre les raies, puis on choisit la trajectoire
la plus coherente dans le temps (programmation dynamique), en autorisant des sauts
(changements de rapport).
"""
import numpy as np
from scipy import signal
from scipy.ndimage import median_filter, uniform_filter1d

SR = 48000
DEC = 8            # on analyse a 6 kHz : les raies utiles sont sous 3 kHz
HOP = 60           # 10 ms a 6 kHz
NWIN = 512         # 85 ms : regimes eleves, qui varient vite
NWIN_LONG = 1024   # 170 ms : regimes bas, dont les raies sont serrees
SPLIT_RPM = 7000.0
NFFT = 4096


def _stft_db(x, nwin=NWIN):
    y = signal.resample_poly(np.asarray(x, dtype=np.float64), 1, DEC)
    # trames centrees aux memes instants quelle que soit la fenetre
    y = np.concatenate([np.zeros(nwin // 2), y, np.zeros(nwin // 2)])
    win = np.hanning(nwin)
    n = 1 + max(0, (len(y) - nwin) // HOP)
    idx = np.arange(nwin)[None, :] + HOP * np.arange(n)[:, None]
    spec = np.abs(np.fft.rfft(y[idx] * win, NFFT, axis=1))
    db = 20 * np.log10(spec + 1e-3)
    # blanchiment : on retire l'enveloppe spectrale lente pour ne garder que les raies
    env = median_filter(db, size=(1, 61), mode='nearest')
    return np.clip(db - env, -6, 30), db


def _comb_matrix(cands, fmax=1500.0, kmin=2):
    """Poids (candidat x bin) : +1 sur les raies k*f_c, -1 entre les raies."""
    nb = NFFT // 2 + 1
    binhz = (SR / DEC) / NFFT
    W = np.zeros((len(cands), nb))
    for c, rpm in enumerate(cands):
        fc = rpm / 120.0
        ks = np.arange(kmin, int(fmax / fc) + 1)
        if len(ks) == 0:
            continue
        for sign, freqs in ((1.0, ks * fc), (-0.5, (ks - 0.5) * fc), (-0.5, (ks + 0.5) * fc)):
            b = freqs / binhz
            i = np.floor(b).astype(int)
            fr = b - i
            ok = i + 1 < nb
            np.add.at(W[c], i[ok], sign * (1 - fr[ok]) / len(ks))
            np.add.at(W[c], i[ok] + 1, sign * fr[ok] / len(ks))
    return W


def track_rpm(x, rpm_min=3500.0, rpm_max=14500.0, step=0.004, jump_cost=6.0, move_cost=0.35, band=5):
    """Renvoie (t en secondes, regime, confiance) toutes les 10 ms."""
    ncand = int(np.log(rpm_max / rpm_min) / step) + 1
    cands = rpm_min * np.exp(step * np.arange(ncand))
    W = _comb_matrix(cands).T
    sal = _stft_db(x, NWIN)[0] @ W                          # (trames x candidats)
    low = cands < SPLIT_RPM
    if low.any():
        sal_long = _stft_db(x, NWIN_LONG)[0] @ W
        m = min(len(sal), len(sal_long))
        sal = sal[:m]
        sal[:, low] = sal_long[:m][:, low]
    n = len(sal)
    score = np.empty_like(sal)
    back = np.zeros(sal.shape, dtype=np.int32)
    score[0] = sal[0]
    ar = np.arange(ncand)
    for t in range(1, n):
        prev = score[t - 1]
        best = prev.copy()
        arg = ar.copy()
        for d in range(1, band + 1):
            for sh in (d, -d):
                cand = np.full(ncand, -np.inf)
                if sh > 0:
                    cand[sh:] = prev[:-sh] - move_cost * d
                    src = ar - sh
                else:
                    cand[:sh] = prev[-sh:] - move_cost * d
                    src = ar - sh
                better = cand > best
                best[better] = cand[better]
                arg[better] = src[better]
        g = int(np.argmax(prev))
        jump = prev[g] - jump_cost
        better = jump > best
        best[better] = jump
        arg[better] = g
        score[t] = best + sal[t]
        back[t] = arg
    path = np.empty(n, dtype=np.int64)
    path[-1] = int(np.argmax(score[-1]))
    for t in range(n - 1, 0, -1):
        path[t - 1] = back[t, path[t]]
    # affinage parabolique autour du candidat choisi
    rpm = np.empty(n)
    for t in range(n):
        c = path[t]
        if 0 < c < ncand - 1:
            a, b, d = sal[t, c - 1], sal[t, c], sal[t, c + 1]
            den = a - 2 * b + d
            off = 0.5 * (a - d) / den if abs(den) > 1e-9 else 0.0
            off = float(np.clip(off, -0.5, 0.5))
        else:
            off = 0.0
        rpm[t] = rpm_min * np.exp(step * (c + off))
    conf = sal[np.arange(n), path]
    t = np.arange(n) * HOP * DEC / SR
    return t, rpm, conf
