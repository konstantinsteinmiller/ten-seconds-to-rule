"""python scripts/promo/itch.py: cover (630x500), banner and background of the itch.io page, into promotion/itch."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
ROOT = Path(__file__).resolve().parents[2]; P = ROOT / 'art-sheets/painted'; OUT = ROOT / 'promotion/itch'; OUT.mkdir(parents=True, exist_ok=True)
logo = Image.open(ROOT / 'public/images/ui/logo.webp').convert('RGBA'); logo = logo.crop(logo.getbbox())
def sign(im, w, x, y, dark=1.15):
    m = logo.resize((w, round(w * logo.height / logo.width)), Image.LANCZOS); a = Image.new('L', im.size, 0); a.paste(m.getchannel('A'), (x, y)); im.paste((14, 8, 12), (0, 0), a.filter(ImageFilter.GaussianBlur(im.width * 0.014)).point(lambda v: min(200, round(v * dark)))); im.paste(m, (x, y), m)
def cut(name, w, h, box): im = Image.open(P / name).convert('RGB'); return im.resize((w, h), Image.LANCZOS, box=box)
# cover: the main scene, 5:4 and twice the recommended size
c = cut('cover-mine.jpg', 1260, 1000, (330, 0, 330 + 1512 * 1.26, 1512)); sign(c, 690, 550, 612); c.save(OUT / 'cover-1260x1000.png', optimize=True)
# banner: the clash, the title over the empty hall at the left
b = cut('cover-clash.jpg', 1920, 680, (0, 120, 2688, 120 + 952)); sign(b, 560, 30, 18); b.save(OUT / 'banner-1920x680.jpg', quality=92, subsampling=0)
# background: the hall of the game, dark and soft, so that the text column in the middle stays the brightest thing
g = Image.open(ROOT / 'promotion/screenshots/1-ruling-wide-clean.png').convert('RGB').filter(ImageFilter.GaussianBlur(3)); g = ImageEnhance.Brightness(ImageEnhance.Color(g).enhance(0.9)).enhance(0.42)
W, H = 2560, 1440; g = g.resize((W, H), Image.LANCZOS)  # wide enough for big screens; the edges melt into the page's own colour
edge = Image.new('L', (W, 1)); [edge.putpixel((x, 0), round(255 * max(0, 1 - min(x, W - 1 - x) / 220))) for x in range(W)]
foot = Image.new('L', (1, H)); [foot.putpixel((0, y), round(255 * max(0, (y - H * 0.6) / (H * 0.4)))) for y in range(H)]
for m in (edge, foot): g.paste((19, 13, 15), (0, 0), m.resize((W, H)))
g.save(OUT / 'background-2560x1440.jpg', quality=86)
