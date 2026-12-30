# python3 tools/render/short.py: assets/ui/lever.webp -> lever-short.webp, for low screens. Needs only Pillow.
# In each of the nine pictures it cuts rows out of the bare rod, just above the edge of the machine, so the handle sits lower
# while its base stays exactly over the base that is drawn on machine.webp.
import os
from PIL import Image
UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ui')
EDGE = 238  # the row where the machine begins
CUT = [80, 50, 0, 0, 80, 72, 60, 0, 60]  # rows per picture: less when the rod leans and looks shorter anyway
src = Image.open(f'{UI}/lever.webp').convert('RGBA'); w, h = src.width // 9, src.height
out = src.copy()
for i, k in enumerate(CUT):
    if not k: continue
    top = src.crop((i * w, 0, i * w + w, EDGE - k)); out.paste(Image.new('RGBA', (w, EDGE)), (i * w, 0)); out.paste(top, (i * w, k))
    if i == 4: out.paste(src.crop((0, 4, w, 11)), (i * w, k - 7))  # this ball was cut by the edge of the picture: give it the top of the first one
out.save(f'{UI}/lever-short.webp', quality=82, method=6)
