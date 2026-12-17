# design/favicon.py — draws the favicon set (python3 design/favicon.py, needs: pip install cairosvg pillow).
# Writes to the current folder; copy favicon.ico, icon.svg, apple-icon.png to apps/web/src/app and icon-*.png to apps/web/public/icons.
import cairosvg, io
from PIL import Image

HEART = "M24 41 C9 30 3 22 3 13.5 3 7.2 8 2.5 14 2.5c4.2 0 7.7 2.3 10 5.8 2.3-3.5 5.8-5.8 10-5.8 6 0 11 4.7 11 11 0 8.5-6 16.5-21 27.5Z"

def svg(rounded=True, sparkle=True, size=64):
    tile = '<rect width="64" height="64" rx="15" fill="url(#g)"/>' if rounded else '<rect width="64" height="64" fill="url(#g)"/>'
    shine = '<rect width="64" height="64" rx="15" fill="url(#s)"/>' if rounded else '<rect width="64" height="64" fill="url(#s)"/>'
    # heart: 48x44 path, scaled to ~38 wide, centred a little low so it looks centred
    # without the sparkle (16 px) the heart gets more of the tile
    heart = (f'<g transform="translate(12.5 15) scale(0.81)"><path d="{HEART}" fill="#fff"/></g>' if sparkle
             else f'<g transform="translate(8.5 10.5) scale(0.98)"><path d="{HEART}" fill="#fff"/></g>')
    star = ('<path d="M50 9 L51.6 13.4 L56 15 L51.6 16.6 L50 21 L48.4 16.6 L44 15 L48.4 13.4 Z" fill="#fff" opacity="0.95"/>'
            '<circle cx="43.5" cy="8" r="1.6" fill="#fff" opacity="0.8"/>') if sparkle else ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5c8a"/><stop offset="0.55" stop-color="#ec1c5c"/><stop offset="1" stop-color="#a80e3d"/></linearGradient>
<radialGradient id="s" cx="0.25" cy="0.15" r="0.75"><stop offset="0" stop-color="#fff" stop-opacity="0.28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>
{tile}{shine}{heart}{star}
</svg>'''

def png(svgtext, px):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svgtext.encode(), output_width=px, output_height=px))).convert("RGBA")

open("icon.svg","w").write(svg() + "\n")
# favicon.ico: 16 without sparkle, 32 and 48 with
imgs = [png(svg(sparkle=False),16), png(svg(),32), png(svg(),48)]
imgs[2].save("favicon.ico", sizes=[(16,16),(32,32),(48,48)], append_images=imgs[:2])
# Apple touch icon: full square, iOS rounds the corners itself
png(svg(rounded=False),180).convert("RGB").save("apple-icon.png")
png(svg(),192).save("icon-192.png"); png(svg(),512).save("icon-512.png")
# maskable (Android adaptive): full bleed, heart inside the safe zone
png(svg(rounded=False),512).save("icon-maskable-512.png")

# preview: sizes on light and dark tab bars
prev = Image.new("RGB",(760,330),"#ffffff")
dark = Image.new("RGB",(760,165),"#202124"); prev.paste(dark,(0,165))
x=20
for px in [16,32,48,96,180]:
    im = png(svg(sparkle=px>16, rounded=px!=180), px)
    for y0 in (20,185):
        prev.paste(im,(x,y0+(130-px)//2),im)
    x += px+40
prev.save("preview.png")
print("ok")
