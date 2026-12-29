"""
From forms to figures: a Figure is a list of closed pieces (solid.py), each in the space it is easiest to model in; this file meshes
them, paints the light of a miniature into their corners, thins them to the versions the game draws, gives them their skin weights
and writes the files. Loaded after solid.py, parts.py and forms.py by build.py. The figure faces +z, +x is its own left.
"""
import hashlib, json, os, pickle, time, colorsys
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
RIG = json.load(open(os.path.join(HERE, 'rig.json'), encoding='utf8'))
BONES, PIVOT = RIG['bones'], {k: np.array(v, float) for k, v in RIG['pivots'].items()}
PARENT = RIG['parents']

# ─── Spaces ─────────────────────────────────────────────────────────────────
# body: Battlecross's drawn rig, 5% larger. head: the same, larger still and set down between the shoulders.
# arm: the left arm as it hangs, its shoulder at the origin, the back of the hand towards +x, the thumb towards +z, metres of ours.
# rig: ours as it is.
S = 1.05
def _space(R, s, t): return np.array(R, float), float(s), np.array(t, float)
_a = math.radians(50)
SPACES = {
    'body': _space(np.eye(3), S, (0, 0, 0)),
    'head': _space(np.eye(3), S * 1.08, (0, 0.845 - 0.82 * S * 1.08, 0.004)),
    'arm': _space([[math.cos(_a), -math.sin(_a), 0], [math.sin(_a), math.cos(_a), 0], [0, 0, 1]], 1, PIVOT['armL']),
    'rig': _space(np.eye(3), 1, (0, 0, 0)),
}
def to_rig(P, space): R, s, t = SPACES[space]; return (P * s) @ R.T + t

# ─── Weights: what a corner rides, by where it is ───────────────────────────

NAMES = {'torso': 'chest', 'armR': 'armL', 'armL': 'armR', 'foreR': 'foreL', 'handR': 'handL', 'handL': 'handR', 'legR': 'legL', 'legL': 'legR', 'shinR': 'shinL', 'shinL': 'shinR', 'footR': 'footL', 'footL': 'footR',
         'lids': 'head', 'browR': 'head', 'mouth': 'head', 'hairF': 'head', 'hairB': 'head', 'gripR': 'handL'}
def bone(n): return {NAMES.get(n, n): 1.0}                                                     # (the names of Battlecross's rig, mirrored to ours)
def own(n): return {n: 1.0}
def soft(x, a, b): return smooth01(ramp(x, a, b))
def w_trunk(p):
    x, y, _ = p
    w = mix(own('hips'), own('spine'), soft(y, 0.50, 0.60)); w = mix(w, own('chest'), soft(y, 0.60, 0.72))
    w = mix(w, own('neck'), 0.6 * soft(y, 0.80, 0.86) * (1 - soft(abs(x), 0.07, 0.12)))
    return mix(w, own('clavL' if x > 0 else 'clavR'), 0.65 * soft(abs(x), 0.09, 0.20) * soft(y, 0.68, 0.78))
def w_shoulders(p): return mix(w_trunk(p), own('clavL' if p[0] > 0 else 'clavR'), 0.8 * soft(abs(p[0]), 0.13, 0.22))
def w_waist(p): return {'hips': 0.55, 'spine': 0.45}
def w_head(p): return mix(mix(own('chest'), own('neck'), soft(p[1], 0.79, 0.835)), own('head'), soft(p[1], 0.840, 0.885))
def w_hair(p): return own('head')
def w_hem(p, top=0.485, deep=0.17, most=0.86):
    k = most * soft(top - p[1], 0.0, deep); s = soft(p[0], -0.085, 0.085)
    return {b: v for b, v in (('hips', 1 - k), ('legL', k * s), ('legR', k * (1 - s))) if v > 1e-3}
def w_leg(p):
    k = soft(-p[1], -0.525, -0.405); s = soft(p[0], -0.035, 0.035)
    w = {b: v for b, v in (('hips', 1 - k), ('legL', k * s), ('legR', k * (1 - s))) if v > 1e-3}
    return mix(w, own('shinL' if p[0] > 0 else 'shinR'), soft(-p[1], -0.325, -0.225))
def w_boot(p):
    s = 'L' if p[0] > 0 else 'R'
    w = mix(own('shin' + s), own('foot' + s), soft(-p[1], -0.150, -0.070))
    return mix(w, own('toe' + s), soft(p[2], 0.070, 0.112) * soft(-p[1], -0.13, -0.09))
def w_shin(p): return own('shinL' if p[0] > 0 else 'shinR')
def w_cape(p):
    w = mix(own('chest'), own('cape'), soft(-p[1], -0.84, -0.76)); w = mix(w, own('cape2'), soft(-p[1], -0.66, -0.48))
    return mix(w, own('cape3'), soft(-p[1], -0.41, -0.23))
# In the arm's own space:
E_, W_ = 0.195, 0.400                                        # the elbow, the wrist, down from the shoulder
def a_shoulder(p): return mix(own('clavL'), own('armL'), soft(-p[1] * 0.85 + p[0] * 0.55, -0.065, 0.045))
def a_arm(p): return mix(a_shoulder(p), own('foreL'), soft(-p[1], E_ - 0.040, E_ + 0.040))
def a_fore(p): return own('foreL')
def a_glove(p):
    """The hand and the wrist it grows from: four fingers of two joints, a thumb."""
    y = -p[1] - W_
    w = mix(own('foreL'), own('handL'), soft(y, -0.022, 0.014))
    if p[2] > 0.050 and y < 0.100 or thumb_at(p): return mix(w, own('thumbL'), soft(p[2] * 0.6 + y * 0.5, 0.036, 0.058))
    w = mix(w, own('fingL'), soft(y, 0.077, 0.095))
    return mix(w, own('tipL'), soft(y, 0.127, 0.145))
def thumb_at(p): return float(THUMB(np.array([p]))[0]) < 0.0035 and p[2] > 0.030
def a_pad(p): return {'clavL': 0.45, 'armL': 0.55}

def swap(w): return {(k[:-1] + ('R' if k[-1] == 'L' else 'L') if k[-1] in 'LR' and k not in ('L', 'R') else k): v for k, v in w.items()}

# ─── Figures ────────────────────────────────────────────────────────────────

class Figure:
    def __init__(self, name, palette): self.name, self.pal, self.pieces, self.space = name, palette, [], 'body'
    def add(self, name, f, tris, w, role, h=0.0045, col=None, mirror=False, smooth=22.0, tone=None, mat='toon', plane=0.0, inlay=None, low=None, far=None, sym=False, grad=1.0, space=None):
        """One closed piece. `tris`: its share of the high poly (a side); `low`, `far`: how much more (or less) of its size it is worth in
        the thinned ones (0: left out); `inlay` = (piece, g): in those it is cut into that piece's own surface."""
        self.pieces.append(dict(name=name, f=f, tris=tris, w=w, role=role, h=h, col=col, mirror=mirror, smooth=smooth, tone=tone, mat=mat, plane=plane, inlay=inlay, low=low, far=far, sym=sym or name in ('head',), grad=grad, space=space or self.space))
    def drop(self, *names): self.pieces = [q for q in self.pieces if q['name'] not in names]
    def get(self, name): return next(q for q in self.pieces if q['name'] == name)
def drop(F, *names): F.drop(*names)

# ─── Meshing (every piece kept in the scratch folder until its form changes) ─

CACHE = os.path.join(ROOT, 'vo-work', 'sculpt'); os.makedirs(CACHE, exist_ok=True)
DRAFT_ = 1.0
def _mesh(q, tris, tag):
    f = q['f']; rng = np.random.default_rng(7); X = f.lo + rng.random((9000, 3)) * (f.hi - f.lo)
    v = np.round(np.clip(f(X), -0.02, 0.02), 6)
    pl = q['plane']; pk = np.round(pl(X), 5).tobytes() if callable(pl) else repr(pl).encode()
    key = hashlib.sha1(v.tobytes() + pk + repr((f.lo.round(5).tolist(), f.hi.round(5).tolist(), q['h'] * DRAFT_, tris, q['sym'])).encode()).hexdigest()[:16]
    path = os.path.join(CACHE, '%s-%s.pickle' % (tag, key))
    if os.path.exists(path): return pickle.load(open(path, 'rb'))
    P, T = meshed(f, q['h'] * DRAFT_, tris, plane=q['plane'])
    T = np.array(T)
    if q['sym']: P, T = _whole(*_thinned(*_half(P, T), max(40, tris // 2)))
    for old in os.listdir(CACHE):
        if old.startswith(tag + '-') and len(old) == len(tag) + 24: os.remove(os.path.join(CACHE, old))
    pickle.dump((P, T), open(path, 'wb'))
    return P, T

# ─── Corners and light ──────────────────────────────────────────────────────

def corners(P, T, deg):
    """Corners split along every edge sharper than `deg`: (which point each is, triangles over them, their normals)."""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); un = fn / np.maximum(np.linalg.norm(fn, axis=1), 1e-15)[:, None]
    lim = math.cos(math.radians(deg)); edge = {}
    for i, t in enumerate(T.tolist()):
        for k in range(3): edge.setdefault((min(t[k], t[k - 1]), max(t[k], t[k - 1])), []).append(i)
    up = {}
    def root(a):
        while up.setdefault(a, a) != a: up[a] = up[up[a]]; a = up[a]
        return a
    for (a, b), fs in edge.items():
        if len(fs) == 2 and un[fs[0]] @ un[fs[1]] >= lim:
            for v in (a, b): up[root((v, fs[0]))] = root((v, fs[1]))
    ids, src, N, F = {}, [], [], []
    for i, t in enumerate(T.tolist()):
        row = []
        for v in t:
            r = root((v, i))
            if r not in ids: ids[r] = len(src); src.append(v); N.append(np.zeros(3))
            N[ids[r]] += fn[i]; row.append(ids[r])
        F.append(row)
    N = np.array(N); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-15)[:, None]
    return np.array(src), np.array(F), N

DIRS = []
for _i in range(44):
    _z = 1 - (_i + 0.5) / 44; _r = math.sqrt(1 - _z * _z); DIRS.append((_r * math.cos(_i * 2.399963), _r * math.sin(_i * 2.399963), _z))
REACH = 0.2
SOFT_ROLES = ('skin', 'blush', 'lid')

def light(q, P, T, src, F, N, tree):
    """The light painted on one piece: a gradient from above, the sky, the crease where parts meet, the edge."""
    comp = shells(T, len(P)); lo = np.full(len(P), 9.0); hi = np.full(len(P), -9.0)
    cl = np.full(comp.max() + 1, 9.0); ch = -cl
    for c, t in zip(comp, T): y = P[t][:, 1]; cl[c] = min(cl[c], y.min()); ch[c] = max(ch[c], y.max())
    for c, t in zip(comp, T): lo[t] = cl[c]; hi[t] = ch[c]
    nb = [set() for _ in P]; mean = np.zeros((len(P), 3))
    for t in T.tolist():
        for k in range(3): nb[t[k]].add(t[k - 1]); nb[t[k - 1]].add(t[k])
    np.add.at(mean, src, N); mean /= np.maximum(np.linalg.norm(mean, axis=1), 1e-9)[:, None]
    out = np.ones(len(src)); even = q['smooth'] > 60
    for i, v in enumerate(src):
        p, n = P[v], N[i]; h = hi[v] - lo[v]
        t = max(0.0, min(1.0, (p[1] - lo[v]) / h if h > 1e-6 else 0.5)) ** 0.8
        g = 1 + ((0.60 + 0.54 * t) - 1) * (0.40 + 0.60 * min(1.0, h / 0.16)) * q['grad']
        g *= 1 + 0.28 * (0.85 * n[1] + 0.25 * n[2]) * (0.55 + 0.45 * q['grad'])
        a = np.cross(n, (1, 0, 0) if abs(n[0]) < 0.8 else (0, 1, 0)); a /= np.linalg.norm(a); b = np.cross(n, a); o = Vector(p + n * 0.007); occ = 0.0
        for x, y, z in DIRS:
            hit = tree.ray_cast(o, Vector(a * x + b * y + n * z), REACH)
            if hit[0] is not None: occ += 1 - hit[3] / REACH
        g *= max(0.38, 1 - 0.84 * min(1.0, occ / len(DIRS) * 1.7))
        if not even:
            m = mean[v]; c = [((p - P[w]) / max(1e-9, np.linalg.norm(p - P[w]))) @ m for w in nb[v]]; c = sum(c) / max(1, len(c))
            if c > 0.10: g *= 1 + 0.26 * min(1.0, (c - 0.10) * 2.2) * max(0.0, 0.35 + 0.65 * n[1])
            elif c < -0.05: g *= 1 + 0.36 * max(-1.0, c * 2.0)
            k = abs(round(n[0] * 5) * 73 + round(n[1] * 5) * 179 + round(n[2] * 5) * 283) % 11
            g *= 0.92 + 0.016 * k
        out[i] = g
    return out

def _lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def rgb_of(c):
    if isinstance(c, str): return tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return tuple(float(v) for v in np.where(np.array(c) <= 0.0031308, np.array(c) * 12.92, 1.055 * np.maximum(np.array(c), 0) ** (1 / 2.4) - 0.055))
def tint(c, s, even):
    """Colour under painted light, as the hall's baker mixes it (sRGB numbers): darks more saturated, lights leaning warm."""
    h, l, sa = colorsys.rgb_to_hls(*rgb_of(c))
    if s < 1 and even and (h < 0.14 or h > 0.95): return rgb_of(c) * (1 - (1 - s) * np.array((0.42, 0.66, 0.70)))   # human skin falls off to rose, not to orange
    if s < 1: return np.array(colorsys.hls_to_rgb(h, l * (0.30 + 0.70 * s if even else 0.1 + 0.9 * s), min(1, sa * (1 + (1 - s) * (0.02 if even else 0.45)))))
    o = np.array(colorsys.hls_to_rgb(h, min(0.96, l * (1 + (s - 1) * 0.85)), sa)); w = min(0.3, (s - 1) * 0.42)
    return o * (1 - w) + np.array((1.0, 0.914, 0.741)) * w

def sculpt(F, budget):
    """The high poly: every piece meshed, sides mirrored, painted."""
    total = sum(q['tris'] * (2 if q['mirror'] else 1) for q in F.pieces); k = budget / total; H = []
    for n, q in enumerate(F.pieces):
        t0 = time.time(); P, T = _mesh(q, max(12, int(q['tris'] * k)), '%s-%d-%s' % (F.name, n, q['name'])); L = P
        if time.time() - t0 > 4: print('   %-14s %5d triangles %4.1f s' % (q['name'], len(T), time.time() - t0), flush=True)
        R = to_rig(P, q['space'])
        H.append(dict(q=q, L=L, P=R, T=T, side=1))
        if q['mirror']: H.append(dict(q=q, L=L, P=R * (-1, 1, 1), T=T[:, ::-1].copy(), side=-1))
    V_, F_ = [], []
    n = 0
    for h in H: V_ += [Vector(p) for p in h['P']]; F_ += (h['T'] + n).tolist(); n += len(h['P'])
    tree = _BVH.FromPolygons(V_, F_, all_triangles=True)
    print('   meshed', flush=True)
    for h in H:
        q = h['q']; P, T = h['P'], h['T']; src, Fa, N = corners(P, T, q['smooth']); h.update(src=src, F=Fa, N=N)
        if q['mat'] == 'glow': g = np.ones(len(src))
        else: g = light(q, P, T, src, Fa, N, tree)
        R = SPACES[q['space']][0]; Nl = (N * (h['side'], 1, 1)) @ R
        roles = [q['role'](tuple(h['L'][v]), tuple(nl)) if callable(q['role']) else q['role'] for v, nl in zip(src, Nl)]
        t = np.array([q['tone'](tuple(h['L'][v]), tuple(nl)) for v, nl in zip(src, Nl)]) if q['tone'] else 1.0
        g = np.clip(g * t, 0.16, 1.55); even = q['smooth'] > 60
        g = np.array([min(1.06, s) if r in SOFT_ROLES else max(0.55, min(1.08, s)) if r == 'hand' else s for s, r in zip(g, roles)])
        h['col'] = np.array([tint(q['col'] if r == 'fixed' else F.pal[r], s, even or r in SOFT_ROLES) for r, s in zip(roles, g)]); h['g'] = g
    # What lies hidden inside another piece is dark, and must not be mixed into what is seen.
    box = [(h['P'].min(0), h['P'].max(0)) for h in H]
    for i, h in enumerate(H):
        out = np.zeros(len(h['P']), bool)
        for j, o in enumerate(H):
            if i == j: continue
            ids = np.flatnonzero(((h['P'] > box[j][0]) & (h['P'] < box[j][1])).all(1) & ~out)
            if not len(ids): continue
            t = o.setdefault('tree', _BVH.FromPolygons([Vector(p) for p in o['P']], o['T'].tolist(), all_triangles=True))
            for v in ids:
                x = Vector(h['P'][v]); loc, nn, _, d = t.find_nearest(x)
                if loc is not None and (x - loc).dot(nn) < -0.0015: out[v] = True
        h['hid'] = out
    return H

# ─── Thinning ───────────────────────────────────────────────────────────────

AT = np.array([(0.90, 0.05, 0.05), (0.70, 0.15, 0.15), (0.50, 0.40, 0.10), (0.50, 0.10, 0.40), (0.40, 0.30, 0.30)])
def read_light(h, P, F, N):
    """The high surface's colour under each low corner, the mean of places near it on the triangles round it."""
    t = h.get('tree') or h.setdefault('tree', _BVH.FromPolygons([Vector(p) for p in h['P']], h['T'].tolist(), all_triangles=True))
    acc = np.zeros((len(N), 3)); w = np.zeros(len(N)); C = _lin(h['col'])
    for f in F:
        X = P[f]; fn = np.cross(X[1] - X[0], X[2] - X[0]); a = np.linalg.norm(fn)
        if a < 1e-12: continue
        fn /= a
        for k in range(3):
            tri = X[[k, (k + 1) % 3, (k + 2) % 3]]
            for b in AT:
                x = b @ tri; loc, n, i, d = t.find_nearest(Vector(x))
                if i is None: continue
                if np.array(n) @ fn < 0.2:                                              # a thin sheet: the other side was nearer
                    o = t.find_nearest(Vector(x + fn * 0.014))
                    if o[2] is not None and np.array(o[1]) @ fn > np.array(n) @ fn: loc, n, i, d = o
                hf = h['F'][i]; q = h['P'][h['T'][i]]; v0, v1, v2 = q[1] - q[0], q[2] - q[0], np.array(loc) - q[0]
                d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = d00 * d11 - d01 * d01
                if abs(dn) < 1e-18: u = np.ones(3) / 3
                else: v = (d11 * d20 - d01 * d21) / dn; z = (d00 * d21 - d01 * d20) / dn; u = np.clip((1 - v - z, v, z), 0, 1); u /= u.sum()
                s = 0.02 + max(0.0, float(np.array(n) @ fn)); vis = 1 - 0.97 * (u @ h['hid'][h['T'][i]])
                acc[f[k]] += (u @ C[hf]) * s * vis; w[f[k]] += s * vis
    c = acc / np.maximum(w, 1e-9)[:, None]
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)

FACE = {'head': 2.4, 'eye': 3.0, 'iris': 3.0, 'pupil': 2.2, 'glint': 2.0, 'lash': 2.2, 'brow': 2.4, 'mouth': 2.4, 'hair': 1.7, 'beard': 1.6, 'moustache': 1.6, 'hand': 1.7, 'crown': 1.5, 'tusk': 1.6, 'horn': 1.3}
def shares(F, H, budget, kind):
    """How many triangles each piece gets, a side: by the size of its surface and what it is worth."""
    want = []
    for h in H:
        q = h['q']; P, T = h['P'], h['T']
        if h['side'] < 0: want.append(0.0); continue
        a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1).sum() / 2; size = np.ptp(P, axis=0).max()
        k = q[kind] if q[kind] is not None else FACE.get(q['name'], 1.0) if kind == 'low' else min(1.6, FACE.get(q['name'], 1.0)) * (0 if size < 0.045 else 1)
        if q['inlay'] and q[kind] is None: k = 0
        want.append(k * a ** 0.62)
    sides = np.array([2 if h['q']['mirror'] else 1 for h in H]); want = np.array(want); cap = np.array([len(h['T']) for h in H]); least = 8 if kind == 'far' else 12
    lo, hi = 0.0, 1e6
    for _ in range(60):
        m = (lo + hi) / 2; n = np.where(want > 0, np.clip(want * m, least, cap), 0)
        if (n * sides).sum() > budget: hi = m
        else: lo = m
    return np.where(want > 0, np.clip(want * lo, least, cap), 0).astype(int)

def thin(F, H, budget, kind):
    """A version of at most `budget` triangles taken from the high poly."""
    out = []; n = shares(F, H, budget, kind); names = [h['q']['name'] for h in H]
    for h, tris in zip(H, n):
        q = h['q']
        if h['side'] < 0 or tris <= 0: continue
        cuts = [(o, o['q']['inlay'][1]) for o in H if o['side'] > 0 and o['q']['inlay'] and o['q']['inlay'][0] == q['name'] and not o['q'][kind] and o['q']['space'] == q['space']] if kind == 'low' else []
        if tris >= len(h['T']): P, T = h['L'], h['T']
        elif q['sym']: P, T = _whole(*_thinned(*_half(h['L'], h['T']), tris // 2))
        else: P, T = _thinned(h['L'], h['T'], int(tris * (0.72 if cuts else 1)))
        parts = [(h, P, T)]
        if cuts:
            P, T, strips, bad = _let_in(P, T, [list(g) if isinstance(g, (tuple, list)) else [g] for _, g in cuts], tris)
            parts = [(h, P, T)] + [(o, P, s) for (o, _), s in zip(cuts, strips) if len(s)]
            if bad > 1.2e-3: print('   %s: %.0f mm2 across a border' % (q['name'], bad * 1e6))
        for o, P, T in parts:
            u, t = np.unique(T, return_inverse=True); P_, T_ = P[u], t.reshape(-1, 3)
            if o is h: T_ = no_slivers(P_, T_)
            if not len(T_): continue                                                       # a speck that thinned away to nothing
            out.append(dict(q=h['q'], H=o, L=P_, P=to_rig(P_, q['space']), T=T_, side=1))
            if q['mirror']: out.append(dict(q=h['q'], H=H[H.index(o) + 1] if o['q']['mirror'] else o, L=P_, P=to_rig(P_, q['space']) * (-1, 1, 1), T=T_[:, ::-1].copy(), side=-1))
    for h in out:
        s = h['q']['smooth']; s = s if s > 60 else 42 if kind == 'far' else min(34, max(20, s * 1.25))
        h['src'], h['F'], h['N'] = corners(h['P'], h['T'], s); h['col'] = read_light(h['H'], h['P'][h['src']], h['F'], h['N'])
    return out

# ─── Out ────────────────────────────────────────────────────────────────────

def weights(h):
    if h['q']['space'] == 'weapon': return [[(0, 1.0)] + [(0, 0.0)] * 3 for _ in h['L']]      # the root carries what the right hand holds: the game can put it down
    q = h['q']; W = []; fn = q['w'] if callable(q['w']) else (lambda p, d=q['w']: d)
    for L, p in zip(h['L'], h['P']):
        if q['space'] == 'arm': w = fn(tuple(L)); w = w if h['side'] > 0 else swap(w)
        else: w = fn(tuple(p * (h['side'], 1, 1))); w = w if h['side'] > 0 else swap(w)
        w = sorted(((v, BONES.index(NAMES.get(k, k) if k not in BONES else k)) for k, v in w.items() if v > 0.012), reverse=True)[:4]; s = sum(v for v, _ in w)
        W.append([(b, v / s) for v, b in w] + [(0, 0.0)] * (4 - len(w)))
    return W

def gather(hs):
    out = dict(pos=[], nor=[], col=[], glow=[], skin=[], weight=[], idx=[]); n = 0
    for h in hs:
        W = weights(h); g = 1 if h['q']['mat'] in ('glow', 'lit') else 0
        for v, nn, c in zip(h['src'], h['N'], h['col']):
            out['pos'] += h['P'][v].round(5).tolist(); out['nor'] += nn.round(4).tolist(); out['col'] += np.clip(c, 0, 1).round(4).tolist(); out['glow'].append(g)
            out['skin'] += [b for b, _ in W[v]]; out['weight'] += [round(w, 4) for _, w in W[v]]
        out['idx'] += (h['F'] + n).ravel().tolist(); n += len(h['src'])
    return out

def count(hs): return sum(len(h['T']) for h in hs)
