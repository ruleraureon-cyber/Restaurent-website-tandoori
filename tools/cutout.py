#!/usr/bin/env python3
"""Cut each dish out of its photo so it can float in the 3D showcase.

    pip install opencv-python-headless pillow
    python3 tools/cutout.py photos/*.jpg            # writes src/img/cut/<name>.webp
    python3 tools/cutout.py --check photos/naan.jpg # also writes a preview on dark

Works best on studio shots: one dish, centred, on a plain light background.
The dish (plate included) becomes a transparent-background WebP, trimmed to
the plate and at most 1200 px wide, with feathered edges.
"""
import json, os, sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'img', 'cut')

def cut(path, check=False, mode='food'):
    im = Image.open(path).convert('RGB')
    im.thumbnail((1600, 1600))
    rgb = np.array(im); bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    h, w = rgb.shape[:2]
    # background model from a border band
    b = max(6, int(min(h, w) * .04))
    border = np.concatenate([rgb[:b].reshape(-1, 3), rgb[-b:].reshape(-1, 3), rgb[:, :b].reshape(-1, 3), rgb[:, -b:].reshape(-1, 3)]).astype(np.float32)
    med = np.median(border, axis=0)
    spread = np.percentile(np.linalg.norm(border - med, axis=1), 95) + 6
    dist = np.linalg.norm(rgb.astype(np.float32) - med, axis=2)
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    mask[dist < spread] = cv2.GC_PR_BGD
    # white plates are brighter than a pale background; soft shadows are grey and a little darker
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.int16)
    sat, lum, medl = hsv[..., 1], rgb.mean(axis=2), float(np.mean(med))
    mask[(sat < 40) & (lum < medl - 4) & (lum > medl - 75) & (dist < spread * 3.5)] = cv2.GC_PR_BGD
    mask[:b] = mask[-b:] = cv2.GC_BGD; mask[:, :b] = mask[:, -b:] = cv2.GC_BGD
    cy, cx, r = h // 2, w // 2, int(min(h, w) * .12)
    mask[cy - r:cy + r, cx - r:cx + r] = np.where(dist[cy - r:cy + r, cx - r:cx + r] > spread * 1.5, cv2.GC_FGD, mask[cy - r:cy + r, cx - r:cx + r])
    bgm, fgm = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgm, fgm, 6, cv2.GC_INIT_WITH_MASK)
    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1:
        keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        fg = np.where(lab == keep, 255, 0).astype(np.uint8)
    # grow into the bright plate around the food, then close the plate's outline
    if mode == 'plate':  # grow into a white plate around the food, then close its outline
        plate = ((sat < 38) & (lum > medl + 6)).astype(np.uint8) * 255
        plate = cv2.morphologyEx(plate, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        grown = fg.copy()
        for _ in range(6):
            near = cv2.dilate(grown, np.ones((15, 15), np.uint8))
            grown = cv2.bitwise_or(grown, cv2.bitwise_and(plate, near))
        cs, _ = cv2.findContours(grown, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if cs:
            c = max(cs, key=cv2.contourArea); hull = cv2.convexHull(c)
            if cv2.contourArea(hull) < 1.3 * max(cv2.contourArea(c), 1):
                grown = np.zeros_like(fg); cv2.drawContours(grown, [hull], -1, 255, -1)
            fg = grown
    elif mode.startswith('round'):  # a round bowl: the food's oval, widened to the rim
        k = float(mode[5:] or 1.2)
        cs, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea)
        if len(c) >= 5:
            (ex, ey), (ea, eb), ang = cv2.fitEllipse(c)
            ell = np.zeros_like(fg); cv2.ellipse(ell, ((ex, ey), (ea * k, eb * k), ang), 255, -1)
            fg = cv2.bitwise_or(fg, ell)
    fg = cv2.erode(fg, np.ones((3, 3), np.uint8))
    fg = cv2.GaussianBlur(fg, (0, 0), 1.6)  # feathered edge
    ys, xs = np.where(fg > 8)
    if not len(xs):
        print('  could not find a dish in', path); return None
    pad = 8
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad, w), max(ys.min() - pad, 0), min(ys.max() + pad, h)
    rgba = np.dstack([rgb, fg])[y0:y1, x0:x1]
    out = Image.fromarray(rgba, 'RGBA'); out.thumbnail((1200, 1200), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    name = os.path.splitext(os.path.basename(path))[0].lower().replace(' ', '-')
    dst = os.path.join(OUT, name + '.webp'); out.save(dst, 'WEBP', quality=86, method=6)
    cover = (fg > 128).mean()
    print(f'  {name}: {out.size[0]}x{out.size[1]}, dish covers {cover:.0%} of the photo -> {os.path.relpath(dst, ROOT)}')
    if check:
        bg = Image.new('RGBA', out.size, (14, 12, 11, 255)); bg.alpha_composite(out); bg.convert('RGB').save(dst[:-5] + '.check.jpg', quality=85)
    return dst

if __name__ == '__main__':
    # optional per-photo settings: photos/dishes/cutout.json, e.g. {"naan": "food", "prawn-curry": "round1.22", "chicken-tikka": "plate"}
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    for p in args:
        cfg = os.path.join(os.path.dirname(p), 'cutout.json')
        modes = json.load(open(cfg)) if os.path.exists(cfg) else {}
        name = os.path.splitext(os.path.basename(p))[0].lower().replace(' ', '-')
        cut(p, check='--check' in sys.argv, mode=modes.get(name, 'food'))
