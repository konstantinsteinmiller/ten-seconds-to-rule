"""Forms taken over from our own Battlecross sculpts (tools/sculpt/blender), unchanged: heads, helmets, robes, the cutting-in of borders."""
import math
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree as _BVH
from collections import namedtuple
def smooth01(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
RUST_F, LINEN_F, IVORY_F = (0.40, 0.085, 0.024), (0.30, 0.235, 0.155), (0.72, 0.60, 0.40)

def goblin_head(F):
    """Every goblin's head, ears, eyes and tusks."""
    # ── The head, thrust forward, read off his sheet: a boxy skull as wide at the jaw as at the brow, two thick brow slabs over
    # deep sockets, a great wedge of a nose with flared nostrils, a wide underbite, a square chin ──
    hd = turned([(0.850, 0.074, 0.104, 0.060), (0.872, 0.099, 0.112, 0.075), (0.893, 0.122, 0.114, 0.090), (0.930, 0.127, 0.114, 0.100), (0.975, 0.130, 0.116, 0.115), (1.020, 0.133, 0.118, 0.125),
                 (1.063, 0.134, 0.122, 0.130), (1.100, 0.120, 0.112, 0.124), (1.135, 0.092, 0.084, 0.100)], 2.9, cz=0.022, r=0.016)
    hd = U(hd, ball((0, 1.055, 0.000), (0.122, 0.108, 0.130)), k=0.030)
    hd = where(hd, lambda P: (0.846 + 0.42 * np.maximum(0.080 - P[:, 2], 0) - P[:, 1]) * 0.92, k=0.014)
    hd = U(hd, block((0, 0.847, 0.110), (0.050, 0.027, 0.033), 0.018, taper=(1.30, 1.0)), k=0.026)
    for s in (1, -1):
        hd = U(hd, cone((s * 0.072, 0.968, 0.118), (s * 0.122, 0.990, 0.070), 0.022, 0.018), k=0.024)                   # cheekbone
        hd = cut(hd, ball((s * 0.072, 1.013, 0.160), (0.040, 0.0215, 0.040)), k=0.012)
        hd = groove(hd, [(s * 0.052, 0.966, 0.4), (s * 0.080, 0.935, 0.4), (s * 0.098, 0.895, 0.4)], 0.0075, k=0.012)
        hd = cut(hd, ball((s * 0.122, 0.930, 0.135), (0.020, 0.034, 0.030)), k=0.026)
        brow = plate([(0.014, 1.012), (0.020, 1.058), (0.044, 1.080), (0.090, 1.084), (0.128, 1.060), (0.124, 1.040), (0.080, 1.032), (0.044, 1.018)], (0, 0, 0.143), (1, 0, 0), (0, 1, 0), 0.030, 0.008, dish=lambda uv: -3.2 * uv[:, 0] ** 2)
        hd = U(hd, brow if s > 0 else mirrored(brow), k=0.012)
    nose = chain([(0, 1.036, 0.142, 0.0230), (0, 1.000, 0.170, 0.0300), (0, 0.964, 0.194, 0.0290), (0, 0.934, 0.212, 0.0150)], k=0.016)
    nose = U(nose, cone((0, 0.992, 0.130), (0, 0.962, 0.150), 0.034, 0.034), k=0.012)
    for s in (1, -1): nose = U(nose, chain([(s * 0.022, 0.985, 0.166, 0.013), (s * 0.037, 0.966, 0.156, 0.0175), (s * 0.041, 0.960, 0.134, 0.0145)], k=0.010), k=0.012)
    hd = U(hd, nose, k=0.010)
    hd = groove(hd, [(-0.084, 0.906, 0.4), (-0.045, 0.904, 0.4), (0, 0.906, 0.4), (0.045, 0.904, 0.4), (0.084, 0.906, 0.4)], 0.0060, k=0.005)
    hd = ridge(hd, [(-0.080, 0.892, 0.4), (0, 0.889, 0.4), (0.080, 0.892, 0.4)], 0.0085, k=0.008)
    hd = U(hd, cone((0, 0.935, -0.010), (0, 0.800, -0.030), 0.078, 0.086), k=0.022)
    # Long sideways ears, hollow in front, bitten twice in the lower edge.
    rim = [(-0.01, 0.052), (-0.01, -0.050), (0.028, -0.076), (0.062, -0.070), (0.096, -0.044), (0.124, -0.012), (0.114, 0.006), (0.146, 0.010), (0.176, 0.030), (0.170, 0.040), (0.200, 0.050), (0.268, 0.094), (0.175, 0.082), (0.080, 0.068)]
    ear = plate(rim, (0.112, 1.030, -0.004), (0.955, 0.0, -0.295), (0.0, 1.0, 0.0), lambda uv: 0.019 - 0.052 * np.clip(uv[:, 0], 0, 0.27), 0.005, dish=lambda uv: -0.28 * uv[:, 0] ** 2)
    rin = poly2(rim)
    hollow = Field(lambda P: np.maximum(rin(np.stack([(P - np.array([0.112, 1.030, -0.004])) @ np.array([0.9554, 0, -0.2951]), P[:, 1] - 1.030], axis=1)) + 0.017,
                                        -((P - np.array([0.112, 1.030, -0.004])) @ np.array([0.2951, 0, 0.9554]) + 0.28 * ((P - np.array([0.112, 1.030, -0.004])) @ np.array([0.9554, 0, -0.2951])) ** 2) + 0.001), ear.lo, ear.hi)
    ear = cut(ear, hollow, k=0.006)
    ear = U(ear, cone((0.122, 1.030, 0.010), (0.140, 0.985, 0.004), 0.013, 0.010), k=0.014)
    F.add('ear', ear, 220, bone('head'), lambda p, n: 'blush' if n[2] > 0.25 and rin(np.array([[(p[0] - 0.112) * 0.9554 - (p[2] + 0.004) * 0.2951, p[1] - 1.030]]))[0] < -0.016 else 'skin', h=0.0038, mirror=True, smooth=14,
          tone=lambda p, n: 0.72 if n[2] > 0.25 and p[0] < 0.21 and rin(np.array([[(p[0] - 0.112) * 0.9554 - (p[2] + 0.004) * 0.2951, p[1] - 1.030]]))[0] < -0.016 else 1.0)
    def g_role(p, n):
        if p[2] > 0.186 and p[1] < 0.990: return 'blush'
        if abs(p[1] - 0.891) < 0.006 and abs(p[0]) < 0.078 and p[2] > 0.12 and n[2] > 0.2: return 'blush'
        return 'skin'
    def g_tone(p, n):
        s = 1.0
        for y, w_ in ((1.098, 0.046), (1.114, 0.036)):                                                               # a frown's lines, painted on
            if p[2] > 0.06 and abs(p[0]) < w_: s *= 1 - 0.16 * math.exp(-((p[1] - y - 1.6 * p[0] ** 2) / 0.005) ** 2)
        if abs(p[1] - 1.014) < 0.024 and 0.030 < abs(p[0]) < 0.116 and p[2] > 0.08 and n[2] < 0.93: s *= 0.62
        if abs(p[1] - 0.906) < 0.006 and abs(p[0]) < 0.085 and p[2] > 0.09: s *= 0.55
        return s
    F.add('head', hd, 1770, w_head, g_role, h=0.0040, tone=g_tone, smooth=11, plane=lambda C: np.where((C[:, 2] > 0.080) & (C[:, 1] < 1.096), 0.029, 0.060))
    F.add('eye', ball((0.0725, 1.0135, 0.1190), (0.0270, 0.0160, 0.0170), rot=(0, 20, 8)), 80, bone('head'), 'fixed', h=0.002, col=(0.80, 0.36, 0.02), mirror=True, smooth=80, tone=lambda p, n: 1.0 if p[1] < 1.021 else 0.6)
    F.add('pupil', ball((0.0700, 1.0140, 0.1345), (0.0080, 0.0115, 0.0060), rot=(0, 20, 0)), 50, bone('head'), 'fixed', h=0.0014, col=(0.012, 0.006, 0.003), mirror=True, smooth=80)
    F.add('glint', ball((0.0745, 1.0190, 0.1390), (0.0034, 0.0034, 0.0020)), 16, bone('head'), 'fixed', h=0.0008, col=(0.9, 0.9, 0.8), mirror=True, smooth=80, mat='glow')
    F.add('lid', ball((0.0725, 1.0125, 0.1220), (0.0300, 0.0190, 0.0190), rot=(0, 20, 0)), 50, bone('lids'), 'skin', h=0.0024, mirror=True, smooth=60, tone=lambda p, n: 0.6)
    F.add('brow', chain([(0.020, 1.0190, 0.1690, 0.0080), (0.062, 1.0330, 0.1580, 0.0100), (0.118, 1.0460, 0.1270, 0.0070)], k=0.006), 70, bone('browR'), 'skin', h=0.0032, mirror=True, smooth=24, tone=lambda p, n: 1.0)
    F.add('mouth', ball((0, 0.9060, 0.1330), (0.074, 0.0190, 0.0130)), 70, bone('mouth'), 'mouth', h=0.003, smooth=60)
    for x, y0, y1, r in ((0.066, 0.897, 0.938, 0.0125), (0.042, 0.898, 0.919, 0.0075)):
        z = touch(hd, (x, 0.891, 0.4), (0, 0, -1))[2]
        F.add('tusk', chain([(x, y0, z - 0.011, r), (x * 1.04, (y0 + y1) / 2, z + 0.001, r * 0.86), (x * 1.02, y1, z - 0.002, r * 0.22)], k=0.004), 30, bone('head'), 'fixed', h=0.0022, col=IVORY_F, mirror=True, smooth=24, tone=lambda p, n, y0=y0, y1=y1: 0.62 + 0.45 * ramp(p[1], y0, y1))
    return hd

def body_rows(w=1.0, d=1.0, waist=1.0, belly=0.0):
    """A trunk as (height, half width, front, back) rows: `w`, `d` how broad and deep, `waist` how much is left of it there."""
    R = [(0.425, 0.158, 0.126, 0.118), (0.475, 0.156, 0.124, 0.118), (0.54, 0.162, 0.130, 0.122), (0.62, 0.180, 0.144, 0.130), (0.70, 0.190, 0.142, 0.132), (0.75, 0.184, 0.118, 0.122), (0.79, 0.152, 0.092, 0.102), (0.830, 0.096, 0.074, 0.080)]
    k = lambda y: 1 + (waist - 1) * max(0.0, 1 - abs(y - 0.50) / 0.16)
    b = lambda y: belly * max(0.0, 1 - abs(y - 0.53) / 0.13)
    return [(y, x * w * k(y), a * d * k(y) + b(y), c * d * k(y)) for y, x, a, c in R]

def pyro():
    F = Figure('look:trainerPyro')
    human_head(F, jaw=0.98, nose=0.82, brow=BROW_FEM, lip=LIP_FEM, fem=True, ears=False)
    # ── Hair: a fringe parted over his left eye, a long lock down each cheek to the collar ──
    H = Hair(); L = H.L
    for a, b, c, zc, w, t in (
        ((0.028, 1.118), (-0.030, 1.090), (-0.080, 1.010), 0.096, 0.036, 0.018), ((0.040, 1.112), (0.004, 1.080), (-0.034, 1.026), 0.122, 0.028, 0.016),
        ((0.034, 1.112), (0.066, 1.080), (0.088, 1.004), 0.090, 0.034, 0.018),
        ((0.070, 1.080), (0.108, 0.980), (0.092, 0.838), 0.074, 0.030, 0.020), ((-0.074, 1.080), (-0.110, 0.980), (-0.094, 0.830), 0.074, 0.032, 0.020),
        ((0.090, 1.040), (0.124, 0.960), (0.112, 0.872), 0.040, 0.026, 0.020), ((-0.090, 1.040), (-0.124, 0.960), (-0.112, 0.868), 0.040, 0.026, 0.020)):
        A = H.front(*a, -0.006)
        B = H.front(*b, 0.014) if abs(b[0]) < 0.09 else (b[0], b[1], (A[2] + zc) / 2 + 0.012)
        L.append(lock(A, B, (c[0], c[1], zc), w, t, (b[0] * 3.0, (b[1] - 1.05) * 1.5, 0.7), end=0.05))
    F.add('hair', H.form(), 900, bone('head'), 'hair', h=0.0036, smooth=16)
    hood(F, 'cape', 'trim')
    # ── The robe's top, a gold strip down its front, a shoulder cape edged in gold ──
    solid0 = turned(body_rows(0.90, 0.90, 0.92), 2.4)
    for q in (1, -1): solid0 = U(solid0, ball((q * 0.062, 0.672, 0.086), (0.066, 0.054, 0.052)), k=0.030)
    top = solid0
    for q in (1, -1):
        top = crease(top, [(q * 0.140, 0.520, 0.3), (q * 0.090, 0.575, 0.3), (q * 0.060, 0.600, 0.3)], 0.030, 0.0055)
        top = crease(top, [(q * 0.150, 0.600, 0.3), (q * 0.095, 0.612, 0.3)], 0.026, 0.005)
        top = crease(top, [(q * 0.12, 0.52, -0.3), (q * 0.06, 0.60, -0.3)], 0.034, 0.0055, d=(0, 0, 1))
    F.add('tunic', top, 620, w_trunk, 'top', h=0.0045, smooth=11, plane=0.050)
    F.add('placket', where(shell(solid0, -0.005, 0.009), lambda P: np.maximum(np.maximum(np.abs(P[:, 0]) - 0.0165, -P[:, 2]), np.maximum(0.49 - P[:, 1], P[:, 1] - 0.720)), k=0.003), 90, w_trunk, 'trim', h=0.0034, smooth=20, inlay=('tunic', (lambda P: np.abs(P[:, 0]) - 0.0165, lambda P: np.maximum(-P[:, 2], P[:, 1] - 0.760))))
    mt = U(turned([(0.690, 0.272, 0.156, 0.158), (0.745, 0.250, 0.142, 0.148), (0.790, 0.192, 0.116, 0.128), (0.840, 0.108, 0.088, 0.098), (0.885, 0.080, 0.074, 0.084)], 2.2, r=0.004), k=0)
    mhem = lambda P: np.maximum((0.742 - 0.050 * np.clip(1 - np.abs(P[:, 0]) / 0.22, 0, 1) - P[:, 1]) * 0.96, P[:, 1] - 0.880)
    F.add('mantle', where(shell(mt, -0.013, 0.0), mhem, k=0.003), 420, lambda p: mix(w_trunk(p), {'torso': 0.6, 'armR' if p[0] > 0 else 'armL': 0.4}, ramp(abs(p[0]), 0.14, 0.21)), 'top', h=0.0042, smooth=11, plane=0.050, tone=lambda p, n: 0.92)
    trimmed(F, 'mantleTrim', mt, lambda P: np.where(P[:, 1] > 0.82, -1.0, mhem(P)), 0.021, 260, on='mantle', w= lambda p: mix(w_trunk(p), {'torso': 0.6, 'armR' if p[0] > 0 else 'armL': 0.4}, ramp(abs(p[0]), 0.14, 0.21)))
    z = touch(mt, (0, 0.722, 0.4), (0, 0, -1))[2]
    F.add('brooch', plate([(0, 0.036), (0.032, 0), (0, -0.036), (-0.032, 0)], (0, 0.720, z + 0.006), (1, 0, 0), (0, 1, 0.12), 0.0085, 0.004), 60, bone('torso'), 'gold', h=0.003, smooth=24)
    F.add('stone', plate([(0, 0.019), (0.017, 0), (0, -0.019), (-0.017, 0)], (0, 0.720, z + 0.013), (1, 0, 0), (0, 1, 0.12), 0.0080, 0.004), 40, bone('torso'), 'glow', h=0.0024, mat='glow')
    long_sleeve(F, [(0.220, 0.712, 0.054), (0.234, 0.620, 0.060), (0.246, 0.488, 0.086)], 'top', 'trim')
    hands(F, 'hand', 0.86, 640)
    # ── Belt, a flame for a buckle, a rust sash hanging from it before and behind ──
    B = [(0.436, 0.160, 0.130, 0.124), (0.470, 0.155, 0.126, 0.121), (0.506, 0.153, 0.126, 0.121)]
    def flame(z):
        P1 = [(0, -0.062), (0.040, -0.046), (0.056, -0.008), (0.046, 0.030), (0.030, 0.012), (0.026, 0.044), (0.004, 0.076), (-0.004, 0.046), (-0.026, 0.056), (-0.034, 0.026), (-0.052, 0.024), (-0.054, -0.014), (-0.038, -0.048)]
        P2 = [(0.002, -0.036), (0.026, -0.020), (0.026, 0.004), (0.008, 0.034), (0.004, 0.008), (-0.012, 0.014), (-0.026, -0.004), (-0.020, -0.026)]
        F.add('buckle', plate(P1, (0, 0.470, z + 0.010), (1, 0, 0), (0, 1, 0), 0.0105, 0.004), 200, w_waist, 'gold', h=0.003, smooth=24)
        F.add('stone', plate(P2, (0, 0.470, z + 0.019), (1, 0, 0), (0, 1, 0), 0.0090, 0.004), 80, w_waist, 'glow', h=0.0024, mat='glow')
    belt(F, B, flame, 260)
    # ── The skirts: an outer one open in front over a darker inner one, both edged in gold ──
    K = [(0.075, 0.262, 0.222, 0.236), (0.16, 0.240, 0.200, 0.214), (0.26, 0.208, 0.172, 0.182), (0.36, 0.176, 0.146, 0.150), (0.44, 0.152, 0.126, 0.122), (0.480, 0.148, 0.122, 0.118)]
    grow = lambda y: np.clip((0.44 - y) / 0.30, 0, 1)
    fold = lambda a, y: grow(y) * (0.0120 * np.sin(a * 9 + 0.7 * np.sin(a * 2)) + 0.005 * np.sin(a * 17 + 1))
    skirt = turned(K, 2.3, mod=fold)
    hem = lambda P: 0.098 + 0.008 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 4 + 0.5) - P[:, 1]
    gap = poly2([(-0.018, 0.470), (0.030, 0.470), (0.092, 0.02), (-0.098, 0.02)])
    sg = lambda P: np.maximum(np.maximum(hem(P), P[:, 1] - 0.465), np.where(P[:, 2] > 0, -gap(P[:, :2]), -1.0))
    def w_robe(p):
        k = 0.22 * smooth01((0.40 - p[1]) / 0.30); s = smooth01((p[0] + 0.12) / 0.24)
        return {b: v for b, v in (('hips', 1 - k), ('legR', k * s), ('legL', k * (1 - s))) if v > 1e-3}
    F.add('skirt', where(shell(skirt, -0.015, 0.0), sg, k=0.003), 1350, w_robe, 'top', h=0.0046, smooth=11, plane=0.056, tone=lambda p, n: 0.62 + 0.42 * ramp(p[1], 0.12, 0.40))
    F.add('skirtTrim', where(shell(skirt, -0.0215, 0.0065), lambda P: np.maximum(np.maximum(sg(P), P[:, 1] - 0.440), -np.maximum(hem(P), np.where(P[:, 2] > 0, -gap(P[:, :2]), -1.0)) - 0.027), k=0.002), 640, w_robe, 'trim', h=0.0038, smooth=20, inlay=('skirt', lambda P: -np.maximum(hem(P), np.where(P[:, 2] > 0, -gap(P[:, :2]), -1.0)) - 0.027))
    under = lambda P: np.maximum(np.maximum(hem(P) - 0.004, P[:, 1] - 0.455), 0.0 - P[:, 2])
    F.add('underskirt', where(shell(skirt, -0.036, -0.024), lambda P: np.maximum(under(P), gap(P[:, :2]) - 0.030), k=0.002), 260, w_robe, 'bottom', h=0.0044, smooth=11, plane=0.05)
    F.add('underTrim', where(shell(skirt, -0.040, -0.019), lambda P: np.maximum(np.maximum(under(P), -hem(P) - 0.030), gap(P[:, :2]) - 0.026), k=0.002), 90, w_robe, 'trim', h=0.0038, smooth=20, inlay=('underskirt', lambda P: -hem(P) - 0.030))
    for q, x, y1, sw, t in ((1, -0.066, 0.262, -0.020, 1.0), (-1, 0.050, 0.290, 0.012, 0.92)):
        zz = [touch(grown(skirt, 0.010), (x + sw * i, y, q * 0.4), (0, 0, -q))[2] for i, y in ((0, 0.455), (1, y1))]
        F.add('sash', plate([(-0.024, 0), (0.024, 0), (0.034, -(0.470 - y1)), (0.006, -(0.470 - y1) + 0.020), (-0.030, -(0.470 - y1) - 0.012)], (x, 0.470, zz[0] + q * 0.006), (1, 0, 0), (sw, 0.455 - y1, zz[0] - zz[1]), 0.0075, 0.003, dish=lambda uv: 0.004 * np.sin(uv[:, 0] * 130)), 90, lambda p: mix(bone('hips'), w_robe(p), 0.8), 'fixed', h=0.0036, col=RUST_F, tone=lambda p, n, t=t: t)
    boots(F, 'boot', 420)
    return F

def tatters(P, y=0.0): return 0.016 * np.abs(np.mod(P[:, 0] * 17 + 0.3, 2) - 1) + 0.010 * np.abs(np.mod(P[:, 0] * 41, 2) - 1)

def stubble(p, n):
    """A day's beard, painted: the jaw and the lip darker."""
    y = p[1]; k = ramp(y, 0.925, 0.895) * ramp(p[2], 0.0, 0.05)
    if abs(p[0]) < 0.020 and 0.868 < y: k *= 0.45
    return 1.0 - 0.42 * k

def round_collar(F, form, y=0.772, tris=150, role='trim'):
    """A border round the neck, dipping to a short slit in front."""
    line = lambda P: P[:, 1] - y + 0.055 * np.clip(1 - np.abs(P[:, 0]) / 0.060, 0, 1) * (P[:, 2] > 0) - 0.25 * np.maximum(0.02 - P[:, 2], 0)
    F.add('collar', where(shell(form, -0.006, 0.0085), lambda P: np.abs(line(P)) - 0.013, k=0.003), tris, w_trunk, role, h=0.0036, smooth=20, inlay=('tunic', lambda P: np.abs(line(P)) - 0.013))

def cropped(F, tris=1200, wild=1.0, fringe=True):
    """Short tousled hair, pointed all round, ears free."""
    H = Hair()
    for az, y1 in ((206, 0.918), (236, 0.900), (266, 0.910), (296, 0.898), (334, 0.918)): H.fall(az, 0.995, az + 3, y1, -0.010, 0.012, 0.010 * wild, 0.040)
    for az, y1 in ((190, 0.985), (220, 0.962), (252, 0.975), (288, 0.958), (322, 0.968), (350, 0.988)): H.fall(az, 1.075, az - 4, y1, -0.008, 0.020, 0.022 * wild, 0.046)
    if fringe:
        for a, b, c, zc, w in (((0.060, 1.108), (0.088, 1.068), (0.098, 1.004), 0.070, 0.028), ((0.052, 1.112), (0.040, 1.074), (0.018, 1.020), 0.122, 0.030), ((0.024, 1.118), (-0.008, 1.082), (-0.034, 1.022), 0.120, 0.031),
                               ((0.008, 1.118), (-0.056, 1.080), (-0.088, 1.010), 0.088, 0.034), ((-0.040, 1.106), (-0.104, 1.050), (-0.116, 0.975), 0.040, 0.030), ((0.070, 1.100), (0.112, 1.050), (0.118, 0.975), 0.036, 0.028)):
            A = H.front(*a, -0.004); B = H.front(*b, 0.016) if abs(b[0]) < 0.09 else (b[0], b[1], (A[2] + zc) / 2 + 0.010)
            H.L.append(lock(A, B, (*c, zc), w, 0.018, (b[0] * 3, (b[1] - 1.05) * 2, 0.6), end=0.04))
    for az0, az1, el1, out in ((160, 184, 34, 0.028), (205, 214, 26, 0.030), (250, 250, 24, 0.032), (292, 290, 28, 0.030), (335, 324, 24, 0.030), (15, 2, 34, 0.026)): H.sweep(az0, 74, az1, el1, 0.018, out * wild, 0.046, 0.020)
    F.add('hair', cut(H.form(), *[ball((q * 0.128, 0.950, -0.024), (0.036, 0.040, 0.030)) for q in (1, -1)], k=0.004), tris, w_hair, 'hair', h=0.0040, smooth=16)

BELT = [(0.436, 0.186, 0.156, 0.146), (0.470, 0.183, 0.153, 0.144), (0.506, 0.184, 0.153, 0.145)]

PARTED = [r for q in (1, -1) for r in (((q * 0.004, 1.112), (q * 0.058, 1.092), (q * 0.104, 1.018), 0.070, 0.033), ((q * 0.020, 1.120), (q * 0.098, 1.072), (q * 0.118, 0.972), 0.030, 0.034), ((q * 0.090, 1.030), (q * 0.119, 0.960), (q * 0.107, 0.890), 0.052, 0.018))]

def _front_locks(H, rows, low=0.985):
    """Locks over the brow and the temples: (from, bend, to, its z, half width); hair behind them down to `low`, before the ear."""
    H.mass = U(H.mass, where(H.whole, lambda P: np.maximum(np.maximum(low - P[:, 1] + 0.25 * np.maximum(P[:, 2], 0), P[:, 2] - 0.066), 0.066 - np.abs(P[:, 0])), k=0.010), k=0.006)
    for a, b, c, zc, w in rows:
        A = H.front(*a, -0.005)
        B = H.front(*b, 0.015) if abs(b[0]) < 0.09 else (b[0], b[1], (A[2] + zc) / 2 + 0.012)
        H.L.append(lock(A, B, (c[0], c[1], zc), w, 0.018, (b[0] * 3.0, (b[1] - 1.05) * 1.6, 0.65), end=0.05))

def hair_long(F):
    """Parted hair that falls to the shoulders, before them and behind."""
    H = Hair(); _front_locks(H, PARTED)
    for az, y1 in ((206, 0.800), (230, 0.780), (252, 0.770), (274, 0.764), (296, 0.774), (318, 0.784), (338, 0.802)): H.fall(az, 1.040, az, y1, -0.004, 0.026, 0.044, 0.046, 0.022)
    for az in (186, 216, 246, 276, 306, 336): H.fall(az, 1.100, az + 3, 0.880, -0.006, 0.022, 0.030, 0.050, 0.020)
    for q in (1, -1): H.L.append(lock((q * 0.098, 1.040, 0.030), (q * 0.136, 0.930, 0.040), (q * 0.112, 0.800, 0.074), 0.036, 0.022, (q, 0.1, 0.5), end=0.06))
    for q in (1, -1):
        for z, z1, el in ((0.066, 0.030, 0.0), (0.020, -0.020, 0.0), (-0.030, -0.070, 0.0)):
            a = np.array(touch(H.whole, (q * 0.004, 1.3, z), (0, -1, 0))) - np.array([0, 0.006, 0])
            b = np.array(touch(H.whole, (q * 0.4, 1.105, (z + z1) / 2), (-q, 0, 0))) + np.array([q * 0.010, 0.012, 0])
            H.L.append(lock(a, b, (q * 0.132, 0.985, z1), 0.046, 0.018, (q, 0.9, 0), end=0.05))
    H.sweep(90, 88, 270, 20, 0.010, 0.012, 0.060, 0.018)
    F.add('hair', H.form(), 1150, lambda p: mix(bone('head'), bone('hairB'), 0.45 * smooth01(ramp(p[1], 0.95, 0.80)) * ramp(-p[2], -0.03, 0.04)), 'hair', h=0.0040, smooth=16)

def crown_(F):
    """A heavy gold ring with five points, a red stone in front."""
    r0 = turned([(1.050, 0.122, 0.128, 0.146), (1.112, 0.130, 0.136, 0.154), (1.180, 0.138, 0.144, 0.162)], 2.0)
    a_ = lambda P: np.arctan2(P[:, 2] + 0.006, P[:, 0]) - math.pi / 2
    top = lambda P: P[:, 1] - 1.102 - 0.058 * np.maximum(0, 1 - np.abs(np.mod(a_(P) * 7 / (2 * math.pi) + 0.5, 1) - 0.5) * 3.4)
    F.add('crown', where(shell(r0, -0.011, 0.0), lambda P: np.maximum(1.056 - P[:, 1], top(P) * 0.7), k=0.003), 520, bone('head'), 'gold', h=0.0036, smooth=20)
    F.add('crownRim', where(shell(r0, -0.004, 0.0075), lambda P: np.minimum(np.abs(P[:, 1] - 1.064) - 0.0085, np.abs(P[:, 1] - 1.088) - 0.0050), k=0.002), 260, bone('head'), 'gold', h=0.0034, smooth=22, tone=lambda p, n: 1.12, inlay=('crown', lambda P: P[:, 1] - 1.0725))
    F.add('gem', ball((0, 1.082, 0.139), (0.0170, 0.0200, 0.0110)), 60, bone('head'), 'fixed', h=0.0026, col=(0.62, 0.030, 0.060), smooth=20, plane=0.013, tone=lambda p, n: 1.2)

def old_head(F): human_head(F, jaw=1.04, nose=1.30, brow=[(x, y - 0.002) for x, y in BROW_CALM], lip=[(x * 0.9, y) for x, y in LIP_SMILE], tris=1900)

def ermine(F, y=0.822, tris=620):
    """A thick white fur round the neck and over the shoulders, open in front."""
    pts = []
    for i in range(25):
        a = math.pi / 2 + 0.80 + (2 * math.pi - 1.60) * i / 24; b = 0.5 - 0.5 * math.sin(a)
        pts.append((0.150 * math.cos(a), y - 0.012 + 0.030 * b, 0.122 * math.sin(a) - 0.020, 0.032 + 0.018 * max(0.0, math.sin(math.pi * i / 24)) ** 0.5))
    T = []
    for j, (dy, off, n) in enumerate(((0.026, 0.0, 15), (-0.006, 0.5, 15), (-0.030, 0.0, 15))):
        for i in range(n):
            a = math.pi / 2 + 0.92 + (2 * math.pi - 1.84) * (i + off * 0.9) / (n - 1 + off)
            d = np.array([math.cos(a), 0, math.sin(a)]); b = 0.5 - 0.5 * math.sin(a)
            A = np.array([0.150 * d[0], y - 0.012 + 0.030 * b + dy, 0.122 * d[2] - 0.020]) + d * (0.026 + 0.012 * (j == 1))
            T.append((A, A + d * 0.022 + np.array([0, -0.010, 0]), A + d * 0.022 + np.array([0, -0.046, 0]), 0.027, 0.015, d + np.array([0, 0.5, 0])))
    F.add('furCollar', U(chain(pts, k=0.004), fur(T, 0.005), k=0.004), tris, lambda p: mix(bone('torso'), bone('neck'), 0.25 * ramp(p[1], 0.82, 0.88)), 'fixed', h=0.0044, col=(0.80, 0.77, 0.70), smooth=14)

def cuirass(F, w=1.06, d=1.06, chev_y=0.560, slope=0.28, high=0.0095, collar='metal'):
    """Padding, a breastplate cut to a point over the belt and bordered there and at the arms, a gorget. Its form."""
    form = turned(body_rows(w, d), 2.5)
    chest = U(form, ball((0.078, 0.680, 0.090), (0.084, 0.072, 0.058)), ball((-0.078, 0.680, 0.090), (0.084, 0.072, 0.058)), k=0.045)
    chest = groove(chest, [(0, 0.560, 0.3), (0, 0.76, 0.3)], 0.006, (0, 0, -1), 0.0, sink=-0.0025)
    F.add('shirt', form, 200, w_trunk, 'bottom', h=0.0055, smooth=11, plane=0.05)
    chev = lambda P: P[:, 1] - chev_y - 0.026 + slope * np.abs(P[:, 0])
    neck = lambda P: P[:, 1] - 0.802 + 0.2 * np.abs(P[:, 0])
    arms = lambda P: 0.078 - np.sqrt((np.abs(P[:, 0]) - 0.236) ** 2 + (P[:, 1] - 0.742) ** 2)
    e = lambda P: np.maximum(np.maximum(neck(P), arms(P)), -chev(P))
    pl = grown(chest, 0.013)
    F.add('plate', where(shell(chest, -0.006, 0.013), e, k=0.003), 780, w_trunk, 'metal', h=0.0046, smooth=11, plane=0.066, tone=lambda p, n: 1.06)
    trimmed(F, 'plateTrim', pl, lambda P: np.where(neck(P) > -0.03, -1.0, np.maximum(arms(P), -chev(P)) - 0.004), 0.018, 380, w_trunk, on='plate')
    gor = turned([(0.768, 0.148, 0.112, 0.114), (0.802, 0.120, 0.102, 0.108), (0.852, 0.096, 0.094, 0.094)], 2.3, r=0.004)
    F.add('gorget', cut(gor, turned([(0.79, 0.086, 0.080, 0.082), (0.87, 0.084, 0.080, 0.082)], 2.3, r=0.002), k=0.003), 190, lambda p: mix(bone('torso'), bone('neck'), 0.3), collar, h=0.004, smooth=16, plane=0.045)
    return form

def tassets(F, role='metal', trim='trim', k=1.02, y=0.300, front=True, tone=1.0):
    """Two plates over each hip and a pointed one in front and behind, each bordered."""
    K = [(0.255, 0.232 * k, 0.200 * k, 0.192 * k), (0.32, 0.216 * k, 0.184 * k, 0.174 * k), (0.40, 0.192 * k, 0.160 * k, 0.150 * k), (0.47, 0.172 * k, 0.142 * k, 0.134 * k), (0.52, 0.158 * k, 0.130 * k, 0.122 * k)]
    # (Its closed top well over the cut at 0.462: under it lay a thin lid that joined all the plates, and no thinning got through that.)
    sk = turned(K, 2.5)
    ang = lambda P: np.degrees(np.arctan2(P[:, 0], np.abs(P[:, 2])))                       # 0 before and behind, 90 at the side
    side = lambda P: np.maximum(np.maximum(26 - np.abs(ang(P)), -999) * 0.0032, y + 0.004 - P[:, 1])
    gap = lambda P: 0.0050 - np.abs(np.abs(ang(P)) - 78) * 0.0032
    s_ = lambda P: np.maximum(side(P), gap(P))
    F.add('tasset', where(shell(sk, -0.013, 0.0), lambda P: np.maximum(s_(P), P[:, 1] - 0.462), k=0.002), 620, w_hem, role, h=0.0042, smooth=14, tone=lambda p, n: 0.94 * tone)
    if trim: F.add('tassetTrim', where(shell(sk, -0.016, 0.0055), lambda P: np.maximum(np.maximum(side(P) - 0.006, P[:, 1] - 0.440), -side(P) - 0.018), k=0.002), 420, w_hem, trim, h=0.0038, smooth=20, inlay=('tasset', lambda P: -side(P) - 0.018))
    if front:
        g = poly2([(-0.056, 0.47), (0.056, 0.47), (0.074, 0.306), (0, 0.262), (-0.074, 0.306)])
        ft = lambda P: g(P[:, :2])
        out = grown(sk, 0.012)
        F.add('tabard', where(shell(out, -0.012, 0.0), lambda P: np.maximum(ft(P), P[:, 1] - 0.462), k=0.002), 280, w_hem, role, h=0.0042, smooth=14, plane=0.055, tone=lambda p, n: 1.05 * tone)
        F.add('tabardTrim', where(shell(out, -0.015, 0.0055), lambda P: np.maximum(np.maximum(ft(P) - 0.004, P[:, 1] - 0.440), -ft(P) - 0.017), k=0.002), 300, w_hem, trim, h=0.0038, smooth=20, inlay=('tabard', lambda P: -ft(P) - 0.017))

def guard_helm(F):
    """A round helmet with a visor, cheek plates, a flared neck and a short stiff crest."""
    hl = U(ball((0, 1.020, -0.014), (0.128, 0.136, 0.148)), cone((0, 1.02, -0.020), (0, 0.905, -0.024), 0.130, 0.134), k=0.02)
    hl = bent(hl, lambda P: 0.45 * np.clip(0.925 - P[:, 1], 0, 0.045) * np.clip((0.035 - P[:, 2]) / 0.05, 0, 1), 0.03)
    face_ = poly2([(-0.066, 1.022), (0.066, 1.022), (0.088, 0.990), (0.074, 0.965), (0.066, 0.840), (-0.066, 0.840), (-0.074, 0.965), (-0.088, 0.990)])
    low_ = lambda P: np.where(P[:, 2] > 0.02, 0.858 + 0.16 * np.clip(0.088 - np.abs(P[:, 0]), 0, 1), 0.880) - P[:, 1]
    g = lambda P: np.maximum(np.where(P[:, 2] > 0.02, -face_(P[:, :2]), -1.0), low_(P))
    F.add('helm', where(shell(hl, -0.017, 0.0), g, k=0.003), 1250, w_head, 'metal', h=0.0042, smooth=11, plane=0.052)
    vis = lambda P: np.maximum(np.maximum(1.000 + 0.10 * np.clip(np.abs(P[:, 0]) - 0.02, 0, 1) - 0.06 * np.clip(1 - np.abs(P[:, 0]) / 0.018, 0, 1) - P[:, 1], P[:, 1] - 1.064), -0.012 - P[:, 2])
    F.add('cheek', where(shell(hl, -0.006, 0.0125), vis, k=0.003), 260, bone('head'), 'metal', h=0.0040, smooth=16, plane=0.045, tone=lambda p, n: 1.10)
    F.add('helmBand', where(shell(grown(hl, 0.0125), -0.006, 0.0070), lambda P: np.maximum(np.maximum(np.abs(P[:, 1] - 1.044) - 0.0105, np.abs(P[:, 0]) - 0.082), 0.02 - P[:, 2]), k=0.002), 130, bone('head'), 'trim', h=0.0034, smooth=22)
    F.add('stud', ball((0.143, 1.022, 0.004), (0.010, 0.018, 0.018)), 50, bone('head'), 'metal', h=0.0030, mirror=True, smooth=22, plane=0.016)
    fan = lambda r0, r1, a0, a1, n: [(-0.030 + r1 * math.cos(math.radians(lerp(a0, a1, i / n))), 1.040 + r1 * math.sin(math.radians(lerp(a0, a1, i / n)))) for i in range(n + 1)] + [(-0.030 + r0 * math.cos(math.radians(lerp(a1, a0, i / n))), 1.040 + r0 * math.sin(math.radians(lerp(a1, a0, i / n)))) for i in range(n + 1)]
    F.add('crest', U(*[plate(fan(0.104, 0.186, a, a + 19.5, 3), (0, 0, 0), (0, 0, 1), (0, 1, 0), 0.0165, 0.004) for a in (48, 71.5, 95, 118.5)], k=0.0), 260, lambda p: mix(bone('head'), bone('hairB'), 0.3 * ramp(p[1], 1.16, 1.24)), 'trim', h=0.0038, smooth=20)

def great_helm(F):
    """A closed helmet: a slit for the eyes and the breath, black within, two lights in it, three spikes."""
    hl = U(ball((0, 1.004, -0.010), (0.134, 0.142, 0.150)), cone((0, 1.004, -0.010), (0, 0.880, -0.004), 0.134, 0.130), k=0.02)
    slit = poly2([(-0.092, 1.004), (-0.012, 0.984), (0.012, 0.984), (0.092, 1.004), (0.086, 0.972), (0.016, 0.958), (0.021, 0.840), (-0.021, 0.840), (-0.016, 0.958), (-0.086, 0.972)])
    gap = lambda P, d=0.0: np.where(P[:, 2] > 0.0, -slit(P[:, :2]) + d, -1.0)
    bottom = lambda P: 0.858 + 0.022 * np.clip(-P[:, 2] / 0.1, 0, 1) - P[:, 1]
    F.add('greathelm', where(shell(hl, -0.016, 0.0), lambda P: np.maximum(gap(P), bottom(P)), k=0.003), 1100, w_head, 'metal', h=0.0042, smooth=10, plane=0.056)
    vis = lambda P: np.maximum(np.maximum(np.maximum(gap(P, 0.004), bottom(P) + 0.006), P[:, 1] - 1.056 + 0.30 * np.abs(P[:, 0])), 0.018 - P[:, 2])
    F.add('visor', where(shell(hl, -0.006, 0.0130), vis, k=0.003), 520, bone('head'), 'metal', h=0.0040, smooth=13, plane=0.045, tone=lambda p, n: 1.12)
    F.add('helmRim', where(shell(hl, -0.008, 0.0090), lambda P: np.maximum(np.maximum(bottom(P) - 0.002, P[:, 1] - 0.902), P[:, 2] - 0.006), k=0.002), 220, bone('head'), 'metal', h=0.0040, smooth=16, tone=lambda p, n: 0.86)
    F.add('stud', ball((0.139, 1.012, 0.004), (0.011, 0.019, 0.019)), 50, bone('head'), 'metal', h=0.0030, mirror=True, smooth=22, plane=0.016)
    F.add('void', where(U(ball((0, 0.985, -0.008), (0.106, 0.112, 0.100)), cone((0, 0.985, -0.012), (0, 0.910, -0.004), 0.100, 0.096), cone((0, 0.90, 0), (0, 0.80, 0), 0.070, 0.072), k=0.01), lambda P: 0.800 - P[:, 1], k=0.002), 260, w_head, 'fixed', h=0.0070, col=(0.012, 0.009, 0.014), smooth=10)
    F.add('horn', U(cone((0, 1.120, -0.014), (0, 1.236, -0.014), 0.030, 0.0022), cone((0.066, 1.098, -0.014), (0.098, 1.186, -0.014), 0.026, 0.0022), cone((-0.066, 1.098, -0.014), (-0.098, 1.186, -0.014), 0.026, 0.0022)), 150, bone('head'), 'metal', h=0.0032, smooth=16, plane=0.034, tone=lambda p, n: 0.92 + 0.25 * ramp(p[1], 1.13, 1.22))
    F.add('slitGlow', ball((0.051, 0.982, 0.090), (0.024, 0.0095, 0.018), (0, 0, 9)), 60, bone('lids'), 'eyeGlow', h=0.0022, mirror=True, mat='glow')

def chain_links(n, pl=None):
    """n links of the Warden's chain on the breastplate: (middle, along, across, out, half sizes)."""
    pl = pl or wardens_plate(); out = []
    def lie(x, y):
        o = np.array([x * 1.6, 0.05, 1.0]); return np.array(touch(pl, (x, y, 0.45), (0, 0, -1), 0.5)) + o / np.linalg.norm(o) * 0.0085
    way = [lie(x, y) for x, y in ((0.120, 0.752), (0.090, 0.722), (0.058, 0.688), (0.052, 0.650), (0.018, 0.618), (-0.022, 0.606), (-0.066, 0.594), (-0.108, 0.582), (-0.140, 0.572))]
    seg = np.array([0] + [np.linalg.norm(b - a) for a, b in zip(way, way[1:])]).cumsum()
    at = lambda s: np.array([np.interp(s, seg, [p[i] for p in way]) for i in range(3)])
    for i in range(n):
        s = seg[-1] * (i + 0.5) / n; m = at(s); d = at(min(s + 0.008, seg[-1])) - at(max(s - 0.008, 0)); d /= np.linalg.norm(d)
        o = np.array([m[0] * 1.6, 0.05, 1.0]); o -= d * (o @ d); o /= np.linalg.norm(o)
        out.append((m, d, np.cross(o, d), o, (seg[-1] / n * 0.80, 0.0115, 0.0100)))
    return out

def bare_legs(F, claws=False, wraps_=True):
    """A bare calf and a broad foot with four toes, linen round the ankle (or claws on the toes)."""
    leg = U(cone((0.108, 0.290, 0), (0.110, 0.225, 0.006), 0.058, 0.056), ball((0.112, 0.212, 0.022), (0.052, 0.040, 0.046)), ball((0.114, 0.165, -0.014), (0.056, 0.058, 0.054)), cone((0.112, 0.20, 0), (0.112, 0.080, -0.002), 0.052, 0.042), k=0.018)
    F.add('leg', leg, 190, lambda p: mix(w_leg(p), bone('footR'), ramp(p[1], 0.115, 0.06)), 'legs', h=0.005, mirror=True, smooth=11, plane=0.038)
    RF = Matrix.Translation(Vector((0.118, 0, 0))) @ Matrix.Rotation(math.radians(16), 4, 'Y')
    ft = U(block((0, 0.040, -0.030), (0.041, 0.040, 0.044), 0.026), cone((0, 0.085, -0.004), (0.004, 0.042, 0.070), 0.046, 0.036), block((0.006, 0.030, 0.074), (0.064, 0.028, 0.048), 0.022, taper=(0.74, 0.8)), k=0.022)
    toes = [(-0.044, 0.122, 0.0215), (-0.008, 0.130, 0.0185), (0.025, 0.124, 0.0172), (0.054, 0.110, 0.0155)]
    ft = U(ft, *[chain([(x * 0.92, 0.028, 0.094, r), (x, r * 1.02, z, r * 1.02)]) for x, z, r in toes], k=0.0075)
    F.add('foot', placed(where(ft, lambda P: 0.002 - P[:, 1], k=0.004), RF), 420, bone('footR'), 'boot', h=0.0042, mirror=True, smooth=11, plane=0.024)
    if claws: F.add('claw', placed(where(U(*[cone((x, r * 1.1, z + r * 0.45), (x, 0.005, z + r * 0.9 + 0.026), r * 0.72, 0.0016) for x, z, r in toes]), lambda P: 0.002 - P[:, 1]), RF), 110, bone('footR'), 'fixed', h=0.0030, col=(0.045, 0.026, 0.045), mirror=True, smooth=20)
    if wraps_: wraps(F, 'wrapLeg', turned([(0.082, 0.052, 0.056, 0.054), (0.115, 0.055, 0.058, 0.058), (0.170, 0.066, 0.066, 0.072)], 2.3, cx=0.112, r=0.004), 0.084, 0.166, lambda p: mix(bone('shinR'), bone('footR'), 0.45 * ramp(p[1], 0.14, 0.085)), 380, col=(0.50, 0.42, 0.30))

def torn_skirt(F, y=0.270, k=1.0, role='bottom', teeth=0.045, tris=620, name='skirt'):
    """A rag of cloth round the hips, its hem in long points."""
    K = [(y - 0.06, 0.232 * k, 0.196 * k, 0.190 * k), (0.32, 0.206 * k, 0.172 * k, 0.166 * k), (0.40, 0.182 * k, 0.152 * k, 0.144 * k), (0.47, 0.162 * k, 0.134 * k, 0.128 * k)]
    sk = turned(K, 2.4, mod=lambda a, yy: np.clip((0.45 - yy) / 0.15, 0, 1) * (0.008 * np.sin(a * 7 + 0.6) + 0.004 * np.sin(a * 13)))
    hem = lambda P: (y + teeth * (tri(np.arctan2(P[:, 2], P[:, 0]) * 9 / (2 * math.pi) + 0.2 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 2)) - 0.4) - P[:, 1]) * 0.7
    F.add(name, where(shell(sk, -0.014, 0.0), lambda P: np.maximum(hem(P), P[:, 1] - 0.466), k=0.002), tris, w_hem, role, h=0.0046, smooth=11, plane=0.05, tone=lambda p, n: 0.80 + 0.25 * ramp(p[1], 0.26, 0.40))
    return sk

BROW_CALM = [(0.0150, 0.9900), (0.0140, 1.0050), (0.0400, 1.0130), (0.0680, 1.0150), (0.0940, 1.0000), (0.0930, 0.9930), (0.0660, 1.0010), (0.0400, 0.9985), (0.0260, 0.9920)]

def _thinned(P, T, tris, keep=None, even=False):
    me = bpy.data.meshes.new('low'); me.from_pydata(P.tolist(), [], T.tolist())
    ob = bpy.data.objects.new('low', me); bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.use_collapse_triangulate = True
    m.use_symmetry = even; m.symmetry_axis = 'X'
    if keep:
        g = ob.vertex_groups.new(name='keep')
        for i, p in enumerate(P): g.add([i], float(max(0.1, 1 - keep(p))), 'REPLACE')
        m.vertex_group = 'keep'; m.vertex_group_factor = 0.5     # (a weight of 0 would lock the corner)
    def run(r):
        m.ratio = r
        dg = bpy.context.evaluated_depsgraph_get()
        o = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        V3 = np.empty(len(o.vertices) * 3); o.vertices.foreach_get('co', V3)
        F = np.array([tuple(q.vertices) for q in o.polygons]); bpy.data.meshes.remove(o)
        return V3.reshape(-1, 3), F
    r = min(1.0, tris / len(T)); best = run(r)
    for _ in range(8):                                   # (the modifier's ratio is not quite its triangles)
        n = len(best[1])
        if n <= tris and n >= tris - 3: break
        r *= (tris - 1) / n
        if r >= 1: break
        best = run(r)
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me)
    return best

def _half(P, T):
    """The side at x > 0, open along the middle."""
    import bmesh
    b = bmesh.new(); vs = [b.verts.new(p) for p in P]
    for t in T: b.faces.new([vs[i] for i in t])
    bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bmesh.ops.triangulate(b, faces=b.faces[:])
    b.verts.index_update()
    out = np.array([tuple(v.co) for v in b.verts]), np.array([[v.index for v in f.verts] for f in b.faces]); b.free()
    return out

def _whole(P, T):
    """The other half put on: the open edge laid on x = 0 and shared."""
    n = {}
    for t in T:
        for i in range(3): e = tuple(sorted((t[i], t[i - 1]))); n[e] = n.get(e, 0) + 1
    P = P.copy(); rim = sorted({i for e, c in n.items() if c == 1 for i in e}); P[rim, 0] = 0
    ix = np.arange(len(P)) + len(P); ix[rim] = rim
    Q = np.concatenate([P, P * (-1, 1, 1)]); F = np.concatenate([T, ix[T][:, ::-1]])
    used = np.unique(F); back = np.full(len(Q), -1); back[used] = np.arange(len(used))
    return Q[used], back[F]

def _tube(P, T, spec):
    """Rings of `sides` corners round an upright band, on its outer surface, closed at both ends."""
    tree = _BVH.FromPolygons([Vector(p) for p in P], T.tolist())
    lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; m = spec.sides; V3, F = [], []
    for a in spec.at:
        y = lo[1] + (hi[1] - lo[1]) * a
        o = np.array([c[0], y, c[2]])
        for _ in range(3):                               # the ring's own middle
            R = []
            for k in range(m):
                t = 2 * math.pi * (k + 0.5) / m; d = np.array([math.sin(t), 0, math.cos(t)])
                best = None
                for dy in (0, 0.004, -0.004):
                    h = tree.ray_cast(Vector(o + d * 0.6 + np.array([0, dy, 0])), Vector(-d), 0.6)[0]
                    if h is not None: best = np.array([h[0], y, h[2]]); break
                R.append(best if best is not None else o + d * 0.05)
            o = np.array([np.mean([q[0] for q in R]), y, np.mean([q[2] for q in R])])
        V3 += R
    for a in range(len(spec.at) - 1):
        for k in range(m):
            i, j = a * m + k, a * m + (k + 1) % m
            F += [(i, j, j + m), (i, j + m, i + m)]
    top = (len(spec.at) - 1) * m
    for k in range(1, m - 1): F += [(0, k + 1, k), (top, top + k, top + k + 1)]
    return np.array(V3), np.array(F)

def _outer(P, T):
    """The triangles that can be seen: they look away from the piece's middle, and not straight up or down (its closed ends)."""
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-15
    d = (P[T].mean(1) - (P.min(0) + P.max(0)) / 2) * (1, 0, 1); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-15
    return (d * n).sum(1) > 0.12

def _at(P, T, gs):
    """The border's worst g at a grid of places on each triangle: below 0 is inside."""
    X = np.einsum('gk,tkc->tgc', _GRID, P[T]).reshape(-1, 3)
    return np.max([np.asarray(g(X), float) for g in gs], axis=0).reshape(len(T), -1)

def _filled(ring, P):
    """The best triangles for a small flat ring of corners, some of them in line: none without an area."""
    n = len(ring)
    if n == 3: return [tuple(ring)]
    Q = P[ring]; best = {}
    def cost(i, j, k):
        a, b, c = Q[i], Q[j], Q[k]; s = np.linalg.norm(np.cross(b - a, c - a)) / 2
        return (((b - a) ** 2).sum() + ((c - b) ** 2).sum() + ((a - c) ** 2).sum()) / s if s > 2e-8 else 1e7
    def go(i, k):
        if k - i < 2: return 0.0, ()
        if (i, k) not in best: best[i, k] = min(((go(i, j)[0] + go(j, k)[0] + cost(i, j, k), (j,)) for j in range(i + 1, k)), key=lambda x: x[0])
        return best[i, k]
    out, todo = [], [(0, n - 1)]
    go(0, n - 1)
    while todo:
        i, k = todo.pop()
        if k - i < 2: continue
        j = best[i, k][1][0]; out.append((ring[i], ring[j], ring[k])); todo += [(i, j), (j, k)]
    return out

def _pairs(ids):
    """Every way to join an even number of places round a ring without two lines crossing."""
    if not ids: yield []; return
    for q in range(1, len(ids), 2):
        for a in _pairs(ids[1:q]):
            for b in _pairs(ids[q + 1:]): yield [(ids[0], ids[q])] + a + b

def _cut(P, T, g, others=()):
    """(points, triangles, which triangle each was) of a mesh cut along g = 0 wherever that is seen and inside the `others`."""
    on = _outer(P, T)
    if others: on &= (_at(P, T, others) < 0.004).any(1)
    E = np.array(sorted({(min(t[i], t[i - 1]), max(t[i], t[i - 1])) for t in T[on].tolist() for i in range(3)}), int).reshape(-1, 2)
    if not len(E): return P, T, np.arange(len(T))
    N = 96; k = np.linspace(0, 1, N + 1); a, d = P[E[:, 0]], P[E[:, 1]] - P[E[:, 0]]
    G = np.asarray(g((a[:, None] + d[:, None] * k[None, :, None]).reshape(-1, 3)), float).reshape(len(E), -1)
    new, made = [], {}
    for e, (row, L) in enumerate(zip(G, np.linalg.norm(d, axis=1))):
        s = row < 0; at = []
        for i in np.flatnonzero(s[1:] != s[:-1]):
            lo, hi = k[i], k[i + 1]
            for _ in range(14):
                m = (lo + hi) / 2
                if (g((a[e] + d[e] * m)[None])[0] < 0) == s[i]: lo = m
                else: hi = m
            at.append((lo + hi) / 2)
        i = 0
        while i < len(at) - 1:                           # in and out again within a hair: not a strip
            if (at[i + 1] - at[i]) * L < _NEAR: del at[i:i + 2]
            else: i += 1
        at = [m for m in at if m * L > _NEAR and (1 - m) * L > _NEAR]
        if at: made[tuple(int(i) for i in E[e])] = [len(P) + len(new) + i for i in range(len(at))]; new += [a[e] + d[e] * m for m in at]
    if new: P = np.concatenate([P, np.array(new)])
    out, was = [], []
    for ti, t in enumerate(T.tolist()):
        ring, side = [], []                              # the corners round it; the sides of the triangle each lies on
        for i in range(3):
            u, v = t[i], t[(i + 1) % 3]; m = made.get((min(u, v), max(u, v)), [])
            ring += [u] + (m if u < v else m[::-1]); side += [{i, (i + 2) % 3}] + [{i}] * len(m)
        parts = [list(range(len(ring)))]
        if on[ti]:
            R = P[ring]; mid = (R + np.roll(R, -1, 0)) / 2; s = np.asarray(g(mid), float) < 0
            ends = [i for i in range(len(ring)) if s[i] != s[i - 1]]
            best = None
            for way in _pairs(ends) if 0 < len(ends) <= 10 else ():
                way = [w for w in way if not side[w[0]] & side[w[1]]]
                if not way: continue
                X = np.concatenate([R[i] + (R[j] - R[i]) * np.linspace(0.2, 0.8, 4)[:, None] for i, j in way])
                c = np.abs(np.asarray(g(X), float)).mean() + 0.02 * (len(ends) / 2 - len(way))
                if best is None or c < best[0]: best = c, way
            for i, j in best[1] if best else ():
                q = next(q for q in parts if i in q and j in q); parts.remove(q)
                x, y = sorted((q.index(i), q.index(j))); parts += [q[x:y + 1], q[y:] + q[:x + 1]]
        for q in parts:
            f = _filled([ring[i] for i in q], P); out += f; was += [ti] * len(f)
    return P, np.array(out, int), np.array(was)

def _halved(P, T, bad):
    """The bad triangles cut in two across their longest side, and the neighbour behind that side with them."""
    split = {}
    for t in T[bad].tolist():
        i = max(range(3), key=lambda i: np.linalg.norm(P[t[i]] - P[t[(i + 1) % 3]])); e = tuple(sorted((t[i], t[(i + 1) % 3])))
        if e not in split: split[e] = len(P) + len(split)
    P = np.concatenate([P, [(P[a] + P[b]) / 2 for a, b in split]]); out = []
    for t in T.tolist():
        ring = []
        for i in range(3): ring.append(t[i]); m = split.get(tuple(sorted((t[i], t[(i + 1) % 3])))); ring += [m] if m is not None else []
        out += _filled(ring, P)
    return P, np.array(out, int)

def _eased(P, F, of, tris):
    """What the cuts made too fine joined again, cloth and borders as ONE surface with the lines between them kept (`of`: which each triangle is)."""
    import bmesh
    for deg in (1, 3, 5, 7, 9, 11, 13, 15):
        b = bmesh.new(); vs = [b.verts.new(p) for p in P]
        for t, m in zip(F.tolist(), of.tolist()): b.faces.new([vs[i] for i in t]).material_index = m
        b.normal_update()                                # (or no two faces are flat to each other)
        bmesh.ops.dissolve_limit(b, angle_limit=math.radians(deg), use_dissolve_boundaries=False, verts=b.verts[:], edges=b.edges[:], delimit={'MATERIAL'})
        bmesh.ops.triangulate(b, faces=b.faces[:], quad_method='SHORT_EDGE', ngon_method='BEAUTY')
        b.verts.index_update()
        out = np.array([tuple(v.co) for v in b.verts]), np.array([[v.index for v in f.verts] for f in b.faces]), np.array([f.material_index for f in b.faces]); b.free()
        if len(out[1]) <= tris: break
    return out

def _no_lines(P, T, of):
    """Three corners in one line are no triangle: with the neighbour over its longest side it becomes two that are."""
    T, of = T.copy(), of.copy(); P32 = np.array(P, np.float32).astype(float)
    for _ in range(64):
        a = np.linalg.norm(np.cross(P32[T[:, 1]] - P32[T[:, 0]], P32[T[:, 2]] - P32[T[:, 0]]), axis=1); done = True
        for i in np.flatnonzero(a < 6e-9):
            t = T[i]; k = max(range(3), key=lambda j: np.linalg.norm(P32[t[j]] - P32[t[(j + 1) % 3]])); p, q, m = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
            for n in np.flatnonzero((T == p).any(1) & (T == q).any(1)):
                u = T[n].tolist(); j = u.index(q)
                if n == i or u[(j + 1) % 3] != p: continue
                d = u[(j + 2) % 3]
                if d == m: continue
                T[n] = (q, m, d); T[i] = (m, p, d); of[i] = of[n]; done = False; break
            if not done: break
        if done: break
    return T, of

def _let_in(P, T, lets, tris, stray=6e-5, most=48):
    """(points, the cloth's triangles, [each border's]) with every border of `lets` ([g, ...] each, inside is where all are below 0) cut in.
    `stray`: how much of a triangle (m2) may lie on the wrong side of a line before the cloth is made finer there; `most`: by how many;
    `tris`: about how many are left in the end."""
    room = len(T) + most
    while True:
        Q, F, was = P, T, np.arange(len(T))
        for gs in lets:
            for g in gs: Q, F, w = _cut(Q, F, g, [o for o in gs if o is not g]); was = was[w]
        area = np.linalg.norm(np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]]), axis=1) / 2; seen = _outer(Q, F)
        wrong = np.zeros(len(T)); strips = []; free = np.ones(len(F), bool)
        for gs in lets:
            v = _at(Q, F, gs); part = (v < 0).mean(1); inside = free & (part > np.where(seen, 0.5, 0.95)); free &= ~inside
            np.add.at(wrong, was, np.where(inside, (v > 0.0015).mean(1), np.where(free, (v < -0.0015).mean(1), 0)) * area * seen); strips.append(F[inside])
        bad = np.flatnonzero(wrong > stray); left = room - len(T)
        if not len(bad) or left < 2:
            of = np.concatenate([np.zeros(int(free.sum()), int)] + [np.full(len(s), i + 1) for i, s in enumerate(strips)])
            Q, F, of = _eased(Q, np.concatenate([F[free], *strips]), of, tris)
            F, of = _no_lines(Q, F, of)
            return Q, F[of == 0], [F[of == i + 1] for i in range(len(lets))], float(wrong.sum())
        P, T = _halved(P, T, bad[np.argsort(-wrong[bad])][:max(1, left // 2)])

Tube = namedtuple('Tube', 'sides at')

_GRID = np.array([(i, j, 9 - i - j) for i in range(1, 8) for j in range(1, 9 - i)]) / 9.0

_NEAR = 0.0030                                           # a line this near to a corner goes through the corner

_AT = np.array([(0.90, 0.05, 0.05), (0.70, 0.15, 0.15), (0.50, 0.40, 0.10), (0.50, 0.10, 0.40), (0.40, 0.30, 0.30)])
