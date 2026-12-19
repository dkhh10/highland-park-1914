"""Light pass 41: main | branch plate pairs as JPG (about 1600 px wide), with the share of pixels changed by more than
0.02 and the mean absolute difference, plus a crop (full resolution, main | branch | |diff| x 8) around the region of
largest change. <blender python> -I pairs41.py <mainPlates> <branchPlates> <outDir>"""
import json, os, sys
import numpy as np
import OpenImageIO as o
MP, NP, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
def rd(f):
    i = o.ImageInput.open(f); s = i.spec()
    a = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]; i.close(); return a
def wr(a, f, w=None):
    a = np.ascontiguousarray(a.astype(np.uint8))
    buf = o.ImageBuf(o.ImageSpec(a.shape[1], a.shape[0], 3, "uint8")); buf.set_pixels(o.ROI(), a)
    if w and a.shape[1] != w:
        h = int(round(a.shape[0] * w / a.shape[1])); buf = o.ImageBufAlgo.resize(buf, roi=o.ROI(0, w, 0, h, 0, 1, 0, 3))
    buf.specmod().attribute("CompressionQuality", 88); buf.write(f)
rep = {}
for f in sorted(os.listdir(MP)):
    if not f.endswith("_photo1914.png"): continue
    a, b = rd(os.path.join(MP, f)).astype(np.int16), rd(os.path.join(NP, f)).astype(np.int16)
    d = np.abs(a - b).max(-1)
    v = f.split("_")[0]
    gap = np.full((a.shape[0], 8, 3), 255, np.int16)
    wr(np.concatenate([a, gap, b], 1), os.path.join(OUT, f"{v}_pair.jpg"), 1600)
    r = {"changed_gt_0.02": float((d > 0.02 * 255).mean()), "mean_abs_diff_255": float(np.abs(a - b).mean()), "max_diff": int(d.max()),
         "mean_grey_main": float(a.mean()), "mean_grey_branch": float(b.mean())}
    if (d > 0.02 * 255).any():
        # 400 x 300 window with the most changed pixels
        m = (d > 0.02 * 255).astype(np.float64); H, W = m.shape; ch, cw = 300, 400
        c = np.pad(np.cumsum(np.cumsum(m, 0), 1), ((1, 0), (1, 0)))
        s = c[ch:, cw:] - c[:-ch, cw:] - c[ch:, :-cw] + c[:-ch, :-cw]
        y, x = np.unravel_index(np.argmax(s), s.shape)
        dd = np.clip(np.abs(a - b) * 8, 0, 255)
        crop = np.concatenate([a[y:y + ch, x:x + cw], gap[:ch], b[y:y + ch, x:x + cw], gap[:ch], dd[y:y + ch, x:x + cw]], 1)
        wr(crop, os.path.join(OUT, f"{v}_crop_main_branch_diffx8.jpg"))
        r["crop_xywh"] = [int(x), int(y), cw, ch]
    rep[v] = r
    print(v, json.dumps(r))
json.dump(rep, open(os.path.join(OUT, "pairs.json"), "w"), indent=1)
