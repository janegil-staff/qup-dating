# design/app-icons.py — draws the app icon, Android adaptive icon layers and splash image, from the favicon design.
# python3 design/app-icons.py  (needs: pip install cairosvg pillow). Writes into apps/mobile/assets.
import io, os
import cairosvg
from PIL import Image

HEART = "M24 41 C9 30 3 22 3 13.5 3 7.2 8 2.5 14 2.5c4.2 0 7.7 2.3 10 5.8 2.3-3.5 5.8-5.8 10-5.8 6 0 11 4.7 11 11 0 8.5-6 16.5-21 27.5Z"
OUT = os.path.join(os.path.dirname(__file__), "..", "apps", "mobile", "assets")

DEFS = '''<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5c8a"/><stop offset="0.55" stop-color="#ec1c5c"/><stop offset="1" stop-color="#a80e3d"/></linearGradient>
<radialGradient id="s" cx="0.25" cy="0.15" r="0.75"><stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>'''

def mark(cx, cy, w, color="#fff"):
    """The heart with its sparkle, w wide, centred on (cx, cy), in a 64x64 view."""
    k = w / 48  # the heart path is 48 wide, 44 tall
    heart = f'<g transform="translate({cx - 24 * k} {cy - 22 * k}) scale({k})"><path d="{HEART}" fill="{color}"/></g>'
    # sparkle up and to the right of the heart, scaled with it
    sx, sy, r = cx + 23 * k, cy - 20 * k, 6 * k
    star = (f'<path d="M{sx} {sy - r} L{sx + r * 0.27} {sy - r * 0.27} L{sx + r} {sy} L{sx + r * 0.27} {sy + r * 0.27} L{sx} {sy + r} '
            f'L{sx - r * 0.27} {sy + r * 0.27} L{sx - r} {sy} L{sx - r * 0.27} {sy - r * 0.27} Z" fill="{color}" opacity="0.95"/>'
            f'<circle cx="{sx - 6.5 * k}" cy="{sy - 7 * k}" r="{1.6 * k}" fill="{color}" opacity="0.8"/>')
    return heart + star

def svg(body, size):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">{DEFS}{body}</svg>'

def save(body, size, name, rgb=False):
    png = cairosvg.svg2png(bytestring=svg(body, size).encode(), output_width=size, output_height=size)
    img = Image.open(io.BytesIO(png))
    (img.convert("RGB") if rgb else img.convert("RGBA")).save(os.path.join(OUT, name))

full = '<rect width="64" height="64" fill="url(#g)"/><rect width="64" height="64" fill="url(#s)"/>'
tile = '<rect width="64" height="64" rx="15" fill="url(#g)"/><rect width="64" height="64" rx="15" fill="url(#s)"/>'

# iOS/App Store: a full square without transparency, the system rounds the corners
save(full + mark(30, 33.5, 31), 1024, "icon.png", rgb=True)
# Android adaptive icon: background and foreground layers; the mark stays inside the safe zone (middle ~60%)
save(full, 1024, "adaptive-icon-background.png", rgb=True)
save(mark(30.5, 33, 22), 1024, "adaptive-icon-foreground.png")
save(mark(30.5, 33, 22, "#000"), 1024, "adaptive-icon-monochrome.png")  # Android 13 themed icons use only the shape
# Splash: the rounded tile, shown centred on the plum background
save(tile + mark(30, 33.5, 31), 512, "splash-icon.png")
print("written to", os.path.abspath(OUT))
