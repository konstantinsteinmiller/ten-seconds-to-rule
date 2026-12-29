"""
The cast of Ten Seconds to Rule, form by form (art-style.md). Bodies are modelled in the space of Battlecross's drawn rig, heads a
little larger, arms as they hang (finish.py, SPACES).
"""
from contextlib import contextmanager
@contextmanager
def at(F, space):
    was = F.space; F.space = space
    try: yield
    finally: F.space = was
V_ = np.array

# ─── Hands and arms (space 'arm': the shoulder at the origin, the elbow at -0.195, the wrist at -0.400) ─────────

THUMB = chain([(-0.008, -0.415, 0.036, 0.0215), (-0.015, -0.446, 0.068, 0.0205), (-0.020, -0.480, 0.088, 0.0185), (-0.024, -0.513, 0.092, 0.0142)], k=0.006)
def hand(F, role='hand', tris=640, k=1.0, claws=None, low=None):
    """An open mitt: a palm hollowed for a grip, four fingers a little apart with raised knuckles, a thumb."""
    palm = block((0.002, -0.446, -0.001), (0.0225 * k, 0.047, 0.056), 0.018, taper=(1.0, 0.84))
    palm = U(palm, ball((-0.008, -0.428, 0.030), (0.022, 0.034, 0.026)), k=0.014)                              # the thumb's root
    palm = cut(palm, cone((-0.050, -0.462, -0.09), (-0.050, -0.462, 0.09), 0.034, 0.034), k=0.012)
    f = [palm]
    for z, l, r in ((0.0505, 0.93, 0.0158), (0.0170, 1.04, 0.0166), (-0.0165, 1.0, 0.0162), (-0.0495, 0.86, 0.0146)):
        r *= k
        f.append(chain([(0.006, -0.474, z * 0.96, r * 1.14), (0.007, -0.506, z, r * 1.02), (0.003, -0.538, z * 1.02, r), (-0.004, -0.538 - 0.036 * l, z * 1.02, r * 0.80)], k=0.004))
        f.append(ball((0.0145, -0.482, z * 0.96), (0.0135, 0.0175, 0.0150 * k)))
    h = U(f[0], U(*f[1:], k=0.0), k=0.006)
    h = U(h, THUMB, k=0.008)
    h = U(h, cone((0.0, -0.360, 0.0), (0.002, -0.425, 0.0), 0.040 * k, 0.037 * k), k=0.014)
    with at(F, 'arm'):
        F.add('hand', h, tris, a_glove, role, h=0.0029, mirror=True, smooth=34, low=low, grad=0.35)
        if claws:
            for z, l in ((0.0505, 0.93), (0.0170, 1.04), (-0.0165, 1.0), (-0.0495, 0.86)):
                y = -0.538 - 0.036 * l; F.add('claw', cone((0.000, y + 0.004, z * 1.02), (-0.014, y - 0.034, z * 1.02), 0.0095, 0.0016), 16, own('tipL'), claws, h=0.0026, mirror=True, smooth=30, low=0.8, far=0, grad=0.35)

def upper_arm(F, role='skin', k=1.0, tris=300, under=None):
    """`under`: how far down a sleeve covers it (nothing is left to come through the cloth)."""
    a = U(ball((0, -0.004, 0), (0.060 * k, 0.062 * k, 0.062 * k)), cone((0, 0, 0), (0.002, -E_ + 0.02, 0.002), 0.050 * k, 0.045 * k), ball((0.004, -0.090, 0.014), (0.048 * k, 0.060, 0.050 * k)),
          ball((0.002, -0.092, -0.016), (0.044 * k, 0.060, 0.044 * k)), ball((0, -E_, 0), (0.047 * k, 0.047 * k, 0.047 * k)), cone((0, -E_, 0), (0, -0.290, 0), 0.045 * k, 0.040 * k), k=0.016)
    a = crease(a, [(0.3, -0.045, 0.03), (0.3, -0.060, 0.0), (0.3, -0.045, -0.03)], 0.024, 0.0045, d=(-1, 0, 0))
    if under: a = where(a, lambda P: P[:, 1] + under, k=0.01)
    with at(F, 'arm'): F.add('arm', a, tris, a_arm, role, h=0.0044, mirror=True, smooth=16, plane=0.036, grad=0.5)

def sleeve(F, role='top', trim='trim', k=1.0, long=0.0, tris=420, y=0.140):
    """A short sleeve flaring to its hem, the hem bordered; `long`: down to that height instead, to the wrist."""
    N = V_([-0.064, 0.077, 0]) * 1.10; r0 = 0.074 * k
    end = -(long or y)
    f = U(cone(tuple(N), (0, 0, 0), 0.066 * k, r0), ball((0, 0, 0), (r0 * 1.02, r0 * 1.04, r0 * 1.04)), k=0.02)
    if long: f = U(f, chain([(0, 0, 0, r0), (0.002, -0.10, 0, 0.066 * k), (0.002, -E_, 0, 0.064 * k), (0.004, -0.29, 0, 0.070 * k), (0.006, end - 0.02, 0, 0.088 * k)], k=0.02), k=0.02)
    else: f = U(f, cone((0, -0.01, 0), (0.006, end - 0.02, 0), r0, 0.088 * k), k=0.02)
    f = crease(f, [(0.06, -0.045, 0.3), (0.0, -0.060, 0.3), (-0.05, -0.040, 0.3)], 0.030, 0.0065); f = crease(f, [(0.06, -0.085, 0.3), (0.0, -0.095, 0.3)], 0.026, 0.0055)
    f = crease(f, [(0.06, -0.050, -0.3), (-0.04, -0.070, -0.3)], 0.030, 0.0045, d=(0, 0, 1)); f = crease(f, [(0.3, -0.080, 0.05), (0.3, -0.092, -0.04)], 0.028, 0.005, d=(-1, 0, 0))
    if long:
        for yy, s in ((E_ - 0.018, 1), (E_ + 0.012, -1), (0.262, 1)): f = crease(f, [(0.07, -yy, 0.3), (0.0, -yy - 0.010 * s, 0.3), (-0.07, -yy + 0.006, 0.3)], 0.030, 0.0065); f = crease(f, [(0.07, -yy - 0.01, -0.3), (-0.07, -yy, -0.3)], 0.030, 0.006, d=(0, 0, 1))
    hollow = cone((0.004, end + (0.075 if long else 0.030), 0), (0.006, end - 0.035, 0), (0.046 if long else 0.054) * k, (0.080 if long else 0.080) * k)
    w = a_arm if long else a_shoulder
    with at(F, 'arm'):
        F.add('sleeve', cut(where(f, lambda P: end - P[:, 1], k=0.003), hollow, k=0.003), tris, w, role, h=0.0044, mirror=True, smooth=18, plane=0.046, grad=0.55)
        if trim: F.add('sleeveTrim', cut(where(grown(f, 0.008), lambda P: np.maximum(end - 0.005 - P[:, 1], P[:, 1] - end - 0.022), k=0.003), grown(hollow, 0.0), k=0.002), 130, w, trim, h=0.0040, mirror=True, smooth=24, grad=0.4, tone=lambda p, n: 1.08)

def gauntlet(F, role='leather', rim=None, k=1.0, tris=360, lip=True, folds=True):
    """A forearm's bracer, wide where it takes in the elbow, a raised lip and two seams round it."""
    g = turned([(-0.408, 0.046 * k, 0.053 * k, 0.053 * k), (-0.370, 0.049 * k, 0.054 * k, 0.054 * k), (-0.310, 0.057 * k, 0.060 * k, 0.060 * k), (-0.250, 0.066 * k, 0.068 * k, 0.068 * k), (-0.206, 0.071 * k, 0.073 * k, 0.073 * k)], 2.7, r=0.005)
    tilt = lambda P: P[:, 1] + P[:, 0] * -0.12
    g = bent(g, lambda P: np.where(tilt(P) > -0.243, 0.0065 if lip else 0.0, np.where(np.abs(tilt(P) + 0.247) < 0.0036, -0.0045, np.where((tilt(P) < -0.372), 0.0060, np.where(np.abs(tilt(P) + 0.368) < 0.0036, -0.004, 0.0)))), 0.01)
    if folds: g = crease(g, [(0.07, -0.292, 0.3), (0.0, -0.306, 0.3), (-0.06, -0.296, 0.3)], 0.026, 0.0045); g = crease(g, [(0.3, -0.330, 0.05), (0.3, -0.342, -0.05)], 0.026, 0.004, d=(-1, 0, 0))
    hollow = cone((0, -0.232, 0), (0, -0.15, 0), 0.050 * k, 0.074 * k)
    with at(F, 'arm'):
        F.add('gauntlet', cut(g, hollow, k=0.004), tris, a_fore, role, h=0.0042, mirror=True, smooth=20, plane=0.0 if folds else 0.04, grad=0.5)
        if rim:
            for a, b in ((-0.232, -0.203), (-0.409, -0.384)): F.add('gauntletRim', cut(where(grown(g, 0.0065), lambda P, a=a, b=b: np.maximum(a - P[:, 1], P[:, 1] - b), k=0.003), hollow, k=0.002), 90, a_fore, rim, h=0.0040, mirror=True, smooth=26, grad=0.4)

def pads(F, k=1.0, role='metal', rim='trim', both=True, lames=1, tris=520, shift=(0.038, -0.004)):
    n = len(F.pieces); pauldron(F, k, role, rim, mirror=both, tris=tris, lames=lames, at=shift)
    for q in F.pieces[n:]:
        q['w'] = lambda p: {'clavL': 0.5, 'armL': 0.5}
        if q['role'] == role: q['plane'] = 0.070; q['smooth'] = max(q['smooth'], 17)                  # broad planes, not a golf ball

# ─── Weapons (space 'weapon': z along the grip out of the thumb's side, y from the fingertips back to the wrist, x the palm's way) ───────

_d = V_([-RIG['armDir'][0], RIG['armDir'][1], 0.0]); _pal = V_([-RIG['palm'][0], RIG['palm'][1], 0.0])
GRIP = PIVOT['handR'] + _d * 0.060 + _pal * 0.036
SPACES['weapon'] = (np.stack([_pal, -_d, V_([0, 0, 1.0])], axis=1), 1.0, GRIP)
def blade_of(poly, z0=0.0, edge=0.42, thick=0.0135, dent=None):
    """A blade in the plane (y, z), a ridge from edge to edge; `dent`: how deep its fuller is at (y, z)."""
    g = poly2(poly)
    return plate(poly, (0, 0, z0), (0, 1, 0), (0, 0, 1), lambda uv: np.clip(-g(uv) * edge, 0.0022, thick) - (dent(uv) if dent else 0), 0.0016)
def greatsword(F, long=0.86, wide=0.060, blade='blade', guard='gold', grip='belt', notch=False, horned=0.0):
    w = own('handR')
    P = [(-wide * 0.86, 0.150), (wide * 0.86, 0.150), (wide * 0.90, 0.24), (wide * 1.06, 0.150 + long * 0.50), (wide * 0.98, 0.150 + long * 0.80), (0, 0.150 + long), (-wide * 0.98, 0.150 + long * 0.80), (-wide * 1.06, 0.150 + long * 0.50), (-wide * 0.90, 0.24)]
    if notch: P[3:4] = [(wide * 1.05, 0.150 + long * 0.44), (wide * 0.72, 0.150 + long * 0.475), (wide * 1.06, 0.150 + long * 0.52)]
    full = lambda uv: 0.0050 * np.clip((0.017 - np.abs(uv[:, 0])) / 0.004, 0, 1) * np.clip((0.150 + long * 0.62 - uv[:, 1]) / 0.02, 0, 1)
    with at(F, 'weapon'):
        F.add('blade', blade_of(P, dent=full), 520, w, blade, h=0.0042, smooth=20, grad=0.0, low=0.8, tone=lambda p, n: (0.72 if abs(p[1]) < 0.0165 and p[2] < 0.150 + long * 0.62 else 1.26 if abs(p[1]) > wide * 0.70 else 1.0) * (1.0 + 0.10 * n[1]))
        F.add('grip', bent(cone((0, 0, -0.155), (0, 0, 0.125), 0.0185, 0.0200), lambda P: 0.0030 * tri(P[:, 2] * 32 + P[:, 1] * 6), 0.006), 150, w, grip, h=0.0036, smooth=24, grad=0.3)
        F.add('pommel', U(block((0, 0, -0.178), (0.026, 0.026, 0.022), 0.008, rot=(0, 0, 45)), cone((0, 0, -0.205), (0, 0, -0.15), 0.013, 0.024), k=0.008), 90, w, guard, h=0.0036, smooth=22, plane=0.02, grad=0.4)
        x = 0.150 if not horned else 0.165
        gd = chain([(0, -x, 0.140 + horned, 0.0165), (0, -0.075, 0.136 + horned * 0.25, 0.0200), (0, 0, 0.138, 0.0260), (0, 0.075, 0.136 + horned * 0.25, 0.0200), (0, x, 0.140 + horned, 0.0165)], k=0.012)
        gd = both_of(gd, block((0, 0, 0.15), (0.0225, 0.30, 0.080), 0.006), k=0.006)
        F.add('guard', U(gd, *[ball((0, s * x, 0.140 + horned), (0.022, 0.024, 0.026)) for s in (1, -1)], k=0.006), 240, w, guard, h=0.0038, smooth=22, plane=0.028, grad=0.5)
        for s in (1, -1): F.add('guardGem', plate([(0, 0.020), (0.018, 0), (0, -0.020), (-0.018, 0)], (s * 0.0245, 0, 0.140), (0, 1, 0), (0, 0, 1), 0.0075, 0.003), 30, w, 'gem', h=0.0028, grad=0, far=0)

# ─── Cloth ──────────────────────────────────────────────────────────────────

def drape(F, role='cape', trim=None, hem=0.050, wide=1.0, tris=900, thick=0.0100, ragged=0.0, top=0.800, border=0.030):
    """A cape to the heels, a sheet 2 cm thick in five folds, its hem jagged."""
    def zs(x, y):
        t = np.clip((0.79 - y) / 0.72, 0, 1); f = 0.040 * t ** 0.8 * (tri(x * 8.6 / wide + 0.18) - 0.5) + 0.010 * t * np.sin(x * 41)
        return -0.142 - 0.105 * t ** 0.7 + 1.5 * np.abs(x) ** 2.1 * (1 - 0.35 * t) - f
    hemc = lambda x: hem + (0.020 + ragged) * (tri(x * 8.6 / wide + 0.18) - 0.5) + ragged * 1.2 * (tri(x * 23 + 0.4) - 0.5) + 0.05 * np.abs(x)
    half = lambda y: (0.170 + 0.085 * np.clip((0.79 - y) / 0.72, 0, 1) ** 0.8) * wide
    def f(P, g=0.0):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        return np.maximum(np.maximum(np.abs(z - zs(x, y)) * 0.76 - thick - g, hemc(x) - y - g), np.maximum(y - top, np.abs(x) - half(y) - g))
    lo, hi = (-0.29 * wide, hem - 0.06, -0.34), (0.29 * wide, top, -0.02)
    F.add('cape', Field(f, lo, hi), tris, w_cape, role, h=0.0046, smooth=20, plane=0.042, tone=lambda p, n: 0.72 if n[2] > 0.3 else 1.0)
    if trim:
        e = lambda P: np.maximum(hemc(P[:, 0]) + border - P[:, 1], np.abs(P[:, 0]) - half(P[:, 1]) + border * 0.8)
        F.add('capeTrim', where(Field(lambda P: f(P, 0.0065), V_(lo) - 0.01, V_(hi) + 0.01), lambda P: -e(P), k=0.002), 460, w_cape, trim, h=0.0044, smooth=26, low=0.55, far=0)

def cowl(F, role='cape', tris=520):
    """The cape's rolled collar round the neck."""
    n = len(F.pieces); cape(F, role, 10, tris, 'cowl'); F.drop('drape')
    for q in F.pieces[n:]: q['w'] = lambda p: mix(own('chest'), own('neck'), 0.35 * soft(p[1], 0.83, 0.91))

def robe_weight(p): return w_hem(p, 0.46, 0.30, 0.80)

# ─── Crowns, horns ──────────────────────────────────────────────────────────

def crown(F, n=8, high=0.075, r=0.0, y=1.062, band=0.046, gems=True, flare=1.0):
    """A heavy gold ring, `n` broad points, a raised border above and below, stones."""
    ro = turned([(y - 0.02, 0.124 + r, 0.130 + r, 0.148 + r), (y + 0.05, 0.131 + r, 0.137 + r, 0.155 + r), (y + 0.05 + high * 1.3, 0.131 + r + 0.022 * flare, 0.137 + r + 0.022 * flare, 0.155 + r + 0.022 * flare)], 2.0)
    a_ = lambda P: np.arctan2(P[:, 0], P[:, 2] + 0.006)
    top = lambda P: P[:, 1] - y - band + 0.004 - high * np.clip(1 - 2.25 * np.abs(np.mod(a_(P) * n / (2 * math.pi) + 0.5, 1) - 0.5), 0, 1) ** 1.15
    F.add('crown', where(shell(ro, -0.0125, 0.0), lambda P: np.maximum(y - P[:, 1], top(P) * 0.72), k=0.003), 620, own('head'), 'gold', h=0.0036, smooth=24, low=1.6, tone=lambda p, n_: 0.80 if n_[0] * p[0] + n_[2] * (p[2] + 0.006) < -0.02 else 1.05)
    F.add('crownRim', where(shell(ro, -0.006, 0.0085), lambda P: np.minimum(np.abs(P[:, 1] - y - 0.006) - 0.0085, np.abs(P[:, 1] - y - band + 0.010) - 0.0060), k=0.003), 320, own('head'), 'gold', h=0.0036, smooth=26, low=1.7, far=0, tone=lambda p, n_: 1.16)
    for i in range(n):
        a = i / n * 2 * math.pi; d = V_([math.sin(a), 0, math.cos(a)])
        if gems and i % 2 == 0:
            q = V_(touch(ro, tuple(V_([0, y + band * 0.42, -0.006]) + d * 0.4), tuple(-d)))
            F.add('gem', plate([(0, 0.0185), (0.0165, 0), (0, -0.0185), (-0.0165, 0)], tuple(q + d * 0.004), (math.cos(a), 0, -math.sin(a)), (0, 1, 0), 0.0090, 0.004), 30, own('head'), 'gem', h=0.0028, smooth=20, grad=0, far=0)
        t = V_(touch(ro, tuple(V_([0, y + band + high * 0.72, -0.006]) + d * 0.4), tuple(-d)))
        F.add('crownTip', ball(tuple(t - d * 0.006 + V_([0, high * 0.24, 0])), (0.0100, 0.0105, 0.0100)), 24, own('head'), 'gold', h=0.0030, smooth=30, grad=0, low=0.8, far=0, tone=lambda p, n_: 1.2)

def horns(F, pts, role='horn', tris=460, rings=0.0035, band=None):
    c = chain(pts, k=0.012); o = V_(pts[0][:3])
    f = bent(c, lambda P: -rings * (np.mod(np.linalg.norm(P - o, axis=1) / 0.034, 1.0)) * np.clip(1.4 - np.linalg.norm(P - o, axis=1) / 0.30, 0, 1), 0.004)
    F.add('horn', f, tris, own('head'), role, h=0.0036, mirror=True, smooth=22, plane=0.026, tone=lambda p, n: 0.74 + 0.36 * ramp(float(np.linalg.norm(V_(p) - o)), 0.02, 0.24))
    if band: F.add('hornBand', cone(tuple(V_(pts[0][:3]) * 0.55 + V_(pts[1][:3]) * 0.45), tuple(V_(pts[0][:3]) * 0.15 + V_(pts[1][:3]) * 0.85), pts[0][3] + 0.010, pts[1][3] + 0.009), 70, own('head'), band, h=0.0036, mirror=True, smooth=24, plane=0.03, far=0)

def lids(F, tone=0.72, k=1.0):
    """The donor's lids are drawn shut by a bone; ours have none: a heavy upper lid instead, over the ball of the eye."""
    q = F.get('eye'); F.drop('lid')

# ─── The ruler ──────────────────────────────────────────────────────────────

def ruler():
    F = Figure('ruler', dict(skin='#f0c6a6', blush='#dd9880', hair='#7c4522', brow='#4f2a16', mouth='#74342a', top='#2f79bd', trim='#e9a92f', bottom='#2c4469', legs='#33507a', shin='#93602f', boot='#7d4a28', leather='#8d5a33', belt='#6d3f24', gold='#eda92c', hand='#8a5430', cape='#b92c2b', blade='#b9c6da', gem='#d42c3a', pad='#8d5a33', dark='#3a2118'))
    with at(F, 'head'):
        human_head(F, jaw=1.06, nose=1.06, brow=BROW_BUSHY, brow_out=0.0085, lip=[(x * 0.95, y * 0.62) for x, y in LIP]); lids(F)
        H = Hair(); fall, sweep, front, L = H.fall, H.sweep, H.front, H.L
        # The mane: three rows of locks down to the nape, a fringe under the crown.
        for az, y1 in ((203, 0.868), (227, 0.838), (250, 0.850), (272, 0.828), (294, 0.846), (316, 0.836), (337, 0.868)): fall(az, 0.990, az + 3, y1, -0.012, 0.016, 0.018, 0.038)
        for az, y1 in ((194, 0.930), (220, 0.902), (250, 0.916), (277, 0.894), (303, 0.910), (328, 0.904), (348, 0.934)): fall(az, 1.050, az - 4, y1, -0.010, 0.022, 0.034, 0.045)
        for az, y1 in ((8, 0.925), (172, 0.925)): fall(az, 1.050, az + (5 if az < 90 else -5), y1, -0.010, 0.008, 0.004, 0.026, 0.014)
        for a, b, c, zc, w, t in (((0.070, 1.090), (0.098, 1.056), (0.100, 0.992), 0.066, 0.028, 0.018), ((0.052, 1.096), (0.040, 1.066), (0.012, 1.012), 0.122, 0.030, 0.019), ((0.026, 1.100), (-0.008, 1.074), (-0.046, 1.008), 0.120, 0.034, 0.019),
                                  ((0.000, 1.100), (-0.058, 1.074), (-0.096, 0.998), 0.086, 0.036, 0.020), ((-0.050, 1.098), (-0.110, 1.052), (-0.150, 0.996), 0.040, 0.036, 0.022), ((0.076, 1.092), (0.122, 1.050), (0.152, 0.994), 0.030, 0.033, 0.021)):
            A = front(*a, -0.004); B = front(*b, 0.016) if abs(b[0]) < 0.088 else (b[0], b[1], (A[2] + zc) / 2 + 0.008); L.append(lock(A, B, (*c, zc), w, t, (b[0] * 3.0, (b[1] - 1.05) * 2.0, 0.55), end=0.03))
        # Over the crown of the head, inside the ring of gold.
        for az0, az1, el1 in ((160, 178, 50), (205, 212, 46), (250, 248, 44), (295, 290, 46), (335, 324, 50), (20, 8, 52), (90, 82, 56)): sweep(az0, 80, az1, el1, 0.016, 0.014, 0.046, 0.020)
        for a, c, w in (((0.02, 1.140, -0.02), (-0.045, 1.205, 0.015), 0.036), ((-0.03, 1.138, -0.05), (-0.082, 1.180, -0.075), 0.034), ((0.05, 1.136, -0.05), (0.052, 1.194, -0.095), 0.034)): L.append(lock(a, (a[0] * 0.8 + c[0] * 0.2, 1.182, a[2]), c, w, 0.022, (0.1, 0.5, 1), end=0.03))
        F.add('hair', cut(H.form(), *[ball((q * 0.128, 0.950, -0.024), (0.034, 0.038, 0.028)) for q in (1, -1)], k=0.004), 2300, w_hair, 'hair', h=0.0038, smooth=20)
        crown(F, 8, 0.072, 0.006)
    body = turned([(y, x, a, b) for y, x, a, b in body_rows(1.04, 1.03, 1.02)], 2.5)
    body = U(body, ball((0.075, 0.690, 0.095), (0.074, 0.052, 0.050)), ball((-0.075, 0.690, 0.095), (0.074, 0.052, 0.050)), k=0.03); solid0 = body
    for q in (1, -1):
        for pts in ([(q * 0.150, 0.50, 0.3), (q * 0.105, 0.565, 0.3), (q * 0.070, 0.600, 0.3)], [(q * 0.165, 0.630, 0.3), (q * 0.115, 0.652, 0.3), (q * 0.065, 0.648, 0.3)], [(q * 0.020, 0.495, 0.3), (q * 0.044, 0.548, 0.3)]): body = crease(body, pts, 0.034, 0.0065)
        for pts in ([(q * 0.13, 0.52, -0.3), (q * 0.07, 0.60, -0.3)], [(q * 0.15, 0.66, -0.3), (q * 0.07, 0.69, -0.3)]): body = crease(body, pts, 0.036, 0.006, d=(0, 0, 1))
    vopen = poly2([(-0.032, 0.86), (0.032, 0.86), (0.019, 0.775), (0, 0.742), (-0.019, 0.775)])
    F.add('tunic', cut(body, Field(lambda P: np.maximum(vopen(P[:, :2]), 0.03 - P[:, 2]), (-0.04, 0.73, 0.03), (0.04, 0.86, 0.2))), 900, w_trunk, 'top', h=0.0045, smooth=20, plane=0.052)
    F.add('shirt', where(grown(solid0, -0.015), lambda P: np.maximum(np.maximum(0.71 - P[:, 1], np.abs(P[:, 0]) - 0.048), -P[:, 2])), 60, w_trunk, 'skin', h=0.005, tone=lambda p, n: 0.62, far=0)
    band = poly2([(-0.080, 0.845), (-0.068, 0.788), (-0.038, 0.780), (-0.021, 0.728), (0, 0.706), (0.021, 0.728), (0.038, 0.780), (0.068, 0.788), (0.080, 0.845)])
    F.add('collar', where(shell(solid0, -0.006, 0.0095), lambda P: np.maximum(np.maximum(band(P[:, :2]), -vopen(P[:, :2])), -P[:, 2])), 150, w_trunk, 'trim', h=0.0032, smooth=24, far=0)
    sleeve(F); upper_arm(F, under=0.085, tris=200); gauntlet(F); hand(F)
    belt(F, BELT, frame_buckle(F, 0.064, 0.056, 'gold'), 340)
    split_skirt(F, 1.04, 0.262, tris=900, trim_tris=520, gap=0.034)
    trousers(F, tris=340); boots(F, tris=560); boot_cuffs(F, tris=320)
    F.get('skirt')['w'] = F.get('skirtTrim')['w'] = w_hem
    # One shoulder guard of leather, its strap across the chest.
    pads(F, 1.02, 'pad', 'gold', both=False, tris=640)
    diag = baldric(F, solid0, 0.60, 0.80, 0.612, 0.023, 'leather', 340)
    q = touch(solid0, (0.105, 0.612 - 0.105 * -0.75 * -1 if False else 0.690, 0.4), (0, 0, -1))
    cowl(F); drape(F, 'cape', 'gold')
    greatsword(F)
    return F

# ─── What several of them wear ──────────────────────────────────────────────

def emblem(F, form, poly, y, role='gold', out=0.004, thick=0.0110, tris=90, w=None, k=1.0):
    z = touch(form, (0, y, 0.4), (0, 0, -1))[2]
    F.add('emblem', plate(scaled(poly, k), (0, y, z + out), (1, 0, 0), (0, 1, 0.10), thick, 0.004, dish=lambda uv: -1.4 * uv[:, 0] ** 2), tris, w or w_trunk, role, h=0.0034, smooth=24, plane=0.02, far=0, grad=0.6)
CREST = [(0, -0.085), (0.050, -0.030), (0.062, 0.050), (0.030, 0.036), (0, 0.060), (-0.030, 0.036), (-0.062, 0.050), (-0.050, -0.030)]
def plume(F, role='plume', tall=1.0, tris=620):
    """Five thick feathers over the helmet, all blown back."""
    L = []
    for i, (z0, y1, z1, y2, z2, w) in enumerate(((0.055, 1.235, 0.030, 1.255, -0.085, 0.030), (0.020, 1.270, -0.040, 1.250, -0.170, 0.036), (-0.030, 1.265, -0.120, 1.180, -0.235, 0.040), (-0.075, 1.205, -0.185, 1.080, -0.250, 0.038), (-0.110, 1.120, -0.205, 0.985, -0.225, 0.034))):
        y0 = 1.150 - 0.5 * max(0, -z0 - 0.03); L.append(lock((0, y0, z0), (0, y0 + (y1 - y0) * tall, z1), (0, y0 + (y2 - y0) * tall, z2), w, 0.030, (0, 0, 1) if False else (0, 0.9, 0.5), end=0.05))
    F.add('plume', bent(U(*L, k=0.006), lambda P: 0.004 * tri(P[:, 1] * 24 + P[:, 2] * 18), 0.006), tris, own('head'), role, h=0.0040, smooth=20, plane=0.034, low=1.3, tone=lambda p, n: 0.72 + 0.26 * ramp(p[1], 1.10, 1.26))
def muscled(F, k=1.12, d=1.06, waist=0.94, role='skin', tris=1500, belly=0.0, pec=0.0):
    """A bare trunk of slabs: chest, belly, the back's two wings, the root of a thick neck."""
    form = turned(body_rows(k, d, waist, belly), 2.4)
    for q in (1, -1):
        form = U(form, ball((q * 0.084 * k, 0.690, 0.104 * d - pec), (0.088, 0.062, 0.062)), k=0.010 + pec); form = U(form, ball((q * 0.090 * k, 0.780, -0.026), (0.096, 0.050, 0.076)), k=0.040)
        if not belly:
            for y in (0.598, 0.553, 0.510): form = U(form, ball((q * 0.037, y, 0.118 * d), (0.037, 0.0235, 0.034)), k=0.007)
        form = U(form, ball((q * 0.090, 0.640, -0.100 * d), (0.084, 0.110, 0.044)), k=0.030)
    form = groove(form, [(0, 0.500, 0.4), (0, 0.76, 0.4)], 0.0085, (0, 0, -1), 0.008); form = groove(form, [(0, 0.480, -0.4), (0, 0.78, -0.4)], 0.0080, (0, 0, 1), 0.010)
    form = U(form, cone((0, 0.77, 0.004), (0, 0.86, 0.012), 0.094, 0.078), k=0.030)
    F.add('tunic', form, tris, w_trunk, role, h=0.0046, smooth=14, plane=0.040)
    return form
def boot_set(F, boot='boot', cuff='shin', legs_='legs', k=(340, 560, 320)):
    trousers(F, legs_, k[0]); boots(F, boot, k[1]); boot_cuffs(F, cuff, k[2])
def beast_head(F, horn_pts, ear=0.62, mane=None, tusk=1.0):
    """A goblin's skull (Battlecross's own), its ears cut short, horns, longer tusks, a strip of mane."""
    with at(F, 'head'):
        hd = goblin_head(F); lids(F); F.drop('tusk', 'ear')
        g0 = F.get('head')['f']                                                                             # the goblin's long nose pushed in to a snout
        def snub(P):
            Q = P.copy(); o = np.maximum(P[:, 2] - 0.158, 0); Q[:, 2] += o * 1.3; return g0(Q) / np.where(o > 0, 1.9, 1.0)
        F.get('head')['f'] = Field(snub, g0.lo, g0.hi)
        rim = [(-0.01, 0.040), (-0.01, -0.036), (0.040, -0.050), (0.090, -0.030), (0.100, -0.012), (0.160, 0.030), (0.090, 0.046), (0.040, 0.050)]
        rim = [(x * (ear / 0.62), y) for x, y in rim]; o, u = V_([0.110, 1.010, -0.010]), V_([0.90, 0.16, -0.40]); u = u / np.linalg.norm(u)
        e = plate(rim, tuple(o), tuple(u), (0, 1, 0), lambda uv: np.clip(0.020 - 0.085 * uv[:, 0], 0.004, 0.02), 0.004, dish=lambda uv: 0.4 * uv[:, 0] ** 2)
        F.add('ear', e, 150, own('head'), 'skin', h=0.0034, mirror=True, smooth=20, tone=lambda p, n: 0.66 if n[2] > 0.4 and p[0] < 0.20 else 1.0)
        for x, y0, y1, r in ((0.064, 0.895, 0.965, 0.0155), (0.034, 0.897, 0.925, 0.0095)):
            z = touch(hd, (x, 0.891, 0.4), (0, 0, -1))[2]
            F.add('tusk', chain([(x, y0, z - 0.012, r), (x * 1.10, y0 + (y1 - y0) * 0.55 * tusk, z + 0.007, r * 0.86), (x * 1.06, y0 + (y1 - y0) * tusk, z + 0.002, r * 0.16)], k=0.004), 44, own('head'), 'tusk', h=0.0024, mirror=True, smooth=26, tone=lambda p, n: 0.86 + 0.3 * ramp(p[1], 0.90, 0.95))
        horns(F, horn_pts)
        if mane:
            L = [lock((0, 1.125 - 0.4 * max(0, -z) ** 1.2, z), (0, 1.125 + h - 0.5 * max(0, -z), z - 0.035), (0, 1.120 + h * 0.75 - 0.9 * max(0, -z), z - 0.115), 0.036, 0.022, (0, 0.8, 0.6), end=0.04) for z, h in ((0.085, 0.070), (0.045, 0.090), (0.000, 0.095), (-0.050, 0.085), (-0.095, 0.065), (-0.130, 0.040))]
            F.add('hair', U(*L, k=0.005), 520, own('head'), mane, h=0.0040, smooth=20, plane=0.032)
    return hd
def ring_links(F, space, pts, r, thick, w, role='metal', tris=70, mirror=False, h=0.0032):
    """Links of a chain, each a ring turned a quarter from the last: (x, y, z) their middles, hanging along y."""
    for i, c in enumerate(pts):
        a = i % 2
        def f(P, c=V_(c), a=a):
            q = P - c; flat, out_ = (q[:, 0], q[:, 2]) if a else (q[:, 2], q[:, 0])
            return np.hypot(np.hypot(flat, np.maximum(np.abs(q[:, 1]) - r * 0.45, 0)) - r, out_) - thick
        with at(F, space): F.add('link', Field(f, V_(c) - r * 1.5 - thick * 2, V_(c) + r * 1.5 + thick * 2), tris, w, role, h=h, mirror=mirror, smooth=30, low=0.75, far=0, grad=0.4)

# ─── Captain Vance ──────────────────────────────────────────────────────────

def vance():
    F = Figure('vance', dict(skin='#ecbf9e', blush='#d58c74', hair='#b8602a', brow='#8a4218', mouth='#6b2f28', top='#b02c2a', trim='#e6a732', bottom='#4b5162', mail='#5d6474', legs='#454c60', shin='#98a4b8', boot='#6a7384', leather='#6b4128', belt='#5a3522', gold='#eaa830', hand='#59606f', metal='#98a5ba', blade='#aebace', gem='#c8322f', plume='#d13430', dark='#241a1a'))
    with at(F, 'head'):
        base, skull, on = human_head(F, jaw=1.16, nose=1.22, brow=BROW_BUSHY, brow_out=0.0100, ears=False, lip=None, tris=1500, iris=(0.05, 0.10, 0.16)); lids(F)
        beard(F, skull, 0.745, 0.084, 760); guard_helm(F); F.get('helm').update(plane=0.074, smooth=17); F.drop('crest'); plume(F)
        F.add('mouth', ball((0, 0.8900, 0.1270), (0.0260, 0.0085, 0.0080)), 50, own('head'), 'mouth', h=0.0022, smooth=40, far=0)
    form = cuirass(F, 1.12, 1.10); F.get('shirt')['role'] = 'top'; emblem(F, grown(form, 0.030), CREST, 0.672, k=0.92)
    upper_arm(F, 'mail', 1.16, 300, under=0.030); pads(F, 1.20, 'metal', 'trim', tris=860, lames=2); gauntlet(F, 'metal', 'trim', 1.05, folds=False); hand(F, k=1.02)
    belt(F, [(y, x * 1.04, a * 1.05, b * 1.03) for y, x, a, b in BELT], frame_buckle(F, 0.058, 0.052, 'gold'), 320)
    split_skirt(F, 1.05, 0.268, tris=700, trim_tris=360, gap=0.052); tassets(F, k=1.115, y=0.318); F.get('tabard')['role'] = 'top'
    boot_set(F, 'metal', 'metal'); 
    with at(F, 'rig'): greatsword(F, 0.95, 0.070, 'blade', 'trim', 'leather', notch=True)
    return F

# ─── Gorgoroth ──────────────────────────────────────────────────────────────

def gorgoroth():
    F = Figure('gorgoroth', dict(skin='#8e66b0', blush='#a05a9a', lid='#6d4a8c', hair='#2f1c40', brow='#6d4a8c', mouth='#2b1020', top='#5a3a28', trim='#a77b3c', bottom='#6b432c', legs='#4a3326', shin='#7a5236', boot='#5c3b28', leather='#6e4529', belt='#4c2f20', gold='#c08a3a', hand='#8e66b0', metal='#79839a', iron='#6d768a', horn='#d8c6a2', tusk='#efe0bb', gem='#e05a24', dark='#1c1220', claw='#e6d3a6'))
    F.eye = '#ffc733'
    beast_head(F, [(0.070, 1.055, 0.020, 0.058), (0.150, 1.098, 0.022, 0.053), (0.226, 1.165, 0.045, 0.044), (0.256, 1.262, 0.090, 0.033), (0.226, 1.352, 0.142, 0.020), (0.186, 1.400, 0.168, 0.003)], mane='hair', tusk=1.15)
    form = muscled(F, 1.20, 1.14, 0.96)
    upper_arm(F, 'skin', 1.42, 460); gauntlet(F, 'metal', 'trim', 1.18, folds=False, tris=420); hand(F, 'skin', 760, 1.20, 'claw')
    with at(F, 'arm'):
        for z in (0.045, 0.0, -0.045): F.add('cuffSpike', cone((0.060, -0.300, z), (0.104, -0.302, z * 1.12), 0.0180, 0.0020), 36, a_fore, 'metal', h=0.0032, mirror=True, smooth=26, far=0, tone=lambda p, n: 1.2)
    ring_links(F, 'arm', [(0.020, -0.418, -0.066), (0.020, -0.452, -0.070), (0.020, -0.486, -0.073)], 0.0165, 0.0062, a_fore, 'iron', mirror=True)
    # An iron collar with spikes, a broken length of chain from it.
    col = turned([(0.768, 0.150, 0.132, 0.138), (0.800, 0.142, 0.130, 0.134), (0.836, 0.136, 0.130, 0.130)], 2.2, r=0.004)
    F.add('ironCollar', cut(bent(col, lambda P: np.where(np.abs(P[:, 1] - 0.802) > 0.020, 0.0055, 0.0), 0.01), turned([(0.74, 0.112, 0.104, 0.104), (0.87, 0.112, 0.104, 0.104)], 2.2), k=0.003), 360, lambda p: mix(own('chest'), own('neck'), 0.35), 'iron', h=0.0042, smooth=20, plane=0.04)
    F.add('collarSpike', U(*[cone((0.138 * math.sin(a), 0.802, 0.130 * math.cos(a)), (0.196 * math.sin(a), 0.812, 0.190 * math.cos(a)), 0.0185, 0.0020) for a in np.radians([-105, -70, -35, 0, 35, 70, 105, 150, 210])]), 240, lambda p: mix(own('chest'), own('neck'), 0.35), 'metal', h=0.0036, smooth=26, low=0.9, far=0.6, tone=lambda p, n: 1.2)
    ring_links(F, 'body', [(0.0, 0.752, 0.176), (0.0, 0.716, 0.184), (0.0, 0.680, 0.188)], 0.0190, 0.0070, w_trunk, 'iron', tris=110)
    baldric(F, form, 0.62, 0.785, 0.640, 0.026, 'leather', 360); baldric(F, form, -0.62, 0.785, 0.640, 0.026, 'leather', 360); second = F.pieces[-1]; second['name'] = 'strap2'; f0 = second['f']; second['f'] = grown(f0, 0.0045)
    belt(F, [(y, x * 1.10, a * 1.10, b * 1.10) for y, x, a, b in BELT], None, 340); z = touch(turned([(y, x * 1.10, a * 1.10, b * 1.10) for y, x, a, b in BELT], 2.5), (0, 0.47, 0.4), (0, 0, -1))[2]
    F.add('buckle', U(ball((0, 0.480, z + 0.004), (0.046, 0.042, 0.022)), block((0, 0.444, z + 0.006), (0.026, 0.016, 0.016), 0.006), k=0.010), 160, w_waist, 'tusk', h=0.0034, smooth=22, plane=0.022, far=0)
    for s in (1, -1): F.add('socket', ball((s * 0.018, 0.482, z + 0.022), (0.0115, 0.0125, 0.0070)), 24, w_waist, 'dark', h=0.0024, far=0)
    sk = torn_skirt(F, 0.262, 1.10, 'bottom', 0.052, 760); lo = grown(sk, 0.0135)
    F.add('loin', where(shell(lo, -0.011, 0.0), lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - 0.030 - 0.42 * np.clip(P[:, 1] - 0.215, 0, 0.14), 0.200 + tatters(P) - P[:, 1]), np.maximum(P[:, 1] - 0.448, -P[:, 2])), k=0.002), 260, w_hem, 'belt', h=0.0042, smooth=18, plane=0.045)
    boot_set(F)
    for q in F.pieces:
        if q['name'] == 'eye': q['col'] = (0.95, 0.50, 0.03)
    return F

# ─── The Regent ─────────────────────────────────────────────────────────────

def regent():
    F = Figure('regent', dict(skin='#e6c3a6', blush='#cf9478', hair='#c9c6d2', brow='#a9a5b6', mouth='#6b2f38', top='#4a2c68', trim='#e2a636', bottom='#7c2034', legs='#2c2038', shin='#3a2947', boot='#35263f', leather='#4a2c22', belt='#8a2438', gold='#e8ad38', hand='#33243d', cape='#2e1945', wine='#8e2439', blade='#d8bd7e', wood='#4b2c22', gem='#c3273f', dark='#1c1220', metal='#98a5ba'))
    with at(F, 'head'):
        base, skull, on = human_head(F, jaw=0.97, nose=1.26, brow=BROW_BUSHY, brow_out=0.0110, lip=None, iris=(0.20, 0.018, 0.030)); lids(F)
        hair_long(F); beard(F, skull, 0.690, 0.070, 700)
        F.add('mouth', ball((0, 0.8890, 0.1210), (0.0250, 0.0070, 0.0080)), 50, own('head'), 'mouth', h=0.0022, smooth=40, far=0)
        crown(F, 6, 0.150, 0.004, flare=1.7)
    # The collar stands round the head: the hair ends inside it, never through it, and what is down there goes with the collar, not with the head.
    fan = turned([(0.775, 0.120, 0.100, 0.108), (0.830, 0.142, 0.100, 0.140), (0.900, 0.192, 0.110, 0.192), (0.985, 0.240, 0.120, 0.244), (1.030, 0.256, 0.120, 0.262)], 2.1, r=0.002)
    wc = lambda p: mix(own('chest'), own('neck'), 0.25)
    inside = lambda P: np.where(P[:, 2] < 0.055, np.maximum(fan(P * (1, 0, 1) + np.stack([0 * P[:, 1], np.minimum(P[:, 1], 1.0), 0 * P[:, 1]], 1)) + 0.047, 0.862 - P[:, 1]), np.maximum(-0.02, 0.80 - P[:, 1]))
    low = where(F.get('hair')['f'], lambda P: np.where(P[:, 1] < 1.0, inside(P), -0.02), k=0.010); F.get('hair')['f'] = low
    F.get('hair')['w'] = lambda p: mix(own('head'), wc(p), 1.0 * soft(-p[1], -1.045, -0.945) * soft(-p[2], -0.06, 0.0))
    F.get('beard')['w'] = lambda p: mix(own('head'), own('neck'), 0.35 * soft(-p[1], -0.86, -0.76))
    form = jerkin(F, body_rows(0.98, 0.98, 0.94), 1.1, 760)
    F.add('placket', where(shell(form, -0.005, 0.0110), lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - 0.020, -P[:, 2]), np.maximum(0.49 - P[:, 1], P[:, 1] - 0.752)), k=0.003), 110, w_trunk, 'trim', h=0.0034, smooth=24, inlay=('tunic', (lambda P: np.abs(P[:, 0]) - 0.020, lambda P: 0.0 - P[:, 2])), far=0)
    sleeve(F, 'top', 'trim', 0.94, long=0.372, tris=620); pads(F, 1.06, 'top', 'gold', tris=560, lames=1); hand(F)
    with at(F, 'arm'): F.add('wrist', cone((0, -0.300, 0), (0.002, -0.405, 0), 0.044, 0.040), 60, a_fore, 'hand', h=0.0044, mirror=True, far=0)
    belt(F, [(0.436, 0.176, 0.146, 0.138), (0.470, 0.170, 0.141, 0.134), (0.506, 0.168, 0.140, 0.133)], frame_buckle(F, 0.054, 0.052, 'gold'), 320)
    K = [(0.040, 0.292, 0.238, 0.246), (0.14, 0.262, 0.212, 0.222), (0.26, 0.222, 0.182, 0.190), (0.36, 0.188, 0.156, 0.158), (0.44, 0.163, 0.136, 0.131), (0.480, 0.156, 0.131, 0.125)]
    grow = lambda y: np.clip((0.44 - y) / 0.30, 0, 1); skirt = turned(K, 2.3, mod=lambda a, y: grow(y) * (0.0130 * np.sin(a * 9 + 0.7 * np.sin(a * 2)) + 0.005 * np.sin(a * 17 + 1)))
    hem = lambda P: 0.066 + 0.008 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 4 + 0.5) - P[:, 1]; gap = poly2([(-0.020, 0.480), (0.020, 0.480), (0.092, 0.0), (-0.092, 0.0)])
    side = lambda P: np.where(P[:, 2] > 0, -gap(P[:, :2]), -1.0); sg = lambda P: np.maximum(np.maximum(hem(P), P[:, 1] - 0.465), side(P))
    F.add('skirt', where(shell(skirt, -0.015, 0.0), sg, k=0.003), 1500, robe_weight, 'top', h=0.0046, smooth=16, plane=0.056, tone=lambda p, n: 0.70 + 0.34 * ramp(p[1], 0.10, 0.40))
    F.add('skirtTrim', where(shell(skirt, -0.0215, 0.0075), lambda P: np.maximum(np.maximum(sg(P), P[:, 1] - 0.440), -np.maximum(hem(P), side(P)) - 0.030), k=0.002), 760, robe_weight, 'trim', h=0.0040, smooth=24, inlay=('skirt', lambda P: -np.maximum(hem(P), side(P)) - 0.030))
    F.add('underskirt', where(shell(skirt, -0.044, -0.024), lambda P: np.maximum(np.maximum(np.maximum(hem(P) - 0.004, P[:, 1] - 0.455), -P[:, 2]), gap(P[:, :2]) - 0.036), k=0.002), 320, robe_weight, 'bottom', h=0.0044, smooth=18, plane=0.05)
    # A strip of wine and gold hanging from the belt.
    zz = [touch(grown(skirt, 0.004), (0, y, 0.4), (0, 0, -1))[2] for y in (0.452, 0.220)]
    F.add('stole', plate([(-0.040, 0), (0.040, 0), (0.056, -0.262), (0, -0.305), (-0.056, -0.262)], (0, 0.470, zz[0] + 0.006), (1, 0, 0), (0, 0.232, zz[0] - zz[1]), 0.0085, 0.003, dish=lambda uv: -1.2 * uv[:, 0] ** 2), 150, lambda p: w_hem(p, 0.46, 0.30, 0.62), 'wine', h=0.0038, smooth=24, plane=0.05)
    emblem(F, form, [(0, -0.044), (0.034, 0), (0, 0.044), (-0.034, 0)], 0.700, 'gold', 0.012, 0.012); emblem(F, form, [(0, -0.026), (0.020, 0), (0, 0.026), (-0.020, 0)], 0.700, 'gem', 0.022, 0.010, 50)
    # The collar: a fan of wine-red cloth standing round the back of the head, edged in gold.
    ang = lambda P: np.abs(np.arctan2(P[:, 0], -(P[:, 2] - 0.010)))                                         # 0 behind, pi in front
    edge = lambda P: np.maximum(0.785 - P[:, 1], np.maximum(P[:, 1] - 0.985 - 0.014 * np.cos(ang(P) * 6) + 0.040 * np.clip(ang(P) - 1.2, 0, 2) ** 1.6, (ang(P) - 2.35 + 0.9 * np.clip(P[:, 1] - 0.80, 0, 1)) * 0.10))
    F.add('collar', where(shell(fan, -0.017, 0.003), lambda P: edge(P) + 0.010, k=0.003), 620, wc, 'wine', h=0.0044, smooth=20, plane=0.045, low=1.1)
    F.add('collarTrim', where(shell(fan, -0.023, 0.009), lambda P: np.maximum(np.maximum(edge(P) - 0.004, -edge(P) - 0.017), 0.815 - P[:, 1]), k=0.002), 420, wc, 'trim', h=0.0040, smooth=26, low=0.9, far=0)
    boots(F, 'boot', 420); drape(F, 'cape', 'gold', 0.045, 1.13, 1000)
    # The Pendulum: a haft as long as he is, a crescent hung across its end.
    w = own('handR')
    with at(F, 'weapon'):
        F.add('haft', cone((0, 0, -0.600), (0, 0, 0.740), 0.0195, 0.0195), 180, w, 'wood', h=0.0044, smooth=30, grad=0.2)
        F.add('wrap', bent(cone((0, 0, -0.090), (0, 0, 0.090), 0.0225, 0.0225), lambda P: 0.0030 * tri(P[:, 2] * 34 + P[:, 1] * 6), 0.006), 110, w, 'wine', h=0.0036, smooth=26, grad=0.2, far=0)
        F.add('butt', U(cone((0, 0, -0.590), (0, 0, -0.660), 0.026, 0.004), ball((0, 0, -0.585), (0.030, 0.030, 0.020)), k=0.008), 90, w, 'gold', h=0.0036, smooth=22, plane=0.02, grad=0.4)
        for z0, z1 in ((0.300, 0.330), (-0.330, -0.300), (0.655, 0.715)): F.add('ferrule', cone((0, 0, z0), (0, 0, z1), 0.0255, 0.0275), 60, w, 'gold', h=0.0040, smooth=26, plane=0.02, grad=0.4, far=0)
        moon = []
        for i in range(17): a = math.radians(-78 + 156 * i / 16); moon.append((0.315 * math.sin(a), 0.560 + 0.315 * math.cos(a) + 0.02))
        for i in range(17): a = math.radians(72 - 144 * i / 16); moon.append((0.262 * math.sin(a), 0.520 + 0.248 * math.cos(a) + 0.02))
        g = lambda uv: np.clip((np.hypot(uv[:, 0] / 0.262, (uv[:, 1] - 0.54) / 0.248) - 1.0) * 0.248, 0, 1)
        F.add('blade', plate(moon, (0, 0, 0), (0, 1, 0), (0, 0, 1), lambda uv, p=poly2(moon): np.clip(-p(uv) * 0.45, 0.0022, 0.0125), 0.0016), 720, w, 'blade', h=0.0040, smooth=22, low=1.1, grad=0.0, tone=lambda p, n: 1.28 if math.hypot(p[1], p[2] - 0.58) > 0.292 else 0.86)
        F.add('hub', U(ball((0, 0, 0.842), (0.028, 0.046, 0.046)), cone((0, 0, 0.70), (0, 0, 0.80), 0.022, 0.026), k=0.010), 160, w, 'gold', h=0.0038, smooth=24, plane=0.024, grad=0.4)
        for s in (1, -1): F.add('hubGem', ball((s * 0.024, 0, 0.842), (0.011, 0.020, 0.020)), 40, w, 'gem', h=0.0028, smooth=24, plane=0.012, grad=0, far=0)
        F.add('spike', cone((0, 0, 0.880), (0, 0, 0.985), 0.018, 0.0022), 44, w, 'gold', h=0.0036, smooth=26, plane=0.02, grad=0.2)
    return F

# ─── The court ──────────────────────────────────────────────────────────────

def knight():
    F = Figure('knight', dict(skin='#e6b896', blush='#d08c74', hair='#6d4526', brow='#4a2a18', mouth='#6b2f28', top='#a5302d', trim='#b03430', bottom='#4a5060', mail='#59606f', legs='#434a5c', shin='#8792a6', boot='#5e6675', leather='#6b4128', belt='#5a3522', gold='#b98a3c', hand='#565d6b', metal='#8b97ab', cape='#96292a', blade='#aebace', dark='#241a1a'))
    with at(F, 'head'):
        human_head(F, jaw=1.08, nose=1.12, brow=BROW, brow_out=0.0080, ears=False, tris=1500, lip=[(x * 0.90, y * 0.55) for x, y in LIP]); lids(F); guard_helm(F); F.get('helm').update(plane=0.074, smooth=17)
        F.get('crest').update(role='trim', w=own('head'))
    form = cuirass(F, 1.04, 1.04); F.get('shirt')['role'] = 'bottom'; emblem(F, grown(form, 0.026), CREST, 0.676, 'trim', k=0.70)
    upper_arm(F, 'mail', 1.12, 260, under=0.030); pads(F, 1.02, 'metal', 'trim', tris=560, lames=1); gauntlet(F, 'metal', None, 1.0, folds=False); hand(F, tris=520)
    belt(F, BELT, frame_buckle(F, 0.050, 0.046, 'gold'), 280); tassets(F, k=1.06, y=0.306); F.get('tabard')['role'] = 'top'; F.get('tabardTrim')['role'] = 'gold'
    boot_set(F, 'boot', 'metal')
    cowl(F, 'cape', 420); drape(F, 'cape', None, 0.085, 0.96, 760)
    # His sword at his left hip, in its sheath: peace in the court.
    a, b = V_([0.196, 0.470, 0.040]), V_([0.262, 0.120, -0.180]); d = (b - a) / np.linalg.norm(b - a); w = lambda p: {'hips': 0.75, 'legL': 0.25}
    side = np.cross(d, (1, 0, 0)); side = side / np.linalg.norm(side)
    F.add('sheath', plate([(-0.026, 0), (0.026, 0), (0.022, 0.330), (0, 0.375), (-0.022, 0.330)], tuple(a), tuple(side), tuple(d), 0.0125, 0.005), 110, w, 'leather', h=0.0042, smooth=24, plane=0.03)
    F.add('sheathTip', plate([(-0.028, 0.300), (0.028, 0.300), (0.026, 0.338), (0, 0.386), (-0.026, 0.338)], tuple(a), tuple(side), tuple(d), 0.0160, 0.004), 50, w, 'gold', h=0.0040, smooth=24, far=0)
    F.add('hilt', U(cone(tuple(a - d * 0.010), tuple(a - d * 0.110), 0.0140, 0.0140), ball(tuple(a - d * 0.122), 0.021), cone(tuple(a - d * 0.014 + side * 0.062), tuple(a - d * 0.014 - side * 0.062), 0.0135, 0.0135), k=0.004), 150, w, 'gold', h=0.0036, smooth=24, plane=0.022)
    return F

def fiend():
    F = Figure('fiend', dict(skin='#8a68a8', blush='#a0608a', lid='#6b4c86', hair='#35224a', brow='#6b4c86', mouth='#2b1020', top='#74492f', trim='#a77b3c', bottom='#5a3c2a', legs='#4a3528', shin='#7d5638', boot='#5e3d2a', leather='#7d5031', belt='#5a3926', gold='#b0803a', hand='#8a68a8', metal='#79839a', iron='#6d768a', horn='#d2bf9c', tusk='#ecdcb6', dark='#1c1220', claw='#dcc79a'))
    beast_head(F, [(0.070, 1.060, 0.014, 0.046), (0.128, 1.108, 0.006, 0.042), (0.172, 1.182, 0.012, 0.033), (0.176, 1.262, 0.044, 0.021), (0.156, 1.312, 0.070, 0.003)], ear=0.80, tusk=0.92)
    for q in F.pieces:
        if q['name'] == 'eye': q['col'] = (0.95, 0.50, 0.03)
    form = muscled(F, 1.04, 1.04, 0.98, tris=900, belly=0.020, pec=0.030)
    # A jerkin of hide, open over the chest, torn along its hem, one strap over it.
    base = U(form, turned(body_rows(1.05, 1.13, 0.99, 0.024), 2.4), k=0.02); openw = lambda y: np.interp(y, [0.50, 0.60, 0.70, 0.80, 0.88], [0.105, 0.088, 0.072, 0.072, 0.086])
    def vest(P):
        a = np.arctan2(P[:, 2], P[:, 0]); g = np.maximum((0.505 + 0.022 * tri(a * 2.4) - P[:, 1]) * 0.8, P[:, 1] - 0.836); g = np.maximum(g, np.where(P[:, 2] > 0, (openw(P[:, 1]) - np.abs(P[:, 0])) * 0.9, -1))
        for s in (1, -1): g = np.maximum(g, 0.078 - np.sqrt((P[:, 0] * s - 0.250) ** 2 + ((P[:, 1] - 0.738) * 0.85) ** 2 + (P[:, 2] * 0.9) ** 2))
        return g
    F.add('vest', where(shell(base, 0.004, 0.024), vest, k=0.004), 820, w_trunk, 'top', h=0.0045, smooth=18, plane=0.068)
    upper_arm(F, 'skin', 1.20, 340); pads(F, 0.92, 'leather', 'iron', both=False, tris=520, lames=0); gauntlet(F, 'leather', None, 1.06); hand(F, 'skin', 560, 1.08, 'claw')
    B = [(y, x * 1.04, a * 1.10, b * 1.04) for y, x, a, b in BELT]; belt(F, B, None, 320); z = touch(turned(B, 2.5), (0, 0.47, 0.4), (0, 0, -1))[2]
    F.add('buckle', plate([(math.cos(i * math.pi / 4 + 0.39) * 0.052, math.sin(i * math.pi / 4 + 0.39) * 0.046) for i in range(8)], (0, 0.471, z + 0.010), (1, 0, 0), (0, 1, 0), 0.0120, 0.005), 90, w_waist, 'iron', h=0.0034, smooth=22, plane=0.02, far=0)
    torn_skirt(F, 0.268, 1.05, 'bottom', 0.050, 700); boot_set(F)
    pouch(F, -0.120, form=turned(B, 2.5)); 
    return F

CAST = {'ruler': (ruler, 25000, 8000, 1150), 'vance': (vance, 25000, 8000, 1150), 'gorgoroth': (gorgoroth, 25000, 7880, 1150), 'regent': (regent, 25000, 8000, 1150), 'knight': (knight, 25000, 5000, 1150), 'fiend': (fiend, 25000, 5000, 1150)}
