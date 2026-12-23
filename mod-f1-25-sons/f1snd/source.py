"""Du vrai enregistrement aux rampes du jeu.

1. lire() charge un fichier audio quelconque (via ffmpeg) en 48 kHz.
2. analyser() suit le regime, repere les changements de rapport et decoupe
   l'enregistrement en series de cycles moteur consecutifs, en charge
   (regime qui monte) ou au lacher (regime qui descend).
3. construire_rampe() remplit la grille de grains d'une section du jeu avec ces
   cycles, en gardant des series consecutives aussi longues que possible.
"""
import subprocess
import numpy as np
from scipy.ndimage import uniform_filter1d
from .bdlfile import CYCLE_K, SR
from .regime import track_rpm
from . import granular as G


def lire(path):
    """Renvoie un tableau (canaux, echantillons) en float, 48 kHz, 1 ou 2 canaux."""
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', str(SR), '-ac', '2', '-']
    raw = subprocess.run(cmd, check=True, stdout=subprocess.PIPE).stdout
    x = np.frombuffer(raw, dtype='<i2').astype(np.float64).reshape(-1, 2).T
    return x


class Serie:
    """Une suite de cycles moteur consecutifs dans l'enregistrement."""
    __slots__ = ('marks', 'rpm', 'charge', 'used')

    def __init__(self, marks, charge):
        self.marks = np.asarray(marks, dtype=np.float64)
        self.rpm = CYCLE_K / np.diff(self.marks)
        self.charge = charge
        self.used = np.zeros(len(self.rpm), dtype=np.int32)


def _affiner(x, marks, span=0.012, steps=9):
    """Ajuste chaque longueur de cycle pour que le cycle suivant lui ressemble le plus."""
    m = [marks[0]]
    xo = None
    for k in range(len(marks) - 1):
        L = marks[k + 1] - marks[k]
        a = int(m[-1])
        n = int(L)
        if a + int(L * (2 + span)) + 2 >= len(x) or n < 64:
            m.append(m[-1] + L)
            continue
        ref = x[a:a + n]
        ref = ref - ref.mean()
        best, bl = -2.0, L
        for f in np.linspace(1 - span, 1 + span, steps):
            lag = int(round(L * f))
            v = x[a + lag:a + lag + n]
            v = v - v.mean()
            c = float(np.dot(ref, v) / (np.linalg.norm(ref) * np.linalg.norm(v) + 1e-9))
            if c > best:
                best, bl = c, L * f
        m.append(m[-1] + bl)
    return np.array(m)


def analyser(x, rpm_min=5200.0, rpm_max=13800.0, conf_min=3.0, pente_charge=-200.0, pente_lacher=-600.0,
             min_cycles=8, verbose=True, suivi=None):
    """x : signal mono 48 kHz. Renvoie (series, t, rpm, conf).

    En charge : regime qui monte, qui reste stable ou qui baisse tres lentement
    (pleine charge en ligne droite). Au lacher : regime qui chute vite (freinage).
    Entre les deux, on ne sait pas : ces passages ne sont pas utilises."""
    t, rpm, conf = suivi if suivi is not None else track_rpm(x, rpm_min=rpm_min, rpm_max=rpm_max)
    lr = np.log(rpm)
    saut = np.abs(np.diff(lr, prepend=lr[0])) > 0.03           # changement de rapport (ou erreur)
    ok = conf >= conf_min
    series = []
    n = len(t)
    i = 0
    dt = t[1] - t[0]
    while i < n:
        if not ok[i]:
            i += 1
            continue
        j = i + 1
        while j < n and ok[j] and not saut[j]:
            j += 1
        if j - i >= 12:                                        # au moins 120 ms sans saut
            seg = slice(i + 2, j - 2)                          # on ecarte les bords (transitoires)
            r = uniform_filter1d(rpm[seg], size=5, mode='nearest')
            pente = np.gradient(r, dt)
            pente = uniform_filter1d(pente, size=9, mode='nearest')
            tt = t[seg]
            # decoupe en morceaux de meme signe de pente
            cls = np.where(pente >= pente_charge, 1, np.where(pente <= pente_lacher, -1, 0))
            a = 0
            while a < len(cls):
                b = a + 1
                while b < len(cls) and cls[b] == cls[a]:
                    b += 1
                if cls[a] != 0 and b - a >= 6:
                    s0, s1 = int(tt[a] * SR), int(tt[b - 1] * SR)
                    ns = np.arange(s0, s1)
                    fc = np.interp(ns / SR, tt[a:b], r[a:b]) / 120.0
                    ph = np.cumsum(fc) / SR
                    k = np.arange(0, int(ph[-1]) + 1)
                    marks = s0 + np.interp(k, ph, np.arange(len(ph)))
                    if len(marks) - 1 >= min_cycles:
                        marks = _affiner(x, marks)
                        series.append(Serie(marks, cls[a] > 0))
                a = b
        i = j
    if verbose:
        for nom, ch in (('en charge', True), ('au lacher', False)):
            ss = [s for s in series if s.charge == ch]
            if ss:
                allr = np.concatenate([s.rpm for s in ss])
                print('  %s : %d series, %d cycles (%.1f s), regimes %.0f a %.0f tr/min'
                      % (nom, len(ss), len(allr), sum(s.marks[-1] - s.marks[0] for s in ss) / SR, allr.min(), allr.max()))
            else:
                print('  %s : rien de trouve' % nom)
    return series, t, rpm, conf


def _longueur_possible(s, i, rt, k, tol, cap=80):
    n = 0
    while k + n < len(rt) and i + n < len(s.rpm) and n < cap and abs(s.rpm[i + n] / rt[k + n] - 1) <= tol:
        n += 1
    return n


def _caler_phase(xo, m_old, i_old, m_new, i_new, lt, n_try=64):
    """Decalage (en echantillons source) a appliquer a la nouvelle serie pour que son
    onde prolonge au mieux celle de l'ancienne a la jonction."""
    n = np.arange(int(lt), dtype=np.float64)
    i_ref = i_old + 1 if i_old + 2 < len(m_old) else i_old          # suite naturelle de l'ancienne serie
    ref = G.read(xo, m_old[i_ref] + n * ((m_old[i_ref + 1] - m_old[i_ref]) / lt))
    ref = ref - ref.mean()
    ls = m_new[i_new + 1] - m_new[i_new]
    best, bd = -2.0, 0.0
    for d in np.linspace(0, ls, n_try, endpoint=False):
        v = G.read(xo, m_new[i_new] + d + n * (ls / lt))
        v = v - v.mean()
        c = float(np.dot(ref, v) / (np.linalg.norm(ref) * np.linalg.norm(v) + 1e-9))
        if c > best:
            best, bd = c, d
    return bd


def construire_rampe(x, series, tgt_marks, tgt_count, charge, tol=0.02, xfade=96, seed=0, transpo_max=0.15):
    """Remplit une section du jeu avec de vrais cycles moteur.

    Renvoie (signal, poids, info). `poids` vaut 1 la ou un vrai son existe a ce regime
    (a `transpo_max` pres) et 0 ailleurs : l'appelant y garde le son d'origine du jeu."""
    rng = np.random.default_rng(seed)
    ss = [s for s in series if s.charge == charge]
    if not ss:
        raise ValueError('aucune serie %s dans l enregistrement' % ('en charge' if charge else 'au lacher'))
    for s in ss:
        s.used[:] = 0
    # le dernier cycle de chaque serie sert de marge pour le calage de phase
    allr = np.concatenate([s.rpm[:-1] for s in ss])
    owner = np.concatenate([np.full(len(s.rpm) - 1, n) for n, s in enumerate(ss)])
    local = np.concatenate([np.arange(len(s.rpm) - 1) for s in ss])
    order = np.argsort(allr)
    sr_sorted = allr[order]
    r_lo, r_hi = float(sr_sorted[0]), float(sr_sorted[-1])
    nreal = len(tgt_marks) - 1
    tm = list(np.asarray(tgt_marks, dtype=np.float64))
    lt = np.diff(tm)
    while tm[-1] < tgt_count + xfade:                          # grains virtuels jusqu'a la fin
        tm.append(tm[-1] + lt[-1])
    lt = np.diff(tm)
    rt = uniform_filter1d(CYCLE_K / lt, size=5, mode='nearest')
    xo = G.oversample(x)
    choix = []                                                 # (serie, cycle, decalage de phase)
    cur = None
    for k in range(len(rt)):
        r = rt[k]
        if cur is not None:
            s, i, d = cur
            if i + 1 < len(ss[s].rpm) - 1 and abs(ss[s].rpm[i + 1] / r - 1) <= tol:
                cur = (s, i + 1, d)
                ss[s].used[i + 1] += 1
                choix.append(cur)
                continue
        lo, hi = np.searchsorted(sr_sorted, [r * (1 - tol), r * (1 + tol)])
        if hi > lo:
            cand = order[lo:hi]
            if len(cand) > 48:
                cand = rng.choice(cand, 48, replace=False)
            best, bs = None, -1e9
            for c in cand:
                s, i = int(owner[c]), int(local[c])
                sc = _longueur_possible(ss[s], i, rt, k, tol) - 6.0 * ss[s].used[i] + rng.uniform(0, 1)
                if sc > bs:
                    bs, best = sc, (s, i)
        else:                                                  # regime absent de l'enregistrement
            c = order[min(max(np.searchsorted(sr_sorted, r), 0), len(order) - 1)]
            s, i = int(owner[c]), int(local[c])
            if cur is not None and cur[1] + 1 < len(ss[cur[0]].rpm) - 1 and abs(ss[cur[0]].rpm[cur[1] + 1] / allr[c] - 1) < 0.04:
                best = None                                    # on continue la serie extreme en cours
                cur = (cur[0], cur[1] + 1, cur[2])
            else:
                best = (s, max(0, i - int(rng.integers(0, 12))))
        if best is not None:
            d = 0.0
            if cur is not None:
                d = _caler_phase(xo, ss[cur[0]].marks + cur[2], cur[1], ss[best[0]].marks, best[1], lt[k])
            cur = (best[0], best[1], d)
        ss[cur[0]].used[cur[1]] += 1
        choix.append(cur)
    out = np.zeros(tgt_count)
    poids = np.zeros(tgt_count)
    h = xfade / 2.0
    ratio = np.empty(len(lt))
    for k in range(len(lt)):
        a, b = tm[k], tm[k + 1]
        s, i, d = choix[k]
        m = ss[s].marks
        ls = m[i + 1] - m[i]
        ratio[k] = lt[k] / ls
        n0 = max(0, int(np.ceil(a - h)))
        n1 = min(tgt_count - 1, int(np.floor(b + h)))
        if n1 < n0:
            continue
        n = np.arange(n0, n1 + 1, dtype=np.float64)
        w_in = np.ones_like(n) if k == 0 else np.clip((n - (a - h)) / xfade, 0, 1)
        w_out = np.clip(((b + h) - n) / xfade, 0, 1)
        out[n0:n1 + 1] += w_in * w_out * G.read(xo, m[i] + d + (n - a) * (ls / (b - a)))
        if abs(ratio[k] - 1) <= transpo_max:
            poids[n0:n1 + 1] = 1.0
    poids = uniform_filter1d(poids, size=int(0.12 * SR), mode='nearest')
    cons = np.mean([choix[k + 1][:2] == (choix[k][0], choix[k][1] + 1) for k in range(nreal - 1)])
    rt_real = CYCLE_K / np.diff(np.asarray(tgt_marks, dtype=np.float64))
    vrai = np.abs(ratio[:nreal] - 1) <= transpo_max
    info = {'consecutifs': float(cons), 'grains': nreal, 'vrais': int(vrai.sum()),
            'plage_source': (r_lo, r_hi),
            'plage_vraie': (float(rt_real[vrai].min()), float(rt_real[vrai].max())) if vrai.any() else None}
    return out, poids, info
