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
b = cut('cover-clash.jpg', 1920, 800, (0, 130, 2688, 130 + 1120)); sign(b, 620, 26, 26); b.save(OUT / 'banner-1920x800.jpg', quality=92, subsampling=0)
# background: the hall of the game, dark and soft, so that the text column in the middle stays the brightest thing
g = Image.open(ROOT / 'promotion/screenshots/1-ruling-wide-clean.png').convert('RGB').filter(ImageFilter.GaussianBlur(3)); g = ImageEnhance.Brightness(ImageEnhance.Color(g).enhance(0.9)).enhance(0.42)
v = Image.new('L', (1, 1080)); [v.putpixel((0, y), round(150 * max(0, (y - 620) / 460))) for y in range(1080)]; g.paste((19, 13, 15), (0, 0), v.resize((1920, 1080))); g.save(OUT / 'background-1920x1080.jpg', quality=88)
