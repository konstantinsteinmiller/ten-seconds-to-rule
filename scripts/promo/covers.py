"""python scripts/promo/covers.py [--only mine] [--sheet out.jpg]: store covers in every size from the paintings in art-sheets/painted.
The best scenario goes to promotion/, the others to promotion/challengers/<name>/. The logo sits at the bottom right: never top left (CrazyGames puts its badges there), never on a face."""
import sys
from pathlib import Path
from PIL import Image, ImageFilter
ROOT = Path(__file__).resolve().parents[2]; PAINTED = ROOT / 'art-sheets/painted'; OUT = ROOT / 'promotion'
args = sys.argv[1:]; opt = lambda n, d='': args[args.index('--' + n) + 1] if '--' + n in args else d
BEST = 'mine'
# size: (which painting, formats, clean too?)
SIZES = {(1920, 1080): ('wide', 'jpg webp', True), (1080, 1920): ('tall', 'jpg', True), (800, 1200): ('book', 'webp', True), (800, 800): ('square', 'jpg webp', True),
         (1360, 850): ('wide', 'jpg', False), (800, 450): ('wide', 'webp', False), (400, 225): ('wide', 'jpg', False), (512, 384): ('wide', 'jpg', False), (512, 340): ('wide', 'jpg', False),
         (512, 512): ('square', 'jpg', False), (628, 628): ('square', 'jpg', False)}
# Where the middle of the crop lies (0..1), per scenario and painting; a shape without a painting of its own is left out.
FOCUS = {'mine': {'wide': (0.5, 0.42), 'tall': (0.5, 0.45), 'square': (0.5, 0.5)}, 'clash': {'wide': (0.52, 0.5), 'tall': (0.5, 0.5), 'square': (0.5, 0.5)},
         'tomato': {'wide': (0.5, 0.3), 'tall': (0.5, 0.45), 'square': (0.5, 0.5)}, 'crown': {'wide': (0.5, 0.5), 'tall': (0.5, 0.5), 'square': (0.5, 0.5)}}
# 2:3 is cut out of the upright painting, a little lower, with a smaller logo: the face must stay free.
for name, y in (('mine', 0.5), ('clash', 0.54), ('tomato', 0.5), ('crown', 0.5)): FOCUS[name]['book'] = (0.5, y)
# Logo: share of the width, right edge and bottom edge (share of the width / height).
LOGO = {'wide': (0.45, 0.985, 0.975), 'square': (0.62, 0.98, 0.98), 'tall': (0.86, 0.93, 0.965), 'book': (0.66, 0.97, 0.975)}
logo = Image.open(ROOT / 'public/images/ui/logo.webp').convert('RGBA'); logo = logo.crop(logo.getbbox())

def crop(im, w, h, f):
    W, H = im.size; k = min(W / w, H / h); cw, ch = w * k, h * k; x = min(max(W * f[0] - cw / 2, 0), W - cw); y = min(max(H * f[1] - ch / 2, 0), H - ch)
    return im.resize((w, h), Image.LANCZOS, box=(x, y, x + cw, y + ch))

def sign(im, shape):
    w, h = im.size; share, right, low = LOGO[shape]; lw = round(w * share); mark = logo.resize((lw, round(lw * logo.height / logo.width)), Image.LANCZOS); x = round(w * right - lw); y = round(h * low - mark.height)
    # a soft dark bed under it, so that it stands on any painting
    a = Image.new('L', im.size, 0); a.paste(mark.getchannel('A'), (x, y)); bed = a.filter(ImageFilter.GaussianBlur(w * 0.018)).point(lambda v: min(200, round(v * 1.15)))
    im = im.copy(); im.paste((14, 8, 12), (0, 0), bed); im.paste(mark, (x, y), mark); return im

def save(im, path, ext):
    path.parent.mkdir(parents=True, exist_ok=True); small = im.width <= 628
    if ext == 'jpg': im.save(path.with_suffix('.jpg'), quality=93 if small else 91, subsampling=0, optimize=True, progressive=True)
    else: im.save(path.with_suffix('.webp'), quality=90, method=6)

names = [n for n in FOCUS if not opt('only') or n in opt('only').split(',')]; sheet = []
for name in names:
    folder = OUT if name == BEST else OUT / 'challengers' / name
    for (w, h), (shape, kinds, clean) in SIZES.items():
        src = PAINTED / (f'cover-{name}.jpg' if shape == 'wide' else f"cover-{name}-{'tall' if shape == 'book' else shape}.jpg"); real = src.exists()
        if not real: print(f'- {name} {w}x{h}: no {shape} painting, left out'); continue
        im = crop(Image.open(src).convert('RGB'), w, h, FOCUS[name][shape]); signed = sign(im, shape)
        for ext in kinds.split():
            save(signed, folder / f'{w}x{h}-logo.x', ext)
            if clean: save(im, folder / f'{w}x{h}.x', ext)
        sheet.append((name, signed))
if opt('sheet'):
    rows = {n: [s for m, s in sheet if m == n] for n in names}; T = 300; page = Image.new('RGB', (max(sum(round(s.width * T / s.height) + 8 for s in r) for r in rows.values()), (T + 8) * len(rows)), (24, 24, 28))
    for j, r in enumerate(rows.values()):
        x = 0
        for s in r: t = s.resize((round(s.width * T / s.height), T), Image.LANCZOS); page.paste(t, (x, j * (T + 8))); x += t.width + 8
    page.save(opt('sheet'), quality=92)
