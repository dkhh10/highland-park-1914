"""Maps from the cache to assets/stage/men as WebP."""
from core import *
from PIL import Image
OUT = os.path.join(REPO, "assets", "stage", "men"); tot = 0
import sys
J_ = [("fabrics", "fabrics", None, 88)] + [x for m in (sys.argv[1:] or "ABC") for x in (("head_%s_col" % m,) * 2 + (None, 84), ("head_%s_nrm" % m,) * 2 + (None, 86), ("arm_%s_col" % m,) * 2 + (None, 82), ("arm_%s_nrm" % m,) * 2 + (None, 84), ("outfit_%s_mac" % m,) * 2 + (None, 84), ("outfit_%s_mac2" % m,) * 2 + (1024, 78))]
for a, b, size, q in J_:
    p = os.path.join(CACHE, a + ".png")
    if not os.path.exists(p): print("missing", a); continue
    im = Image.open(p).convert("RGB"); im = im.resize((size, size), 1) if size else im; o = os.path.join(OUT, b + ".webp"); im.save(o, quality=q, method=5); s = os.path.getsize(o); tot += s; print("%-16s %5d kB" % (b, s // 1000), im.size)
print("maps MB", round(tot / 1e6, 2))
