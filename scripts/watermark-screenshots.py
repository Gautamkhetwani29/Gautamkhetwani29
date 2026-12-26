"""Tile "gautamkhetwani.com" diagonally across proof screenshots.

    python scripts/watermark-screenshots.py OUT_DIR image.jpg [image.jpg ...]

Give it clean originals: running it on a marked image marks it twice.
The mark is dark on light areas and light on dark ones, faint enough to
read the figures through, and repeated so it can't simply be cropped off.
"""
import os
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

TEXT = "gautamkhetwani.com"
ANGLE = 24
ON_LIGHT, ON_DARK = 0.115, 0.17  # opacity
FONT = "C:/Windows/Fonts/seguisb.ttf"


def mark(src, out):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    font = ImageFont.truetype(FONT, round(w * 0.026))
    tw = font.getlength(TEXT)
    step_x, step_y = round(tw * 1.6), round(w * 0.135)

    side = int((w * w + h * h) ** 0.5) + 2 * step_x
    tile = Image.new("L", (side, side), 0)
    d = ImageDraw.Draw(tile)
    for row, y in enumerate(range(0, side, step_y)):
        for x in range(-step_x + (row % 2) * step_x // 2, side, step_x):
            d.text((x, y), TEXT, font=font, fill=255)
    tile = tile.rotate(ANGLE, resample=Image.BICUBIC)
    left, top = (side - w) // 2, (side - h) // 2
    text = tile.crop((left, top, left + w, top + h))

    light = im.convert("L").filter(ImageFilter.GaussianBlur(w * 0.006)).point(lambda v: 255 if v > 120 else 0)
    dark_ink = ImageChops.multiply(text, light).point(lambda v: round(v * ON_LIGHT))
    light_ink = ImageChops.multiply(text, ImageChops.invert(light)).point(lambda v: round(v * ON_DARK))
    im.paste((10, 40, 25), mask=dark_ink)
    im.paste((255, 255, 255), mask=light_ink)
    im.save(out, "JPEG", quality=88, optimize=True, progressive=True)


if __name__ == "__main__":
    out_dir, *files = sys.argv[1:]
    os.makedirs(out_dir, exist_ok=True)
    for f in files:
        out = os.path.join(out_dir, os.path.basename(f))
        if os.path.abspath(out) == os.path.abspath(f):
            sys.exit("OUT_DIR must not be the folder the originals are in")
        mark(f, out)
        print(f"{os.path.basename(f)}: {os.path.getsize(f)//1024} -> {os.path.getsize(out)//1024} KB")
