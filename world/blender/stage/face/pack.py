"""The pictures of plate.py as one file for the page (world/stage/face/plate.ts): length, head (JSON), pictures (WebP with clear ground), cut to what he covers.
    build/men/venv/bin/python world/blender/stage/face/pack.py build/face/take [quality]"""
import sys, os, json, io, struct
from PIL import Image
d = sys.argv[1]; q = int(sys.argv[2]) if len(sys.argv) > 2 else 82; P = json.load(open(d + "/plate.json")); f = sorted(x for x in os.listdir(d) if x.endswith(".png")); A = [Image.open(os.path.join(d, x)).convert("RGBA") for x in f]
# he stands a little further left in the picture than in the hall at this second, where he would stand with his ear in its middle: a choice of the picture
LEFT = .075
B = [a.getchannel("A").getbbox() for a in A]; W, H = A[0].size; b = (max(0, min(x[0] for x in B) - 2), 0, min(W, max(x[2] for x in B) + 2), H); px = 1 / H; x0 = (P["box"][0] - .5 - LEFT) * 16 / 9 + b[0] * px; out = []
for a in A: s = io.BytesIO(); a.crop(b).save(s, "WEBP", quality=q, method=6, alpha_quality=90); out.append(s.getvalue())
step = P["of"][1] - P["of"][0] if len(P["of"]) > 1 else 1; h = json.dumps(dict(fps=P["fps"] / step, count=len(out), rect=[x0, -.5, (b[2] - b[0]) * px, 1.], sizes=[len(o) for o in out])).encode(); os.makedirs("assets/stage/face", exist_ok=True); open("assets/stage/face/caught.bin", "wb").write(struct.pack("<I", len(h)) + h + b"".join(out)); print(len(out), "pictures", (b[2] - b[0], H), round(sum(map(len, out)) / 1e6, 2), "MB")
