"""Everything that gets photographed. Run: python things.py OUT [names]"""
import math
import sys
import time

from studio import *

T = 2 * math.pi


def paints():
    """Matte paint in five colors, the same ones as on the page. Nothing shines."""
    global red, white, chrome, pink, ink, green, bulb, steel, dark, rubber, yellow
    red = mat("red", BRICK, 0.9)
    white = mat("white", "#F1F2ED", 0.9)
    chrome = steel = mat("gray", "#B9C0C0", 0.8)
    pink = yellow = mat("yellow", YELLOW, 0.9)
    ink = dark = rubber = mat("ink", INK, 0.85)
    green = mat("green", GREEN, 0.9)
    bulb = mat("bulb", "#FFFDF4", 0.8)


def wheel():
    ring(3.0, 0.13, (0, 0, 0.52), red)
    ring(3.0, 0.075, (0, 0, 0.2), red)
    ring(2.08, 0.06, (0, 0, 0.42), white)
    ring(1.2, 0.075, (0, 0, 0.46), red)
    for i in range(8):
        a = T * i / 8
        c, s = math.cos(a), math.sin(a)
        cap((0.4 * c, 0.4 * s, 0.44), (3 * c, 3 * s, 0.5), 0.056, chrome, False)
        ball(0.15, (3 * c, 3 * s, 0.56), chrome)
        b = a + T / 16
        for k in range(3):
            q = a + T / 8 * (k + 1) / 4
            ball(0.068, (3 * math.cos(q), 3 * math.sin(q), 0.65), white)
        m = (2.08 * math.cos(b), 2.08 * math.sin(b), 0.42)
        for e in (a, a + T / 8):
            cap((3 * math.cos(e), 3 * math.sin(e), 0.46), m, 0.036, white, False)


def hub():
    disk(0.66, 0.46, (0, 0, 0.3), red, 0.11)
    disk(0.45, 0.1, (0, 0, 0.76), white, 0.05)


def stand():
    for s in (-1, 1):
        cap((0, 0, 0.16), (s * 1.75, -3.95, 0.16), 0.13, white)
        cap((s * 0.62, -1.4, 0.13), (-s * 1.16, -2.62, 0.13), 0.06, steel)
    slab(5.0, 0.42, 0.34, 0.2, (0, -4.05, 0), ink, 0.12)


def cabin(body=None, roof=None):
    slab(1.66, 1.24, 0.5, 0.34, (0, -0.72, 0.1), body or white, 0.14)
    slab(1.84, 0.34, 0.64, 0.17, (0, -0.1, 0.1), roof or ink, 0.13)
    cap((0, 0, 0.42), (0, 0.18, 0.42), 0.07, chrome)
    disk(0.17, 0.3, (0, 0.2, 0.34), chrome, 0.05)


def token(m, k, again=False):
    disk(1, 0.36, (0, 0, 0), m, 0.13)
    ring(0.8, 0.045, (0, 0, 0.35), m)
    if again:
        # The same thing once more: an arrow that comes back round.
        p = [(0.44 * math.cos(math.radians(d)), 0.44 * math.sin(math.radians(d)), 0.42) for d in range(60, 345, 15)]
        tube(p, 0.085, k)
        e = p[0]
        poly([(-0.24, -0.12), (0.24, -0.12), (0, 0.27)], 0.17, (e[0] + 0.07, e[1] + 0.02, 0.35), k, 0.04, math.radians(-118))
    else:
        tube([(-0.38, 0.02, 0.4), (-0.1, -0.27, 0.4), (0.42, 0.31, 0.4)], 0.1, k, smooth=False)
        for q in ((-0.38, 0.02, 0.4), (-0.1, -0.27, 0.4), (0.42, 0.31, 0.4)):
            ball(0.1, q, k)


def meter():
    slab(3.5, 1.95, 0.7, 0.34, (0, -1.75, 0), white, 0.16)
    slab(3.9, 0.34, 0.5, 0.17, (0, -2.72, 0), red, 0.12)
    slab(2.72, 0.86, 0.12, 0.14, (0, -1.72, 0.66), ink, 0.05)
    for x in (-1.5, 1.5):
        for y in (-1.05, -2.36):
            disk(0.1, 0.1, (x, y, 0.68), chrome, 0.04)
    disk(1.86, 0.62, (0, 0.55, 0), red, 0.16, 6, 160)
    disk(1.6, 0.06, (0, 0.55, 0.6), white, 0.02, 3, 160)
    ring(1.62, 0.1, (0, 0.55, 0.66), chrome)
    # The aluminum disk that turns when power flows.
    disk(0.92, 0.05, (0, 0.55, 0.68), steel, 0.02, 3, 160)
    for i in range(24):
        a = T * i / 24
        box((0.03, 0.12, 0.03), (1.34 * math.cos(a), 0.55 + 1.34 * math.sin(a), 0.67), ink, 0.005, 2, a + math.pi / 2)


def lever():
    disk(0.34, 0.4, (0, 0, 0), chrome, 0.08)
    cap((0, 0, 0.36), (0, 1.55, 0.4), 0.085, steel)
    ball(0.3, (0, 1.7, 0.42), pink)


def rail():
    """One piece of track, seen from the side as it lies on the table. It repeats every 1.0."""
    for x in (-0.5, 0, 0.5):
        cap((x, -0.24, 0.2), (x, 0.0, 0.2), 0.045, white, False)
    cap((-0.8, 0.02, 0.26), (0.8, 0.02, 0.26), 0.085, red, False)
    cap((-0.8, -0.27, 0.22), (0.8, -0.27, 0.22), 0.06, red, False)


def post():
    cap((0, -4, 0.12), (0, 4, 0.12), 0.055, white, False)


def car(front=False):
    pts = [(-0.95, 0.12), (0.8, 0.12), (1.02, 0.34), (0.98, 0.6), (0.5, 0.78), (0.42, 0.56), (-0.18, 0.56), (-0.22, 1.02), (-0.62, 1.02), (-0.72, 0.56), (-0.95, 0.52)]
    if front:
        pts = [(-0.95, 0.12), (1.0, 0.12), (1.5, 0.3), (1.42, 0.52), (0.72, 0.8), (0.42, 0.78), (0.36, 0.56), (-0.18, 0.56), (-0.22, 1.02), (-0.62, 1.02), (-0.72, 0.56), (-0.95, 0.52)]
    poly(pts, 0.7, (0, 0, 0.12), pink, 0.1)
    slab(1.5, 0.12, 0.1, 0.06, (-0.05, 0.26, 0.8), white, 0.03)
    for x in (-0.55, 0.6):
        disk(0.19, 0.3, (x, 0.1, 0.62), ink, 0.05)
        disk(0.09, 0.08, (x, 0.1, 0.92), chrome, 0.03)
    # Somebody rides along.
    ball(0.21, (0.06, 1.0, 0.45), yellow)
    cap((0.06, 0.62, 0.42), (0.06, 0.8, 0.42), 0.17, green)


def gate():
    slab(1.5, 1.5, 0.34, 0.24, (0, 0, 0), ink, 0.1)
    slab(0.94, 0.94, 0.5, 0.18, (0, 0, 0.3), white, 0.14)


def arm():
    n, long = 6, 5.4
    w = long / n
    for i in range(n):
        end = i in (0, n - 1)
        slab(w + 0.012, 0.56, 0.32, 0.26 if end else 0.02, (w * (i + 0.5) - 0.4, 0, 0.85), white if i % 2 else red, 0.07 if end else 0.035)
    disk(0.34, 0.2, (0, 0, 1.12), chrome, 0.07)


def disc():
    disk(0.92, 0.05, (0, 0, 0.68), steel, 0.02, 3, 160)
    disk(0.12, 0.14, (0, 0, 0.7), chrome, 0.04)
    box((0.12, 0.34, 0.04), (0, 0.66, 0.73), red, 0.01)


def knob():
    disk(1.5, 0.24, (0, 0, 0), white, 0.09, 5, 160)
    for i in range(36):
        a = T * i / 36
        cap((1.16 * math.cos(a), 1.16 * math.sin(a), 0.2), (1.1 * math.cos(a), 1.1 * math.sin(a), 0.95), 0.085, red, True)
    disk(1.12, 0.86, (0, 0, 0.16), red, 0.16, 6, 160)
    disk(0.84, 0.06, (0, 0, 1.0), red, 0.03, 4, 160)


def mark():
    cap((0, 0.45, 0.4), (0, 0.9, 0.4), 0.075, white)


def plug():
    slab(1.15, 1.45, 0.62, 0.34, (0, 0, 0), white, 0.2)
    slab(0.72, 0.5, 0.5, 0.2, (0, -0.86, 0.06), white, 0.14)
    for x in (-0.28, 0.28):
        box((0.14, 0.78, 0.09), (x, 1.02, 0.34), steel, 0.03)
    tube([(0, -1.05, 0.3), (0, -1.9, 0.2), (0.9, -2.7, 0.16), (2.4, -2.5, 0.16), (3.6, -3.4, 0.16)], 0.12, white)


def shell(body, w=2.5, h=2.9):
    slab(w, h, 0.8, 0.3, (0, 0, 0), body, 0.17)


def washer(body, dryer=False):
    shell(body)
    slab(2.1, 0.5, 0.08, 0.12, (0, 1.05, 0.78), white if body is not white else green, 0.03)
    disk(0.17, 0.2, (0.72, 1.05, 0.84), chrome, 0.05)
    for x in (-0.75, -0.42):
        disk(0.09, 0.08, (x, 1.05, 0.84), pink if dryer else red, 0.03)
    ring(0.86, 0.13, (0, -0.32, 0.86), chrome if not dryer else white)
    disk(0.8, 0.05, (0, -0.32, 0.76), dark, 0.02)
    if dryer:
        for a in range(3):
            q = T * a / 3 + 0.4
            tube([(0.12 * math.cos(q), -0.32 + 0.12 * math.sin(q), 0.86), (0.42 * math.cos(q + 0.5), -0.32 + 0.42 * math.sin(q + 0.5), 0.86), (0.6 * math.cos(q + 0.25), -0.32 + 0.6 * math.sin(q + 0.25), 0.86)], 0.07, bulb)
    else:
        ball(0.62, (0, -0.42, 0.6), green, (1, 0.72, 0.42))
        for x, y, r in ((-0.3, -0.1, 0.13), (0.12, 0.02, 0.17), (0.4, -0.14, 0.11), (-0.06, -0.2, 0.1)):
            ball(r, (x, y, 0.84), white)


def dishwasher():
    shell(white)
    slab(2.1, 0.42, 0.08, 0.1, (0, 1.12, 0.78), ink, 0.03)
    for x in (-0.75, -0.45, -0.15):
        disk(0.08, 0.08, (x, 1.12, 0.84), red, 0.03)
    cap((-0.8, 0.6, 0.92), (0.8, 0.6, 0.92), 0.09, chrome)
    for i, (x, r) in enumerate(((-0.55, 0.52), (0.05, 0.62), (0.6, 0.46))):
        disk(r, 0.1, (x * 0.95, -0.5 + (i % 2) * 0.1, 0.8 + i * 0.09), (green, white, pink)[i], 0.04)
        ring(r * 0.66, 0.02, (x * 0.95, -0.5 + (i % 2) * 0.1, 0.9 + i * 0.09), (green, white, pink)[i])


def auto():
    # A small car seen from above.
    slab(1.75, 3.5, 0.5, 0.62, (0, 0, 0.12), red, 0.2)
    slab(1.42, 1.75, 0.5, 0.42, (0, -0.14, 0.5), ink, 0.18)
    slab(1.2, 1.12, 0.2, 0.32, (0, -0.2, 0.86), red, 0.1)
    for x in (-0.86, 0.86):
        for y in (-1.05, 1.08):
            slab(0.26, 0.74, 0.44, 0.1, (x, y, 0), rubber, 0.08)
        ball(0.15, (x * 0.62, 1.62, 0.46), bulb, (1.2, 0.7, 0.6))
        ball(0.12, (x * 0.68, -1.63, 0.44), pink, (1.3, 0.6, 0.6))
    # The charging cable.
    tube([(-0.7, -1.2, 0.5), (-1.25, -1.5, 0.2), (-1.3, -2.1, 0.12), (-0.4, -2.35, 0.12), (0.4, -2.2, 0.12)], 0.075, green)
    slab(0.5, 0.36, 0.3, 0.1, (0.62, -2.14, 0), white, 0.07, 0.3)


def dehumidifier():
    shell(green, 2.1, 3.0)
    for i in range(6):
        slab(1.5, 0.11, 0.1, 0.05, (0, 1.12 - i * 0.22, 0.76), white, 0.035)
    slab(1.5, 1.0, 0.06, 0.16, (0, -0.8, 0.77), dark, 0.02)
    ball(0.6, (0, -0.98, 0.62), green, (1.1, 0.42, 0.5))
    # One drop.
    poly([(0.3 * math.sin(a) * (1 - math.cos(a)) / 1.3, -0.3 * math.cos(a) + 0.02) for a in [T * i / 60 for i in range(60)]], 0.14, (0, -0.55, 0.82), white, 0.05)


def console():
    pts = []
    for i in range(120):
        a = T * i / 120
        c, s = math.cos(a), math.sin(a)
        x = 1.75 * abs(c) ** 0.75 * (1 if c > 0 else -1)
        y = 1.02 * abs(s) ** 0.8 * (1 if s > 0 else -1)
        if s < 0:
            y -= 0.62 * max(0, abs(x) - 0.75) - 0.42 * max(0, 0.85 - abs(x))
        pts.append((x, y))
    poly(pts, 0.55, (0, 0.1, 0.05), pink, 0.2, 0, 6)
    for x, y in ((-0.5, -0.12), (0.5, -0.12)):
        disk(0.36, 0.1, (x, y, 0.56), ink, 0.04)
        disk(0.25, 0.26, (x, y, 0.6), white, 0.08)
    slab(0.56, 0.18, 0.12, 0.05, (-1.02, 0.45, 0.58), white, 0.04)
    slab(0.18, 0.56, 0.12, 0.05, (-1.02, 0.45, 0.58), white, 0.04)
    for a, m in ((0, red), (90, green), (180, white), (270, yellow)):
        q = math.radians(a)
        disk(0.12, 0.14, (1.02 + 0.25 * math.cos(q), 0.45 + 0.25 * math.sin(q), 0.57), m, 0.05)


def watch():
    disk(1.75, 0.5, (0, 0, 0), red, 0.17, 6, 160)
    ring(1.5, 0.09, (0, 0, 0.52), chrome)
    disk(1.45, 0.05, (0, 0, 0.48), white, 0.02, 3, 160)
    slab(0.5, 0.42, 0.4, 0.1, (0, 1.92, 0.05), chrome, 0.08)
    slab(0.8, 0.3, 0.46, 0.12, (0, 2.2, 0.02), pink, 0.1)
    slab(0.34, 0.5, 0.36, 0.1, (1.38, 1.38, 0.05), chrome, 0.08, -math.pi / 4)
    for i in range(12):
        a = T * i / 12
        slab(0.07, 0.24, 0.04, 0.03, (1.16 * math.cos(a), 1.16 * math.sin(a), 0.52), ink, 0.012, a + math.pi / 2)
    disk(0.13, 0.2, (0, 0, 0.54), red, 0.05)


def hand():
    cap((0, -0.3, 0.68), (0, 1.02, 0.68), 0.045, red)


def lens():
    ring(1.35, 0.19, (-0.5, 0.55, 0.42), red)
    disk(1.3, 0.05, (-0.5, 0.55, 0.3), bulb, 0.02, 3, 160)
    for y, x, w in ((1.0, -0.7, 0.9), (0.55, -0.4, 1.5), (0.1, -0.75, 0.8)):
        cap((x - w / 2, y, 0.4), (x + w / 2, y, 0.4), 0.085, pink if w > 1 else ink)
    cap((0.52, -0.47, 0.42), (0.85, -0.8, 0.42), 0.17, chrome, False)
    cap((0.9, -0.85, 0.42), (1.95, -1.9, 0.42), 0.27, ink)


def book():
    slab(3.7, 2.7, 0.24, 0.2, (0, 0, 0), green, 0.08)
    for s in (-1, 1):
        slab(1.68, 2.42, 0.34, 0.1, (s * 0.87, 0, 0.14), white, 0.1)
        for i in range(5):
            w = (1.1, 0.95, 1.15, 0.8, 1.0)[i]
            cap((s * 0.87 - 0.55, 0.8 - i * 0.36, 0.47), (s * 0.87 - 0.55 + w, 0.8 - i * 0.36, 0.47), 0.04, ink)
    slab(0.3, 1.5, 0.05, 0.02, (1.42, 0.62, 0.48), red, 0.01)


def lock():
    pts = [(-0.78, 0.2), (-0.78, 1.0)] + [(-0.78 * math.cos(math.pi * i / 16), 1.0 + 0.78 * math.sin(math.pi * i / 16)) for i in range(1, 16)] + [(0.78, 1.0), (0.78, 0.2)]
    tube([(x, y, 0.36) for x, y in pts], 0.19, chrome)
    slab(2.5, 2.1, 0.75, 0.34, (0, -0.8, 0), pink, 0.17)
    disk(0.26, 0.08, (0, -0.62, 0.74), ink, 0.03)
    slab(0.2, 0.7, 0.08, 0.08, (0, -1.0, 0.74), ink, 0.03)


def lemon():
    disk(1.6, 0.4, (0, 0, 0), pink, 0.15, 6, 160)
    disk(1.38, 0.06, (0, 0, 0.39), bulb, 0.02, 3, 160)
    for i in range(8):
        a = T * (i + 0.5) / 8
        poly([(0.16, 0), (0.95, -0.36), (1.18, -0.2), (1.22, 0), (1.18, 0.2), (0.95, 0.36)], 0.16, (0, 0, 0.36), yellow, 0.06, a)


def clock():
    disk(1.75, 0.5, (0, 0, 0), red, 0.17, 6, 160)
    disk(1.45, 0.05, (0, 0, 0.48), white, 0.02, 3, 160)
    for i in range(12):
        a = T * i / 12
        slab(0.08, 0.26 if i % 3 else 0.4, 0.05, 0.03, (1.16 * math.cos(a), 1.16 * math.sin(a), 0.52), ink, 0.012, a + math.pi / 2)
    cap((0, 0, 0.66), (-0.52, 0.42, 0.66), 0.085, ink)
    cap((0, 0, 0.7), (0.42, 0.86, 0.7), 0.06, ink)
    disk(0.14, 0.2, (0, 0, 0.56), pink, 0.05)


def chimney():
    slab(3.2, 1.5, 0.6, 0.12, (0, -1.35, 0), red, 0.1)
    for x in (-0.9, 0.35):
        poly([(-0.42, -0.7), (0.42, -0.7), (0.3, 1.5), (-0.3, 1.5)], 0.5, (x, 0, 0), white, 0.09)
        slab(0.7, 0.3, 0.56, 0.05, (x, 1.05, 0), red, 0.05)
    for x in (-1.0, -0.35, 0.3, 0.95):
        slab(0.36, 0.42, 0.06, 0.05, (x, -1.4, 0.58), yellow, 0.02)
    for x, y, r in ((-0.7, 2.0, 0.34), (-0.2, 2.35, 0.42), (0.75, 2.05, 0.36), (1.25, 2.45, 0.48), (1.8, 2.25, 0.34)):
        ball(r, (x, y, 0.3), chrome, (1, 1, 0.6))


def bulb_thing():
    ball(1.3, (0, 0.6, 0.55), yellow, (1, 1, 0.42))
    poly([(-0.95, 0.0), (0.95, 0.0), (0.52, -1.0), (-0.52, -1.0)], 0.5, (0, -0.1, 0.25), yellow, 0.16)
    for i in range(3):
        slab(1.1 - i * 0.08, 0.26, 0.6, 0.12, (0, -1.3 - i * 0.27, 0.2), chrome, 0.1)
    disk(0.24, 0.5, (0, -2.02, 0.2), ink, 0.1)
    tube([(-0.32, -0.3, 1.0), (-0.36, 0.5, 1.12), (0, 0.1, 1.12), (0.36, 0.5, 1.12), (0.32, -0.3, 1.0)], 0.06, ink, smooth=False)


def house():
    slab(2.7, 2.0, 0.6, 0.08, (0, -0.55, 0), white, 0.1)
    slab(0.42, 1.0, 0.5, 0.05, (0.85, 1.35, 0), chrome, 0.07)
    poly([(-1.85, 0.0), (1.85, 0.0), (0, 1.6)], 0.8, (0, 0.4, 0), red, 0.12)
    slab(0.62, 1.05, 0.12, 0.06, (0, -1.0, 0.56), green, 0.04)
    disk(0.06, 0.08, (0.18, -1.0, 0.68), pink, 0.02)
    for x in (-0.82, 0.82):
        slab(0.6, 0.6, 0.08, 0.05, (x, -0.55, 0.57), yellow, 0.03)
        box((0.05, 0.6, 0.05), (x, -0.55, 0.66), white, 0.01)
        box((0.6, 0.05, 0.05), (x, -0.55, 0.66), white, 0.01)
    # The water that comes closer every year.
    for k, y in enumerate((-1.72, -2.08)):
        tube([(-2.3 + i * 0.23, y + 0.09 * math.sin(i * 1.25 + k * 2), 0.2) for i in range(21)], 0.13, green)


def flags():
    tube([(-2.3 + 4.6 * i / 20, 0.9 - 0.75 * math.sin(math.pi * i / 20), 0.3) for i in range(21)], 0.05, ink)
    for i, m in enumerate((red, white, green, pink, red)):
        x = -1.75 + i * 0.875
        y = 0.9 - 0.75 * math.sin(math.pi * (x + 2.3) / 4.6)
        poly([(-0.37, 0), (0.37, 0), (0, -1.05)], 0.12, (x, y, 0.16), m, 0.04)



# name: what to build, how wide the picture is, how many dots
ALL = {
    "wheel": (wheel, 7.6, 1500),
    "hub": (hub, 2.4, 420),
    "stand": (stand, 9.4, 1100),
    "cabin": (cabin, 2.9, 440),
    "cabin-on": (lambda: cabin(green, ink), 2.9, 440),
    "token": (lambda: token(white, ink), 2.9, 400),
    "again": (lambda: token(pink, ink, True), 2.9, 400),
    "meter": (meter, 7, 1000),
    "lever": (lever, 5, 460),
    "car": (car, 3.4, 420),
    "front": (lambda: car(True), 3.8, 470),
    "gate": (gate, 2.8, 360),
    "arm": (arm, 12, 1300),
    "knob": (knob, 4.2, 620),
    "mark": (mark, 4.2, 620),
    "dishwasher": (dishwasher, 4.4, 520),
    "washing-machine": (lambda: washer(green), 4.4, 520),
    "dryer": (lambda: washer(red, True), 4.4, 520),
    "car-charging": (auto, 5.4, 560),
    "dehumidifier": (dehumidifier, 4.6, 520),
    "console": (console, 4.8, 540),
    "lens": (lens, 5.4, 640),
    "book": (book, 5, 640),
    "lock": (lock, 4.8, 560),
    "lemon": (lemon, 4.4, 560),
    "flags": (flags, 5.8, 700),
    "disc": (disc, 2.4, 360),
    "clock": (clock, 4.8, 640),
    "chimney": (chimney, 6.4, 800),
    "bulb": (bulb_thing, 5.4, 700),
    "house": (house, 5.6, 760),
}
if __name__ == "__main__":
    out, names = sys.argv[1], [a for a in sys.argv[2:] if not a.startswith("-")] or list(ALL)
    small = "--draft" in sys.argv
    start(20 if small else 80)
    paints()
    for n in names:
        f, wide, px = ALL[n]
        t = time.time()
        f()
        shoot(n, wide, px // 2 if small else px, out)
        clear()
        print("made", n, round(time.time() - t, 1), flush=True)
