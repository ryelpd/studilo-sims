"""Crops the flat textures and measures the irregular shapes on a 1 cm grid.

Run after generate_layers.py tekstur. Writes public/textures/*.webp and
src/data/bentuk.json: size and place on the grid (cm), outline, and the share of
every square that the shape really covers (so full / half squares are measured
from the picture, never typed in)."""
import json, cv2, numpy as np
from PIL import Image

SRC = 'public/assets/layers/tekstur/'
RECT = {'sampul': (0, 0, 1, 1, .012), 'saputangan': (0, 0, 1, 1, .02), 'kartupos': (0, 0, 1, 1, .012), 'panel_susu': (0, .25, 1, 1, .03), 'panel_air': (0, 0, 1, 1, .02), 'panel_sirup': (0, 0, 1, 1, .02)}
for k, (x0, y0, x1, y1, m) in RECT.items():
    im = Image.open(SRC + k + '.webp').convert('RGBA'); w, h = im.size
    im = im.crop((int(w * (x0 + m)), int(h * (y0 + m)), int(w * (x1 - m)), int(h * (y1 - m))))
    a = np.array(im); solid = a[..., 3] > 250
    # corners that are still see-through take the nearest solid colour
    if not solid.all():
        bgr = cv2.inpaint(cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2BGR), (~solid).astype('uint8') * 255, 4, cv2.INPAINT_TELEA)
        a = np.dstack([cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), np.full(solid.shape, 255, 'uint8')])
    Image.fromarray(a[..., :3]).save(f'public/textures/{k}.webp', quality=90)

GW, GH, P = 16, 10, 40           # grid in cm, samples per cm
FULL, HALF = .93, .25
out = {}
for k, target in {'daun': 6.2, 'tangan': 7.0, 'kolam': 5.8}.items():      # wanted height in cm
    im = Image.open(SRC + k + '.webp').convert('RGBA'); im.save(f'public/textures/{k}.webp', quality=92)
    a = np.array(im)[..., 3]; h, w = a.shape; best = None
    for s in np.arange(target - .5, target + .51, .1):
        ph, pw = round(s * P), round(s * P * w / h)
        m = (cv2.resize(a, (pw, ph), interpolation=cv2.INTER_AREA) > 127).astype('float32'); true = m.sum() / P / P
        for ox in range(0, P, 5):
            for oy in range(0, P, 5):
                H, W = (oy + ph + P - 1) // P, (ox + pw + P - 1) // P
                if H > GH or W > GW: continue
                c = np.zeros((H * P, W * P), 'float32'); c[oy:oy + ph, ox:ox + pw] = m
                cov = c.reshape(H, P, W, P).mean((1, 3)); full = int((cov >= FULL).sum()); half = int(((cov >= HALF) & (cov < FULL)).sum())
                if half % 2: continue
                est = full + half / 2
                near = np.minimum(abs(cov - HALF), abs(cov - FULL)).min()    # stay away from doubtful squares
                score = abs(est - true) - 2 * min(near, .04)
                if best is None or score < best[0]: best = (score, s, ox, oy, H, W, cov, full, half, true)
    _, s, ox, oy, H, W, cov, full, half, true = best
    gx, gy = (GW - W) // 2, (GH - H) // 2
    cs, _ = cv2.findContours((cv2.GaussianBlur(a, (0, 0), 3) > 127).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    ct = cv2.approxPolyDP(max(cs, key=len), 1.2, True)[:, 0] * (s / h) + [gx + ox / P, gy + oy / P]
    out[k] = {'x': gx + ox / P, 'y': gy + oy / P, 'w': round(s * w / h, 3), 'h': round(float(s), 3), 'luas': round(float(true), 2),
              'cells': [[gx + c, gy + r, round(float(cov[r, c]), 2)] for r in range(H) for c in range(W) if cov[r, c] > .03],
              'tepi': [[round(float(x), 2), round(float(y), 2)] for x, y in ct]}
    print(k, f'h={s:.1f} full={full} half={half} est={full + half / 2} true={true:.2f} contour={len(ct)}')
json.dump(out, open('src/data/bentuk.json', 'w'), separators=(',', ':'))
