"""Cuts the big letters out of Tilt Warp, a font drawn after hand-made shop signs, as outlines the 3D ride can thicken.
It also finds the middle line of every stroke and puts a light bulb on it every so often, like the letters at a fair.
Needs: pip install fonttools brotli skia-pathops pillow. Run: python tools/make-glyphs.py"""
import json, os, tempfile
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib.removeOverlaps import removeOverlaps
from PIL import Image, ImageDraw, ImageFont

SRC = 'node_modules/@fontsource/tilt-warp/files/tilt-warp-latin-400-normal.woff2'
TEXT = 'Your code has a meter Right now Wasted Clean hours At home Proved How it works Give back'
EVERY = 118  # thousandths of the letter size between two bulbs

font = TTFont(SRC)
unit = 1000 / font['head'].unitsPerEm
cmap = font.getBestCmap()
chars = sorted(set(TEXT.replace(' ', '')))
removeOverlaps(font, [cmap[ord(c)] for c in chars])
glyphs = font.getGlyphSet()
font.flavor = None
ttf = os.path.join(tempfile.mkdtemp(), 'word.ttf')
font.save(ttf)

PX = 200  # dots for one letter size
pen_font = ImageFont.truetype(ttf, PX)


def middle(px, w, h):
    """Zhang and Suen's thinning: peel the edge away until one dot of every stroke is left."""
    on = {(x, y) for y in range(h) for x in range(w) if px[x, y] > 127}
    ring = [(0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1)]
    while True:
        gone = 0
        for step in (0, 1):
            drop = []
            for x, y in on:
                p = [(x + a, y + b) in on for a, b in ring]
                n = sum(p)
                if n < 2 or n > 6 or sum(not p[i] and p[(i + 1) % 8] for i in range(8)) != 1:
                    continue
                if step == 0 and (p[0] and p[2] and p[4] or p[2] and p[4] and p[6]):
                    continue
                if step == 1 and (p[0] and p[2] and p[6] or p[0] and p[4] and p[6]):
                    continue
                drop.append((x, y))
            on.difference_update(drop)
            gone += len(drop)
        if not gone:
            return on, ring


def bulbs(ch):
    size = PX * 2
    im = Image.new('L', (size, size))
    ImageDraw.Draw(im).text((PX // 2, PX * 1.4), ch, 255, pen_font, anchor='ls')
    px = im.load()
    line, ring = middle(px, size, size)
    if not line:
        return []

    def deep(x, y):  # how far this dot is from the letter's edge
        r = 1
        while all(0 <= x + a * r < size and 0 <= y + b * r < size and px[x + a * r, y + b * r] > 127 for a, b in ring):
            r += 1
        return r

    usual = sorted(deep(*p) for p in line)[len(line) // 2]
    line = {p for p in line if deep(*p) > usual * 0.7}  # the little whiskers in the corners go
    out, left, gap = [], set(line), EVERY * PX / 1000
    while left:
        ends = [p for p in left if sum((p[0] + a, p[1] + b) in left for a, b in ring) == 1]
        todo = [min(ends or left, key=lambda p: (-p[1], p[0]))]
        while todo:
            x, y = p = todo.pop(0)
            if p not in left:
                continue
            left.discard(p)
            if all((x - a) ** 2 + (y - b) ** 2 >= gap * gap for a, b in out):
                out.append(p)
            todo += [(x + a, y + b) for a, b in ring if (x + a, y + b) in left]
    if ch == 't':  # its arms are too short for the thinning to find
        rows = [[x for x in range(size) if px[x, y] > 127] for y in range(size)]
        wide = max(len(r) for r in rows)
        bar = [y for y, r in enumerate(rows) if len(r) > wide - 3 and y < PX * 1.2]
        y, r = sum(bar) // len(bar), rows[bar[len(bar) // 2]]
        out = [p for p in out if abs(p[1] - y) > gap * 0.6] + [(r[0] + gap * 0.5, y), ((r[0] + r[-1]) / 2, y), (r[-1] - gap * 0.5, y)]
    return [round(v) for x, y in out for v in ((x - PX / 2) * 1000 / PX, (PX * 1.4 - y) * 1000 / PX)]


out = {}
for c in chars:
    pen = DecomposingRecordingPen(glyphs)
    glyphs[cmap[ord(c)]].draw(pen)
    o = []
    r = lambda p: f'{round(p[0] * unit)} {round(p[1] * unit)}'
    for op, pts in pen.value:
        if op == 'moveTo':
            o.append(f'm {r(pts[0])}')
        elif op == 'lineTo':
            o.append(f'l {r(pts[0])}')
        elif op == 'qCurveTo':
            for i in range(len(pts) - 1):
                a = pts[i]
                b = pts[-1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                o.append(f'q {r(b)} {r(a)}')
        elif op == 'curveTo':
            o.append(f'b {r(pts[2])} {r(pts[0])} {r(pts[1])}')
    out[c] = {'ha': round(glyphs[cmap[ord(c)]].width * unit), 'o': ' '.join(o), 'b': bulbs(c)}
hhea = font['hhea']
json.dump(
    {'glyphs': out, 'resolution': 1000, 'boundingBox': {'yMin': -260, 'yMax': 1000}, 'underlineThickness': 50, 'familyName': 'Tilt Warp'},
    open('apps/web/src/ride/glyphs.json', 'w'),
    separators=(',', ':'),
)
print(len(out), 'letters,', sum(len(g['b']) // 2 for g in out.values()), 'bulbs. ascent', hhea.ascent * unit, 'descent', hhea.descent * unit, 'gap', hhea.lineGap * unit)
