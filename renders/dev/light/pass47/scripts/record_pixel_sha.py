"""Light pass 47 (D206 ruling 3): record encodingError.pngPixelSha256 for the lossless atlases (shell, inst, bg) of the
CURRENT bake without its PNGs (not on this machine). Valid only because each shipped file is a lossless WebP:
  - the RIFF chunk at byte 12 must be 'VP8L' (the lossless bitstream; lossy files carry 'VP8 ' or 'VP8X' + 'VP8 ');
  - the record must say it was written lossless with exact (light_finalize.py encode_full: Image.open(png).convert("RGBA")
    .save(lossless=True, exact=True)), so the decoded RGBA equals the PNG's RGBA as finalize read it, including the RGB
    of AO-alpha-0 texels;
  - the recorded decode error must be 0 (finalize compared the written file with the PNG);
  - the record's fileSha256 must be the file on disk (the file the error was measured on).
The digest is SHA-256 of the decoded RGBA bytes (uint8, rows top first), as light_finalize.py now records from the PNG.
  <blender python> renders/dev/light/pass47/scripts/record_pixel_sha.py           (run from the repository root)
"""
import hashlib, json, os, sys
import numpy as np
from PIL import Image

ROOT = os.getcwd()
META = os.path.join(ROOT, "assets/light/shop_se.lightmap.json")
raw = open(META).read()
m = json.loads(raw)
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
for k in ("shell", "inst", "bg"):
    a = m["atlases"][k]
    f = os.path.join(ROOT, a["file"])
    e = a["encodingError"]
    head = open(f, "rb").read(16)
    assert head[:4] == b"RIFF" and head[8:12] == b"WEBP" and head[12:16] == b"VP8L", f"{k}: not a simple lossless WebP ({head[12:16]})"
    assert a["encoding"].startswith("lossless webp") and "exact" in a["encoding"], f"{k}: record does not say lossless, exact"
    assert e["block4Log2LumP99"] == 0 and e["log2LumP99"] == 0 and e["aoAbsP99"] == 0, f"{k}: recorded decode error not 0"
    assert e["fileSha256"] == sha(f), f"{k}: shipped file is not the one the error was measured on"
    px = np.ascontiguousarray(np.asarray(Image.open(f).convert("RGBA")))
    assert px.shape[:2] == (a["px"][1], a["px"][0]), f"{k}: size {px.shape} against record {a['px']}"
    e["pngPixelSha256"] = hashlib.sha256(px.tobytes()).hexdigest()
    e["pngPixelShaFrom"] = "the shipped VP8L file decoded (light pass 47; png not kept)"
    print(k, px.shape, e["pngPixelSha256"])
open(META, "w").write(json.dumps(m, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
