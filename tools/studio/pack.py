"""Turns the photos into small WebP files for the site. Run: python pack.py PHOTOS ../../apps/web/public/things"""
import os
import sys

from PIL import Image, ImageChops, ImageFilter

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith("-shadow.png"):
        continue
    n = f[: -len("-shadow.png")]
    if not os.path.exists(os.path.join(src, n + ".png")):
        continue
    a = Image.open(os.path.join(src, n + ".png")).convert("RGBA")
    s = Image.open(os.path.join(src, f)).convert("RGBA")
    # Around each object lies a faint gray from all sides. It looked like a halo, so only the lamp's own shadow stays.
    soft = [max(0.0, min(1.0, (v - 34) / 76)) for v in range(256)]
    k = s.getchannel("A").point([int(v * 0.92 * t * t * (3 - 2 * t)) for v, t in enumerate(soft)])
    w, h = k.size
    e = max(4, w // 40)
    edge = Image.new("L", (w, h), 0)
    edge.paste(255, (e, e, w - e, h - e))
    k = ImageChops.multiply(k, edge.filter(ImageFilter.GaussianBlur(e / 2)))
    dark = Image.new("RGBA", (w, h), (20, 16, 8, 0))
    dark.putalpha(k)
    a.save(os.path.join(out, n + ".webp"), quality=86, method=6)
    dark.save(os.path.join(out, n + "-shadow.webp"), quality=50, alpha_quality=60, method=6)
    if n in ("wheel", "arm", "lever"):
        # Something that turns needs a shadow that turns inside a fixed offset.
        t = Image.new("RGBA", (w, h), (20, 16, 8, 0))
        t.putalpha(a.getchannel("A").filter(ImageFilter.GaussianBlur(w / 300)).point(lambda v: int(v * 0.42)))
        t.resize((w // 2, h // 2), 1).save(os.path.join(out, n + "-dark.webp"), quality=50, alpha_quality=60, method=6)
        os.remove(os.path.join(out, n + "-shadow.webp"))
print(sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, "KB in", len(os.listdir(out)), "files")
