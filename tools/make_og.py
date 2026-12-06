"""Generate the Open Graph card used by site/index.html (1200x630 PNG).

Run manually when the headline numbers change:

    python tools/make_og.py

Requires Pillow (not needed by tools/build_site.py).  The output is committed
as site/assets/og/og.png so the site build stays dependency-free.
"""
import json
import os
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
META_JS = os.path.join(SITE, "assets", "data", "meta.js")
OUT_DIR = os.path.join(SITE, "assets", "og")
OUT = os.path.join(OUT_DIR, "og.png")

W, H = 1200, 630
BG = "#17150f"
INK = "#f2ede3"
INK2 = "#bbb4a6"
INK3 = "#8f887a"
LINE = "#33302a"
ACCENT = "#c93150"

FONT_BOLD = r"C:\Windows\Fonts\yugothb.ttc"
FONT_MED = r"C:\Windows\Fonts\YuGothM.ttc"


def load_meta():
    with open(META_JS, encoding="utf-8") as fh:
        text = fh.read()
    m = re.search(r"window\.KZ\.meta\s*=\s*(\{.*\});\s*$", text, re.S)
    if not m:
        raise SystemExit("cannot read meta.js")
    return json.loads(m.group(1))


def font(path, size):
    return ImageFont.truetype(path, size)


def main():
    meta = load_meta()
    counts = meta.get("counts", {})
    streams = counts.get("streams", 0)
    hours = counts.get("hours", 0)
    partners = counts.get("partners", 0)
    songs = counts.get("songTitles", 0)

    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # top accent rule
    d.rectangle([0, 0, W, 6], fill=ACCENT)

    # wordmark
    d.text((72, 96), "葛葉", font=font(FONT_BOLD, 168), fill=INK)
    d.text((76, 292), "データアーカイブ", font=font(FONT_BOLD, 54), fill=INK)
    d.text((76, 360), "2018 — 2026", font=font(FONT_MED, 40), fill=INK2)

    # divider
    d.rectangle([76, 434, W - 76, 435], fill=LINE)

    # stats — measure each value so wide numbers never collide
    stats = [
        ("配信記録", "{:,}".format(streams)),
        ("合計時間", "{:,} 時間".format(hours)),
        ("コラボ相手", "{:,} 人".format(partners)),
        ("楽曲", "{:,} 曲".format(songs)),
    ]
    f_val = font(FONT_BOLD, 40)
    f_lab = font(FONT_MED, 22)
    widths = [d.textlength(v, font=f_val) for _, v in stats]
    right = W - 76
    gap = (right - 76 - sum(widths)) / (len(stats) - 1)
    x = 76
    for (label, value), w in zip(stats, widths):
        d.text((x, 472), value, font=f_val, fill=INK)
        d.text((x, 530), label, font=f_lab, fill=INK3)
        x += w + gap

    # footer
    d.text((76, 578), "kzhrepo.vercel.app", font=font(FONT_MED, 22), fill=INK3)
    note = "非公式アーカイブ"
    f = font(FONT_MED, 22)
    tw = d.textlength(note, font=f)
    d.text((W - 76 - tw, 578), note, font=f, fill=INK3)

    os.makedirs(OUT_DIR, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print("wrote {} ({:.0f} KB)".format(OUT, os.path.getsize(OUT) / 1024))


if __name__ == "__main__":
    main()
