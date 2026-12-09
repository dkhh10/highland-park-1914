"""Contact sheet of the generated albedo, normal and ORM maps (review aid, not shipped).
    blender -b --factory-startup -P world/materials/contact_sheet.py
writes renders/dev/light/materials_contact.png (each slot: albedo | normal | orm, 2x2 tiled albedo)."""
import json
import os

import bpy
import numpy as np

ROOT = os.getcwd()
LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
C = 160


def load(p):
    im = bpy.data.images.load(p)
    im.colorspace_settings.name = "Non-Color"
    w, h = im.size
    a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    ys = (np.arange(C) * h / C).astype(int)
    xs = (np.arange(C) * w / C).astype(int)
    return a[ys][:, xs]


rows = []
for s in LIB["slots"]:
    cells = [load(os.path.join(ROOT, f"assets/tex/src/{s['id']}.{k}.png")) for k in ("albedo", "normal", "orm")]
    a = cells[0]
    tiled = np.concatenate([np.concatenate([a, a], 1), np.concatenate([a, a], 1)], 0)
    ys = (np.arange(C) * 2).astype(int)
    cells.insert(1, tiled[ys][:, ys])
    rows.append(np.concatenate(cells + [np.ones((C, 4, 4), np.float32)], 1))
half = (len(rows) + 1) // 2
L = np.concatenate(rows[:half], 0)
R = np.concatenate(rows[half:] + [np.ones_like(rows[0])] * (half - len(rows[half:])), 0)
out = np.concatenate([L, np.ones((L.shape[0], 12, 4), np.float32), R], 1)
out[..., 3] = 1
img = bpy.data.images.new("sheet", out.shape[1], out.shape[0])
img.colorspace_settings.name = "Non-Color"
img.pixels.foreach_set(out.ravel())
os.makedirs(os.path.join(ROOT, "renders/dev/light"), exist_ok=True)
img.filepath_raw = os.path.join(ROOT, "renders/dev/light/materials_contact.png")
img.file_format = "PNG"
img.save()
print("[sheet] rows", len(rows))
