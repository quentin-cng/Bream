#!/usr/bin/env python3
"""Provisional pictures for the other islands, made from those of the first one:   python3 tools/studio/tint.py [japon] [ouest] [hiver]

They go to modules/bream-island/game/assets/<island>/, where a picture stands in for the one of the same name on that island. A real painting
takes the place of a provisional one under the same name, of the same size. This overwrites: once there are paintings in a folder, run it no more
for that island. Afterwards: node tools/studio/isles.mjs. Needs numpy and Pillow."""
import glob
import json
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../modules/bream-island/game/assets')
LAND = ('meadow', 'grass-', 'tufts', 'vines', 'flowers', 'crumbs', 'fall-stones', 'path-')
ROCK = ('rock-', 'crumbs')
TREES = ('grove', 'verger', 'cabane', 'fontaine')
ROOFS = ('etal', 'house', 'maison', 'boulangerie', 'moulin', 'botte')
# A drawing is stored cut to what is painted of its square, and a picture that stands in for it is cut alike: [x, y, w, h], in shares of the square.
with open(os.path.join(ASSETS, 'manifest.js'), encoding='utf-8') as manifest:
    CUTS = {name: piece['cut'] for name, piece in json.loads(manifest.read().split('window.ASSETS = ', 1)[1].rstrip().rstrip(';'))['pieces'].items() if 'cut' in piece}
# The drawings each island has (pieces.js, isles.js); a house grows on all of them.
HANDS = {
    'japon': ('house', 'maison-2', 'maison-3', 'prairie', 'grove', 'puits', 'garden', 'pond', 'verger', 'fontaine', 'kiosque', 'cabane'),
    'ouest': ('house', 'maison-2', 'maison-3', 'prairie', 'grove', 'puits', 'garden', 'etal', 'botte', 'boulangerie', 'moulin', 'montgolfiere'),
    'hiver': ('house', 'maison-2', 'maison-3', 'prairie', 'grove', 'puits', 'pond', 'serre', 'chaumiere', 'kiosque', 'cabane', 'observatoire'),
}


def hsv(a):
    r = a[..., :3].astype(np.float32) / 255
    mx, mn = r.max(-1), r.min(-1)
    d = mx - mn + 1e-6
    h = np.where(mx == r[..., 0], ((r[..., 1] - r[..., 2]) / d) % 6, np.where(mx == r[..., 1], (r[..., 2] - r[..., 0]) / d + 2, (r[..., 0] - r[..., 1]) / d + 4)) * 60
    return h, (mx - mn) / (mx + 1e-6), mx


def rgb(h, s, v):
    h, s, v = np.broadcast_arrays(np.asarray(h, np.float32), np.asarray(s, np.float32), np.asarray(v, np.float32))
    h = (h % 360) / 60
    i = np.floor(h).astype(int) % 6
    f = h - np.floor(h)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    return np.stack([np.choose(i, [v, q, p, p, t, v]), np.choose(i, [t, v, v, q, p, p]), np.choose(i, [p, p, t, v, v, q])], -1)


def up(v, a, b):
    return np.clip((v - a) / (b - a), 0, 1)


def band(h, a, b, soft=8):
    return np.clip(np.minimum((h - a) / soft, (b - h) / soft) + .5, 0, 1)


def mix(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


def tint(isle, name, a):
    h, s, v = hsv(a)
    out = base = a[..., :3].astype(np.float32) / 255
    green = band(h, 44, 165) * up(s, .16, .30)
    land, rock = name.startswith(LAND), name.startswith(ROCK)
    drawing = not land and not rock
    low = np.arange(a.shape[0])[:, None] / a.shape[0] * np.ones_like(v)

    if isle == 'japon':  # cherry trees in flower
        if name.startswith(TREES):
            crown = 1 - up(low, .50, .53) if name == 'fontaine' else 1 - up(low, .55, .60)
            out = mix(base, rgb(347 + 8 * (v - .5), np.clip(.52 - .38 * v, .10, .6), np.clip(v * 1.42 + .06, 0, 1)), green * crown * up(v, .16, .28))
        elif name.startswith('vines'):
            out = mix(base, rgb(338, s * .55, np.clip(v * 1.35, 0, 1)), green * .75 * up(v, .16, .28))
        elif land:
            out = mix(base, rgb(h + 12, s * .72, np.clip(v * 1.05, 0, 1)), green)

    if isle == 'ouest':  # sand, red rock, and what is green has seen little rain
        light = up(v, .15, .30)
        if land and not name.startswith(('tufts', 'flowers', 'vines')):
            out = mix(base, rgb(35 - 6 * (1 - v), np.clip(.36 + .40 * (1 - v), 0, 1), np.clip(.40 + .62 * v, 0, 1)), green * light)
        elif land:
            out = mix(base, rgb(62, s * .62, np.clip(v * 1.08, 0, 1)), green * light)
        elif drawing:
            out = mix(base, rgb(np.where(low > .55, 38, 66), s * .62, np.clip(v * 1.14, 0, 1)), green * light * .85)
            if name.startswith(ROOFS):
                out = mix(out, rgb(16, np.clip(s * .82, 0, 1), v * .80), band(h, 8, 43, 6) * up(s, .52, .66) * up(v, .35, .55) * (1 - up(low, .50, .58)))
        if rock:
            out = mix(out, rgb(15, np.clip(s * .9 + .16, 0, .62), np.clip(v * 1.03, 0, 1)), (1 - green) * up(v, .12, .22) * .72)

    if isle == 'hiver':  # snow on all that looks up
        snow = rgb(212, .05 + .20 * np.clip(.85 - v, 0, 1), np.clip(.60 + .46 * v, 0, 1))
        out = mix(base, snow, green * (1 - up(-v, -.34, -.14)) * (.55 if name.startswith('vines') else 1 if land else .82))
        if rock:
            out = mix(out, rgb(218, .20, np.clip(v * 1.02, 0, 1)), (1 - green) * up(v, .15, .25) * .62)
        if name.startswith('path'):
            out = mix(out, rgb(214, .09, np.clip(v * 1.08, 0, 1)), np.full_like(s, .6))
        if drawing:
            there, side = a[..., 3] > 120, a.shape[0]
            deep = np.arange(side)[:, None] - np.where(there.any(0), there.argmax(0), side)[None, :]
            x = np.arange(a.shape[1]) / side
            thick = side * .044 * (1 + .45 * np.sin(x * 70) + .25 * np.sin(x * 173))
            out = mix(out, rgb(212, .05, np.full_like(v, .985)), np.clip((thick[None, :] - deep) / (side * .006), 0, 1) * (deep >= side * .004) * there)

    made = a.copy()
    made[..., :3] = np.clip(out * 255 + .5, 0, 255).astype(np.uint8)
    return made


def make(job):
    isle, file = job
    name = os.path.basename(file)[:-5]
    picture = Image.open(file).convert('RGBA')
    box = None
    cut = CUTS.get(name.removesuffix('-body'))
    if cut:  # the colours go by the height in the whole square
        side = round(picture.width / cut[2])
        x, y = round(cut[0] * side), round(cut[1] * side)
        box = (x, y, x + picture.width, y + picture.height)
        square = Image.new('RGBA', (side, side))
        square.paste(picture, box)
        picture = square
    before = np.array(picture)
    after = tint(isle, name, before)
    if box:
        before, after = (part[box[1]:box[3], box[0]:box[2]] for part in (before, after))
    if (np.abs(after.astype(int) - before.astype(int)).max(-1) * (before[..., 3] > 20)).mean() < .5:
        return  # nothing of it changes: the one of the first island does
    Image.fromarray(after).save(os.path.join(ASSETS, isle, f'{name}.webp'), quality=82, method=4)


if __name__ == '__main__':
    isles = sys.argv[1:] or list(HANDS)
    for isle in isles:
        os.makedirs(os.path.join(ASSETS, isle), exist_ok=True)
    names = [(file, os.path.basename(file)[:-5]) for file in sorted(glob.glob(os.path.join(ASSETS, '*.webp')))]
    jobs = [(isle, file) for isle in isles for file, name in names if name.startswith(LAND + ROCK) or name.removesuffix('-body') in HANDS[isle]]
    with Pool(max(1, (os.cpu_count() or 2) // 2)) as pool:
        pool.map(make, jobs, chunksize=4)
    for isle in isles:
        made = glob.glob(os.path.join(ASSETS, isle, '*.webp'))
        print(f'{isle}: {len(made)} pictures, {sum(map(os.path.getsize, made)) / 1048576:.1f} MB')
