# python3 tools/render/eyes.py: cuts the eyes out of every calm portrait, so that a lamp can look around and blink.
# assets/lamps/<ID>-eyes.webp holds two pictures of the same box, one above the other: the glass without eyes, and the eyes alone.
# Prints the boxes for js/life.js (left, top, width, height in thousandths of the portrait). Needs Pillow and numpy.
import json, pathlib
import numpy as np
from PIL import Image, ImageFilter
D = pathlib.Path(__file__).resolve().parents[2] / 'assets/lamps'
BAND = {'DIM': (26, 39.5), 'FLICK': (27, 40.5), 'AMPER': (27, 39.5), 'CAGE': (27, 39.5), 'VERA': (33, 43.5), 'TWIN': (34, 44), 'GLINT': (31, 41.5), 'NIXIE': (24, 36.5), 'ARC': (29, 40.5), 'NYX': (32, 42)} # where the eyes are, % of the height
SIDE = {'ARC': 24, 'NYX': 30} # what to leave out at each side, % of the width: crowns and hoods shine too
def soft(mask, r): return np.asarray(Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255
def grow(mask, r): return np.asarray(Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.MaxFilter(r * 2 + 1))) > 0
out = {}
for id, (a, b) in BAND.items():
    im = np.asarray(Image.open(D / f'{id}-calm.webp').convert('RGBA'), float); h, w = im.shape[:2]
    hot = (im[..., 0] > 215) & (im[..., 1] > 130) & (im[..., 3] > 100); hot[:int(h * a / 100)] = False; hot[int(h * b / 100):] = False; s = SIDE.get(id, 10) / 100; hot[:, :int(w * s)] = False; hot[:, int(w * (1 - s)):] = False
    # reflections on the glass are white, the filament is warm: only spots with a warm edge around them are eyes
    warm = grow((im[..., 0] - im[..., 2] > 90) & hot, 14); hot &= warm; thick = ~grow(~hot, 2); hot &= grow(thick, 4) # and thin wires are not
    hole = grow(hot, 11); ys, xs = np.where(hole); x0, x1, y0, y1 = max(0, xs.min() - 8), min(w, xs.max() + 9), ys.min() - 8, ys.max() + 9
    p = im[y0:y1, x0:x1].copy(); m = hole[y0:y1, x0:x1]; p[..., :3] *= p[..., 3:] / 255 # premultiplied, or the edges go dark
    fill = p.copy(); fill[m] = p[~m].mean(0)
    for _ in range(4000): # the hole takes the average of its edges, like a soap film
        n = np.pad(fill, ((1, 1), (1, 1), (0, 0)), 'edge'); fill[m] = ((n[:-2, 1:-1] + n[2:, 1:-1] + n[1:-1, :-2] + n[1:-1, 2:]) / 4)[m]
    lit = np.clip(soft(grow(hot, 5), 3)[y0:y1, x0:x1], 0, 1); eyes = im[y0:y1, x0:x1].copy(); eyes[..., 3] *= lit
    al = np.maximum(fill[..., 3:], 1e-3); fill[..., :3] = np.clip(fill[..., :3] / al * 255, 0, 255)
    sheet = Image.fromarray(np.vstack([fill, eyes]).clip(0, 255).astype('uint8'), 'RGBA'); sheet.save(D / f'{id}-eyes.webp', quality=82, method=6, alpha_quality=90, exact=False)
    out[id] = [round(1000 * v, 1) for v in (x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h)]
print(json.dumps(out))
