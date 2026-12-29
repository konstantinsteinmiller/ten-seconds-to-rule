"""python tools/art-desk/cut.py [id ...]: cuts the painted sheets (art-sheets/painted) into public/images/ui/*.webp.
Magenta goes, green becomes a window, colour spill at the edges is taken out, every piece is trimmed and brought to its size."""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'public/images/ui'; OUT.mkdir(parents=True, exist_ok=True)
SHEETS = json.loads(subprocess.check_output(['node', '-e', "import('./tools/art-desk/sheets.mjs').then(m=>console.log(JSON.stringify(Object.fromEntries(Object.entries(m.SHEETS).map(([k,v])=>[k,v.cut])))))"], cwd=ROOT))
def key(a, green):
    f = a.astype(np.float32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    # how magenta a pixel is: both red and blue far over green, and about alike
    m = np.clip((np.minimum(r, b) - g) / 255, 0, 1); al = 1 - np.clip((m - 0.12) / 0.5, 0, 1)
    out = f.copy(); spill = np.clip(np.minimum(r, b) - g, 0, None) * (m > 0.05); edge = nd.binary_dilation(al < 0.98, iterations=3); s = np.where(edge, spill, 0); out[..., 0] -= s; out[..., 2] -= s
    if green:
        k = np.clip((g - np.maximum(r, b)) / 255, 0, 1); hole = np.clip((k - 0.15) / 0.45, 0, 1); al *= 1 - hole; e2 = nd.binary_dilation(hole > 0.02, iterations=3); out[..., 1] = np.where(e2, np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2])), out[..., 1])
    return np.dstack([np.clip(out, 0, 255), al * 255]).astype(np.uint8)
def biggest(p, keep=0.02):
    """Crumbs of a neighbour go; loose parts of the thing itself stay."""
    lab, n = nd.label(p[..., 3] > 40)
    if n < 2: return p
    size = nd.sum(np.ones_like(lab), lab, range(1, n + 1)); good = [i + 1 for i, s in enumerate(size) if s > size.max() * keep]; near = nd.binary_dilation(np.isin(lab, good), iterations=2); p = p.copy(); p[..., 3] = np.where(near, p[..., 3], 0); return p
def trim(p):
    ys, xs = np.where(p[..., 3] > 16); return p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def save(p, name, size, square):
    im = Image.fromarray(p); k = min(1, size / max(im.size)); pre = np.asarray(im).astype(np.float32); pre[..., :3] *= pre[..., 3:] / 255; w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    small = np.dstack([np.asarray(Image.fromarray(pre[..., c]).resize((w, h), Image.LANCZOS)) for c in range(4)]); a = np.clip(small[..., 3:], 0, 255); small[..., :3] = np.where(a > 0.5, small[..., :3] * 255 / np.maximum(a, 0.5), 0); im = Image.fromarray(np.clip(np.dstack([small[..., :3], a]), 0, 255).astype(np.uint8))
    if square: side = max(im.size); q = Image.new('RGBA', (side, side)); q.paste(im, ((side - im.width) // 2, (side - im.height) // 2)); im = q
    f = OUT / f'{name}.webp'; im.save(f, quality=88, method=6, exact=False); print(f'{name:20} {im.width}x{im.height} {f.stat().st_size / 1024:.0f} kB')
def nine(p, name):
    """A plate as a square of nine parts (120 px, corners of 26, twice as fine): corners as painted, sides and face from the middle."""
    im = Image.fromarray(p); w, h = im.size; c = round(h * 0.3); S, C = 240, 52; q = Image.new('RGBA', (S, S)); xs = [(0, c), (round(w * 0.42), round(w * 0.58)), (w - c, w)]; ys = [(0, c), (round(h * 0.44), round(h * 0.56)), (h - c, h)]; to = [(0, C), (C, S - C), (S - C, S)]
    for i in range(3):
        for j in range(3): q.paste(im.crop((xs[i][0], ys[j][0], xs[i][1], ys[j][1])).resize((to[i][1] - to[i][0], to[j][1] - to[j][0]), Image.LANCZOS), (to[i][0], to[j][0]))
    f = OUT / f'plate-{name}.webp'; q.save(f, quality=90, method=6); print(f'plate-{name:14} {f.stat().st_size / 1024:.0f} kB')
ids = sys.argv[1:] or list(SHEETS)
for i in ids:
    src = next((q for q in (ROOT / 'art-sheets/painted').glob(f'{i}.*') if q.suffix in ('.png', '.jpg')), None); c = SHEETS[i]
    if not src: print('-', i, 'not painted yet'); continue
    a = np.asarray(Image.open(src).convert('RGB'))
    if not c: im = Image.open(src).convert('RGB'); im.thumbnail((512, 1024), Image.LANCZOS); im.save(OUT / f'{i}.webp', quality=86, method=6); print(i, im.size); continue
    p = key(a, c.get('green', False))
    if 'grid' not in c: save(trim(biggest(p, 0.004)), i, c['size'], False); continue
    # Cells by the empty lanes between the things, not by even thirds: painters drift.
    cols, rows = c['grid']; solid = p[..., 3] > 60
    def lanes(line, n):
        L = len(line); cuts = [0]
        for k in range(1, n):
            m = round(L * k / n); w = round(L / n * 0.28); seg = nd.uniform_filter1d(line[m - w:m + w].astype(np.float32), 9); lo = np.where(seg <= seg.min() + 1e-6)[0]; cuts.append(m - w + int(lo[len(lo) // 2]))
        return cuts + [L]
    ys = lanes(solid.sum(1), rows)
    for r in range(rows):
        band = solid[ys[r]:ys[r + 1]]; xs = lanes(band.sum(0), cols)
        for q in range(cols):
            n = r * cols + q
            if n < len(c['names']) and c['names'][n] and c.get('nine'): nine(trim(biggest(p[ys[r]:ys[r + 1], xs[q]:xs[q + 1]])), c['names'][n])
            elif n < len(c['names']) and c['names'][n]: save(trim(biggest(p[ys[r]:ys[r + 1], xs[q]:xs[q + 1]])), c['names'][n], c['size'], c['names'][n].split('-')[0] in ('relic', 'decree', 'icon', 'face', 'ending', 'petition'))
if 'plates' in ids and (OUT / 'plate-cobalt.webp').exists():
    # The dark plate must stand out from dark walls: the gold frame of the blue one, its face turned to nearly black iron.
    q = np.asarray(Image.open(OUT / 'plate-cobalt.webp').convert('RGBA')).astype(np.float32); r, g, b = q[..., 0], q[..., 1], q[..., 2]; m = np.clip((b - r) / 30, 0, 1)[..., None]; lum = (0.3 * r + 0.6 * g + 0.1 * b)[..., None] / 62
    q[..., :3] = q[..., :3] * (1 - m) + np.array([36, 26, 23]) * np.clip(lum, 0.5, 1.7) * m; Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).save(OUT / 'plate-iron.webp', quality=90, method=6)
if 'gems' in ids and (OUT / 'gem-lit.webp').exists():
    # A lit stone must not drown in the gold ring: towards a pale flame.
    q = np.asarray(Image.open(OUT / 'gem-lit.webp').convert('RGBA')).astype(np.float32); q[..., :3] = q[..., :3] * 0.62 + np.array([255, 250, 205]) * 0.42; Image.fromarray(np.clip(q, 0, 255).astype(np.uint8)).save(OUT / 'gem-lit.webp', quality=90, method=6)
names = sorted(f.stem for f in OUT.glob('*.webp')); (ROOT / 'src/painted.json').write_text(json.dumps(names), encoding='utf8'); print(len(names), 'pictures listed in src/painted.json')
