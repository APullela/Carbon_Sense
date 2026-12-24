"""Makes the site's title letters from Archivo, a wide, sturdy sans that stays easy to read from far away.
It writes one small web font with only the letters a title can need, and the same outlines as numbers, which the 3D ride thickens.
Needs: pip install fonttools brotli skia-pathops. Run: python tools/make-glyphs.py"""
import json
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.subset import Options, Subsetter
from fontTools.varLib.instancer import instantiateVariableFont

SRC = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'
WEB = 'apps/web/src/app/archivo-title.woff2'
# Every letter and number, so a new title can never miss one.
TEXT = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,?-’'

font = instantiateVariableFont(TTFont(SRC), {'wght': 800, 'wdth': 112})
unit = 1000 / font['head'].unitsPerEm
cmap = font.getBestCmap()
chars = sorted(set(TEXT.replace(' ', '')))
removeOverlaps(font, [cmap[ord(c)] for c in chars])
glyphs = font.getGlyphSet()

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
    out[c] = {'ha': round(glyphs[cmap[ord(c)]].width * unit), 'o': ' '.join(o)}
hhea = font['hhea']
json.dump(
    {'glyphs': out, 'resolution': 1000, 'boundingBox': {'yMin': -260, 'yMax': 1000}, 'underlineThickness': 50, 'familyName': 'Archivo'},
    open('apps/web/src/ride/glyphs.json', 'w'),
    separators=(',', ':'),
)
print(len(out), 'letters. ascent', hhea.ascent * unit, 'descent', hhea.descent * unit, 'gap', hhea.lineGap * unit)

web = instantiateVariableFont(TTFont(SRC), {'wght': 800, 'wdth': 112})
opts = Options()
opts.layout_features = ['kern', 'liga', 'mark']
cut = Subsetter(opts)
cut.populate(unicodes=[*range(32, 127), 0x2019, 0x201C, 0x201D, 0x2082])
cut.subset(web)
web.flavor = 'woff2'
web.save(WEB)

