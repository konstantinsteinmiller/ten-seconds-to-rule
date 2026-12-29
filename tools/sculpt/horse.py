"""
The horses of the lists: one sculpt, four coats (and horns for Gorgoroth's). In the riders' own metres, facing +z, its left is +x.
Read off photographs of jousting horses: a short-coupled, heavy destrier, neck carried high, chest cloth and crupper cloth with the
rider's leg between them, a war saddle with a high bow before and behind, a steel chamfron.
"""
HRIG = json.load(open(os.path.join(HERE, 'horse-rig.json'), encoding='utf8'))
def stable():
    """From here on the bones are a horse's."""
    global BONES, PIVOT, PARENT, NAMES, FAR
    FAR = 0.17; _near.__defaults__ = (0.15,)                       # big soft forms melt over a longer way than a figure's do (one horse, or horses only, a run)
    BONES, PIVOT, PARENT, NAMES = HRIG['bones'], {k: np.array(v, float) for k, v in HRIG['pivots'].items()}, HRIG['parents'], {}

def _along(p, a, b): a, b = PIVOT[a], PIVOT[b]; d = b - a; return float((np.array(p) - a) @ d / (d @ d))
def h_trunk(p):
    x, y, z = p
    w = mix(own('pelvis'), own('barrel'), soft(z, -0.30, -0.10)); w = mix(w, own('chest'), soft(z, 0.06, 0.24))
    n = _along((0, y, z), 'neck', 'neck2'); up = soft(n, -0.42, 0.20) * soft(z, 0.20, 0.30)
    w = mix(w, own('neck'), up); w = mix(w, own('neck2'), soft(n, 0.72, 1.12) * soft(z, 0.30, 0.38))
    m = _along((0, y, z), 'neck2', 'head'); return mix(w, own('head'), soft(m, 0.72, 1.10) * soft(z, 0.40, 0.48))
def h_body(p):
    x, y, z = p; w = h_trunk(p); s = 'L' if x > 0 else 'R'; out = soft(abs(x), 0.030, 0.092)
    if z > 0.02:
        # the shoulder slides over the ribs, the arm swings from its point
        k = out * soft(-y, -0.80, -0.60) * soft(z, 0.10, 0.21) * (1 - soft(z, 0.43, 0.50) * soft(y, 0.60, 0.72)); w = mix(w, own('arm' + s), 0.96 * k * (1 - 0.8 * soft(y, 0.60, 0.80)) + (0 if y > 0.55 else soft(-y, -0.55, -0.49) * (1 - k)))
        w = mix(w, own('fore' + s), soft(-y, -0.575, -0.485)); w = mix(w, own('cannon' + s), soft(-y, -0.322, -0.268)); w = mix(w, own('past' + s), soft(-y, -0.132, -0.092)); return mix(w, own('hoof' + s), soft(-y, -0.062, -0.040))
    k = out * soft(-z, 0.10, 0.27) * soft(-y, -0.85, -0.62); w = mix(w, own('thigh' + s), 0.97 * k)
    if y < 0.60: w = mix(w, own('gask' + s), soft(-y + 0.55 * (z + 0.215), -0.585, -0.490))
    w = mix(w, own('hock' + s), soft(-y, -0.385, -0.325)); w = mix(w, own('ankle' + s), soft(-y, -0.140, -0.098)); return mix(w, own('heel' + s), soft(-y, -0.064, -0.042))
def h_tail(p):
    y = p[1]; w = mix(own('pelvis'), own('tail'), soft(-p[2], 0.462, 0.500)); w = mix(w, own('tail2'), soft(-y, -0.74, -0.62)); return mix(w, own('tail3'), soft(-y, -0.51, -0.37))
def h_rein(p):
    z = p[2]; w = mix(own('barrel'), own('chest'), soft(z, 0.17, 0.27)); w = mix(w, own('neck'), soft(z, 0.27, 0.45)); w = mix(w, own('neck2'), soft(z, 0.45, 0.60)); return mix(w, own('head'), soft(z, 0.60, 0.74))

def trunk():
    """Trunk, shoulders and haunches: what the cloth lies on."""
    f = U(ball((0, 0.735, -0.03), (0.183, 0.190, 0.370)), ball((0, 0.735, 0.235), (0.158, 0.192, 0.205)), ball((0, 0.770, -0.310), (0.170, 0.168, 0.205)), k=0.10)
    f = U(f, ball((0, 0.885, 0.175), (0.050, 0.075, 0.170), rot=(-10, 0, 0)), k=0.07)                               # withers
    f = U(f, ball((0, 0.62, 0.385), (0.105, 0.110, 0.085)), k=0.06)                                                 # breast
    for s in (1, -1):
        f = U(f, ball((s * 0.098, 0.715, 0.300), (0.078, 0.175, 0.105), rot=(-24, 0, 0)), k=0.035)                   # shoulder
        f = U(f, ball((s * 0.100, 0.600, 0.305), (0.066, 0.085, 0.095)), k=0.035)
        f = U(f, ball((s * 0.098, 0.690, -0.335), (0.094, 0.180, 0.150), rot=(14, 0, 0)), k=0.035)                    # haunch
        f = U(f, ball((s * 0.118, 0.575, -0.262), (0.070, 0.105, 0.100), rot=(-26, 0, 0)), k=0.035)                    # stifle
    return f

HEADK, POLL = 1.13, np.array([0, 1.185, 0.565])
def small(P): return (P - POLL) / HEADK + POLL
def big(f): return Field(lambda P: f(small(P)) * HEADK, (f.lo - POLL) * HEADK + POLL, (f.hi - POLL) * HEADK + POLL)
def bigger(x, y, z): return tuple((np.array([x, y, z]) - POLL) * HEADK + POLL)

def horse(name, pal, horned=False):
    stable(); F = Figure(name, pal); F.space = 'rig'; T = trunk()
    # ── neck: deep, arched, thinner at the throat ──
    neck = U(chain([(0, 0.80, 0.30, 0.130), (0, 0.95, 0.415, 0.102), (0, 1.08, 0.500, 0.082), (0, 1.165, 0.550, 0.072)], k=0.02),
             chain([(0, 0.915, 0.235, 0.070), (0, 1.060, 0.345, 0.056), (0, 1.175, 0.445, 0.047), (0, 1.232, 0.525, 0.042)], k=0.02),
             chain([(0, 0.720, 0.400, 0.092), (0, 0.880, 0.495, 0.070), (0, 1.010, 0.562, 0.060), (0, 1.085, 0.590, 0.060)], k=0.02), k=0.07)
    legs = []
    for s in (1, -1):
        legs.append(chain([(s * 0.118, 0.550, 0.272, 0.078), (s * 0.118, 0.450, 0.268, 0.062), (s * 0.118, 0.340, 0.272, 0.045), (s * 0.118, 0.292, 0.280, 0.046), (s * 0.118, 0.250, 0.270, 0.036), (s * 0.118, 0.150, 0.262, 0.033), (s * 0.118, 0.108, 0.262, 0.042), (s * 0.118, 0.052, 0.298, 0.040)], k=0.018))
        legs.append(chain([(s * 0.126, 0.540, -0.245, 0.086), (s * 0.125, 0.455, -0.320, 0.062), (s * 0.122, 0.382, -0.392, 0.046), (s * 0.122, 0.345, -0.402, 0.047), (s * 0.121, 0.270, -0.392, 0.037), (s * 0.120, 0.160, -0.378, 0.035), (s * 0.120, 0.116, -0.374, 0.043), (s * 0.120, 0.054, -0.338, 0.041)], k=0.018))
    body = U(U(T, neck, k=0.075), *legs, k=0.030)
    for s in (1, -1): body = crease(body, [(s * 0.5, 0.60, 0.215), (s * 0.5, 0.72, 0.205), (s * 0.5, 0.82, 0.215)], 0.050, 0.006, d=(-s, 0, 0), k=0.020)
    def coat(p, n): return 'sock' if p[1] < (0.20 if p[2] > 0 else 0.24) else 'coat'
    def dapple(p, n): return (1.0 - 0.34 * soft(-p[1], -0.42, -0.24)) if pal.get('points') and p[1] < 0.45 else 1.0
    F.add('body', body, 7600, h_body, coat, h=0.0062, tone=dapple, smooth=30, sym=True, low=1.10, plane=0.0)
    for z, w in ((0.312, 'hoof'), (-0.325, 'heel')):
        F.add(w, where(cone((0.119, -0.004, z + 0.016), (0.119, 0.070, z - 0.022), 0.068, 0.044), lambda P: 0.0015 - P[:, 1], k=0.004), 170, own(w + 'L'), 'hoof', h=0.0040, mirror=True, smooth=34, low=1.3)
        F.add(w + 'Hair', U(*[lock((0.119 + 0.030 * math.cos(a), 0.135, z - 0.040 + 0.034 * math.sin(a)), (0.119 + 0.056 * math.cos(a), 0.095, z - 0.034 + 0.056 * math.sin(a)), (0.119 + 0.062 * math.cos(a), 0.034, z - 0.030 + 0.062 * math.sin(a)), 0.026, 0.013, (math.cos(a), 0.2, math.sin(a)), end=0.1) for a in np.linspace(math.radians(-200), math.radians(20), 7)], k=0.006), 260,
              (lambda w: lambda p: mix(own(('past' if w == 'hoof' else 'ankle') + 'L'), own(('cannon' if w == 'hoof' else 'hock') + 'L'), soft(p[1], 0.10, 0.135)))(w), 'feather', h=0.0042, mirror=True, smooth=26, low=1.0)
    # ── head: a long wedge, broad cheeks, square muzzle ──
    hd = U(cone((0, 1.158, 0.612), (0, 1.010, 0.815), 0.086, 0.054), ball((0, 1.190, 0.590), (0.076, 0.070, 0.080)), k=0.03)
    for s in (1, -1): hd = U(hd, ball((s * 0.036, 1.082, 0.612), (0.046, 0.080, 0.078), rot=(-36, 0, 0)), k=0.030)
    hd = U(hd, ball((0, 0.985, 0.845), (0.056, 0.050, 0.052)), ball((0, 0.948, 0.822), (0.040, 0.026, 0.040)), k=0.028)
    for s in (1, -1):
        hd = cut(hd, ball((s * 0.036, 0.998, 0.884), (0.012, 0.017, 0.016), rot=(20, s * 30, 0)), k=0.012)
        hd = cut(hd, ball((s * 0.082, 1.040, 0.740), (0.026, 0.020, 0.085), rot=(36, 0, 0)), k=0.030)
        hd = U(hd, cone((s * 0.056, 1.180, 0.668), (s * 0.070, 1.150, 0.640), 0.022, 0.020), k=0.020)               # the brow over the eye
    hd = groove(hd, [(0.5, 0.958, 0.862), (0.5, 0.964, 0.835), (0.5, 0.972, 0.805)], 0.005, d=(-1, 0, 0), k=0.005); hd = groove(hd, [(-0.5, 0.958, 0.862), (-0.5, 0.964, 0.835), (-0.5, 0.972, 0.805)], 0.005, d=(1, 0, 0), k=0.005)
    F.add('head', hd, 1700, own('head'), lambda p, n: 'muzzle' if p[2] - 0.6 * (p[1] - 0.96) > 0.838 else 'coat', h=0.0046, smooth=30, low=1.5)
    F.add('eye', ball((0.071, 1.150, 0.652), (0.017, 0.022, 0.021), rot=(0, 20, 0)), 70, own('head'), 'eye', h=0.0024, mirror=True, smooth=80, mat='glow' if horned else 'toon', low=2.2)
    F.add('glint', ball((0.0865, 1.158, 0.660), (0.0035, 0.0048, 0.0048)), 16, own('head'), 'fixed', h=0.0010, col=(0.9, 0.9, 0.9), mirror=True, smooth=80, mat='glow', low=1.0)
    ear = cut(chain([(0.044, 1.235, 0.575, 0.026), (0.052, 1.285, 0.575, 0.025), (0.055, 1.335, 0.588, 0.005)], k=0.01), ball((0.050, 1.290, 0.606), (0.013, 0.040, 0.016)), k=0.008)
    F.add('ear', ear, 130, own('head'), 'coat', h=0.0036, mirror=True, smooth=30, low=1.6)
    # ── mane and tail: heavy pointed locks ──
    H = []; crest = [(0.965, 0.235), (1.020, 0.285), (1.075, 0.333), (1.130, 0.380), (1.180, 0.428), (1.222, 0.478), (1.258, 0.530)]
    nape = U(T, neck, k=0.075); b_ = np.array([0, 0.70, -0.71]); top = [touch(nape, tuple(np.array([0, y - 0.02, z + 0.02]) + b_ * 0.4), tuple(-b_)) for y, z in crest]
    for i, (y, z) in enumerate(crest):
        for s, dx, l in ((-1, 0.106, 0.215), (1, 0.082, 0.120)):
            # Every lock lies ON the neck: its middle and its tip are looked up on the skin.
            j = 0.012 * math.sin(i * 2.3 + s); on = lambda yy, zz, o: tuple(np.array(touch(nape, (s * 0.36, yy, zz), (-s, 0, 0))) + np.array([s * o, 0, 0]))
            H.append(lock(tuple(np.array(top[i]) + (s * 0.006, 0.004, -0.002)), on(y - 0.010 - l * 0.36, z + 0.046 + j, 0.036), on(y - 0.010 - l, z + 0.066 + j, 0.013), 0.040, 0.019, (s, 0.35, 0.1), end=0.08))
    H += [lock((0, 1.262, 0.545), (s * 0.020, 1.262, 0.640), (s * 0.026, 1.175, 0.722), 0.026, 0.013, (0, 0.8, 0.6), end=0.08) for s in (1, -1)] if horned else []
    F.add('mane', U(chain([(0, q[1] + 0.004, q[2] - 0.003, 0.024) for q in top], k=0.01), *H, k=0.007), 1500, h_trunk, 'mane', h=0.0048, smooth=24, low=1.15)
    tl = [lock((0.018 * math.sin(a), 0.850, -0.500), (0.080 * math.sin(a), 0.700, -0.635 - 0.045 * math.cos(a)), (0.052 * math.sin(a + 0.3), 0.215 + 0.055 * math.sin(a * 2.7), -0.600 - 0.030 * math.cos(a)), 0.046, 0.026, (math.sin(a), 0.1, -math.cos(a)), end=0.06) for a in np.linspace(0, 2 * math.pi, 8)[:-1]]
    F.add('tail', U(chain([(0, 0.862, -0.462, 0.030), (0, 0.835, -0.530, 0.038), (0, 0.700, -0.600, 0.060), (0, 0.480, -0.610, 0.058), (0, 0.300, -0.605, 0.030)], k=0.02), *tl, k=0.012), 1500, h_tail, 'mane', h=0.0056, smooth=24, low=1.0)
    # ── cloths: one over the breast, one over the croup; the rider's leg hangs between them ──
    skin = U(T, neck, k=0.075)
    wave = lambda P: 0.014 * np.abs(np.mod(P[:, 2] * 9.0 + 0.25, 1) * 2 - 1)
    rear = lambda P: np.maximum(np.maximum(P[:, 2] + 0.155 + 0.10 * (0.90 - P[:, 1]), 0.520 - wave(P) - P[:, 1]), np.where(P[:, 2] < -0.35, 0.046 - np.hypot(P[:, 0], (P[:, 1] - 0.862) * 0.8), -1.0))
    fore = lambda P: np.maximum(np.maximum(0.150 + 0.16 * (0.90 - P[:, 1]) - P[:, 2], 0.560 - wave(P) - P[:, 1]), 0.92 * (P[:, 1] - 0.930 + 0.92 * (P[:, 2] - 0.22)))
    for nm, g, tr in (('rear', rear, 1900), ('front', fore, 1300)):
        F.add(nm, where(shell(skin, 0.0040, 0.0180), g, k=0.003), tr, h_body, 'cloth', h=0.0062, smooth=26, plane=0.0, sym=True, low=1.05)
        F.add(nm + 'Trim', where(shell(skin, 0.0010, 0.0225), lambda P, g=g: np.maximum(g(P) - 0.004, -g(P) - 0.024), k=0.002), 760, h_body, 'trim', h=0.0052, smooth=26, inlay=(nm, lambda P, g=g: -g(P) - 0.024), sym=True)
    z = touch(grown(skin, 0.0180), (0, 0.648, 0.9), (0, 0, -1))[2]
    F.add('badge', plate([(0, 0.062), (0.046, 0), (0, -0.062), (-0.046, 0)], (0, 0.648, z + 0.004), (1, 0, 0), (0, 1, 0.20), 0.012, 0.005), 60, lambda p: h_body((0.0, p[1], p[2])), 'gold', h=0.0040, smooth=22, low=1.2)
    F.add('badgeGem', plate([(0, 0.032), (0.024, 0), (0, -0.032), (-0.024, 0)], (0, 0.648, z + 0.015), (1, 0, 0), (0, 1, 0.20), 0.009, 0.004), 40, lambda p: h_body((0.0, p[1], p[2])), 'gem', h=0.0034, smooth=22, low=1.2)
    # ── the war saddle ──
    flap = lambda P: np.maximum(np.maximum(np.abs(P[:, 2] + 0.025 - 0.10 * (0.90 - P[:, 1])) - 0.098, 0.640 - P[:, 1]), -1.0)
    F.add('flap', where(shell(T, 0.0030, 0.0150), flap, k=0.006), 520, own('barrel'), 'saddle', h=0.0052, smooth=28, sym=True, low=0.9)
    seat = U(ball((0, 0.938, -0.040), (0.082, 0.034, 0.185)), block((0, 0.985, 0.146), (0.086, 0.070, 0.020), 0.016, rot=(-14, 0, 0), taper=(0.62, 1.0)), block((0, 0.990, -0.236), (0.112, 0.080, 0.020), 0.016, rot=(16, 0, 0), taper=(0.80, 1.0)), k=0.030)
    seat = cut(seat, grown(T, -0.010), k=0.0)
    F.add('saddle', seat, 700, own('barrel'), 'saddle', h=0.0046, smooth=28, sym=True, low=1.3)
    for z0, x0, yy, r in ((0.156, 0.078, 1.048, 14), (-0.248, 0.108, 1.062, -16)):
        F.add('bow', chain([(-x0, yy - 0.060, z0 - (0.012 if r > 0 else -0.012), 0.0115), (-x0 * 0.66, yy, z0, 0.0135), (0, yy + 0.010, z0, 0.0145), (x0 * 0.66, yy, z0, 0.0135), (x0, yy - 0.060, z0 - (0.012 if r > 0 else -0.012), 0.0115)], k=0.006), 190, own('barrel'), 'gold', h=0.0040, smooth=30, low=1.0)
    F.add('girth', where(shell(T, 0.0010, 0.0090), lambda P: np.maximum(np.abs(P[:, 2] - 0.030) - 0.022, P[:, 1] - 0.660), k=0.002), 220, own('barrel'), 'leather', h=0.0050, smooth=30, low=0.7)
    # ── stirrups: where the riders' soles stand (SADDLE in src/game/stage/rider.ts) ──
    F.add('stirrup', U(chain([(0.226, 0.690, 0.085, 0.0085), (0.222, 0.745, 0.085, 0.0085), (0.292, 0.822, 0.085, 0.0095), (0.366, 0.745, 0.085, 0.0085), (0.362, 0.690, 0.085, 0.0085)], k=0.004), block((0.294, 0.686, 0.085), (0.072, 0.007, 0.020), 0.005), k=0.004), 170, own('barrel'), 'gold', h=0.0032, mirror=True, smooth=30, low=1.1)
    F.add('strap', chain([(0.288, 0.826, 0.085, 0.0085), (0.225, 0.856, 0.066, 0.0085), (0.170, 0.888, 0.050, 0.0085)], k=0.004), 50, own('barrel'), 'leather', h=0.0036, mirror=True, smooth=30, low=1.0)
    # ── bridle, reins, chamfron ──
    dv = np.array([0, -0.148, 0.203]); dv /= np.linalg.norm(dv); up_ = np.array([0, 0.203, 0.148]) / np.hypot(0.203, 0.148); o0 = np.array([0, 1.158, 0.612])
    t_ = lambda P: (P - o0) @ dv; u_ = lambda P: (P - o0) @ up_
    F.add('noseband', where(shell(hd, -0.004, 0.0085), lambda P: np.abs(t_(P) - 0.200) - 0.0125, k=0.002), 170, own('head'), 'leather', h=0.0036, smooth=30, sym=True, low=0.9)
    F.add('cheek', where(shell(hd, -0.004, 0.0080), lambda P: np.maximum(np.abs(u_(P) + 0.012 + 0.10 * t_(P)) - 0.0100, np.maximum(-0.020 - t_(P), t_(P) - 0.205)), k=0.002), 170, own('head'), 'leather', h=0.0036, smooth=30, sym=True, low=0.8)
    F.add('ring', ball((0.062, 1.000, 0.778), (0.012, 0.022, 0.022)), 50, own('head'), 'gold', h=0.0030, mirror=True, smooth=30, low=1.0)
    F.add('rein', chain([(*bigger(0.068, 0.996, 0.776), 0.0070), (0.112, 0.975, 0.700, 0.0070), (0.130, 0.990, 0.560, 0.0072), (0.142, 1.000, 0.440, 0.0074), (0.122, 1.040, 0.320, 0.0074), (0.060, 1.092, 0.215, 0.0074), (0.018, 1.108, 0.178, 0.0074)], k=0.004), 150, h_rein, 'leather', h=0.0032, mirror=True, smooth=50, low=2.0)
    plate_ = lambda P: np.maximum(np.maximum(-0.030 - t_(P), t_(P) - 0.182), 0.030 - 0.10 * np.clip(t_(P), 0, 1) - u_(P) + 0.9 * np.maximum(np.abs(P[:, 0]) - 0.052, 0))
    F.add('chamfron', where(shell(hd, 0.0040, 0.0150), plate_, k=0.003), 420, own('head'), 'steel', h=0.0040, smooth=26, sym=True, low=1.4)
    c0 = o0 + dv * 0.020; q0 = touch(grown(hd, 0.0150), tuple(c0 + up_ * 0.3), tuple(-up_))
    F.add('boss', plate([(math.cos(i * math.pi / 4) * 0.030, math.sin(i * math.pi / 4) * 0.030) for i in range(8)], tuple(np.array(q0) + up_ * 0.002), (1, 0, 0), tuple(-dv), 0.010, 0.005), 70, own('head'), 'gold', h=0.0034, smooth=26, low=1.0)
    if horned:
        F.add('horn', chain([tuple(np.array(q0) + up_ * 0.004) + (0.024,), tuple(np.array(q0) + up_ * 0.090 + dv * 0.020) + (0.017,), tuple(np.array(q0) + up_ * 0.190 + dv * 0.006) + (0.003,)], k=0.006), 90, own('head'), 'horn', h=0.0036, smooth=26, low=1.4)
        F.add('horns', chain([(0.040, 1.235, 0.545, 0.024), (0.092, 1.262, 0.500, 0.022), (0.128, 1.312, 0.490, 0.016), (0.128, 1.372, 0.520, 0.003)], k=0.008), 130, own('head'), 'horn', h=0.0040, mirror=True, smooth=26, low=1.4)
    else:
        F.add('plume', U(*[lock((0, 1.262, 0.556), (s * 0.018, 1.400 - 0.02 * abs(s), 0.545 - 0.01 * abs(s)), (s * 0.040, 1.380 - 0.040 * abs(s), 0.415 + 0.012 * abs(s)), 0.034, 0.016, (s * 0.6, 0.6, 0.5), end=0.12) for s in (-1, 0, 1)], k=0.008), 260, own('head'), 'plume', h=0.0046, smooth=24, low=1.2)
        F.add('socket', cone((0, 1.240, 0.560), (0, 1.285, 0.556), 0.020, 0.015), 50, own('head'), 'gold', h=0.0034, smooth=26, low=0.9)
    # The cast's heads are large; so are their horses'.
    for q in F.pieces:
        if q['w'] == own('head'): q['f'] = big(q['f']); q['role'] = (lambda r: lambda p, n: r(tuple(small(np.array(p))), n))(q['role']) if callable(q['role']) else q['role']
    return F

GOLDEN = '#d99a35'
HORSES = {
    'horse-ruler': dict(coat='#ece4d8', sock='#ddd2c2', muzzle='#a98f86', mane='#d6b98a', feather='#e2cda6', hoof='#5b4a40', cloth='#a3282a', trim=GOLDEN, saddle='#7c4627', leather='#5a321f', gold=GOLDEN, gem='#2f78b8', steel='#c3c9d4', eye='#2a1a14', plume='#c2322f'),
    'horse-vance': dict(coat='#8a4f2c', sock='#3a2620', muzzle='#4a2f27', mane='#2c1c18', feather='#3b2721', hoof='#3c302b', cloth='#2f5f92', trim='#c9ced8', saddle='#4a3328', leather='#3a241a', gold='#b9c0cc', gem='#d9a13a', steel='#a9b2c2', eye='#1c100c', plume='#3a78b4', points=1),
    'horse-gorgoroth': dict(coat='#4a3a52', sock='#2c2333', muzzle='#32273a', mane='#e0662a', feather='#c9522a', hoof='#2a2028', cloth='#6b3a24', trim='#a97a3a', saddle='#3c2a22', leather='#5d3a24', gold='#b0803a', gem='#ff8c24', steel='#565d6b', eye='#ff9a2c', horn='#d9c8a4', plume='#e0662a', points=1),
    'horse-regent': dict(coat='#3b3f4c', sock='#d8d4cc', muzzle='#2b2d37', mane='#23242e', feather='#e4e0d6', hoof='#4a4440', cloth='#5d3a6e', trim='#d0a040', saddle='#2d2630', leather='#2d1f28', gold='#d0a040', gem='#c79bff', steel='#8f97a8', eye='#120c12', plume='#8d5aa8'),
}
for _n, _p in HORSES.items(): CAST[_n] = ((lambda n, p: lambda: horse(n, p, n == 'horse-gorgoroth'))(_n, _p), 24600, 4780, 1100)
