"""Cuts the big letters out of Climate Crisis at five years, as outlines the 3D ride can thicken.
Needs: pip install fonttools brotli skia-pathops. Run: python tools/make-glyphs.py"""
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib.removeOverlaps import removeOverlaps
SRC = 'node_modules/@fontsource-variable/climate-crisis/files/climate-crisis-latin-year-normal.woff2'
WORDS = {1979: 'Carbon Sense Right now Wasted Clean hours At home Proved Give back', 1992: 'Wasted', 2003: 'Wasted', 2014: 'Wasted', 2024: 'Wasted'}
out = {}
for year, text in WORDS.items():
    f = instantiateVariableFont(TTFont(SRC), {'YEAR': year}); cmap = f.getBestCmap(); chars = sorted(set(text.replace(' ', '')))
    removeOverlaps(f, [cmap[ord(c)] for c in chars]); gs = f.getGlyphSet(); glyphs = {}
    for c in chars:
        pen = DecomposingRecordingPen(gs); gs[cmap[ord(c)]].draw(pen); o = []; r = lambda p: f'{round(p[0])} {round(p[1])}'
        for op, pts in pen.value:
            if op == 'moveTo': first = pts[0]; o.append(f'm {r(pts[0])}')
            elif op == 'lineTo': o.append(f'l {r(pts[0])}')
            elif op == 'qCurveTo':
                if pts[-1] is None: raise SystemExit('curve with no point on it')
                for i in range(len(pts) - 1):
                    a = pts[i]; b = pts[-1] if i == len(pts) - 2 else ((pts[i][0] + pts[i+1][0]) / 2, (pts[i][1] + pts[i+1][1]) / 2)
                    o.append(f'q {r(b)} {r(a)}')
        glyphs[c] = {'ha': gs[cmap[ord(c)]].width, 'o': ' '.join(o)}
    out[year] = {'glyphs': glyphs, 'resolution': 1000, 'boundingBox': {'yMin': -260, 'yMax': 1070}, 'underlineThickness': 50, 'familyName': 'Climate Crisis'}
json.dump(out, open('apps/web/src/ride/glyphs.json', 'w'), separators=(',', ':'))
print({y: len(v['glyphs']) for y, v in out.items()})
