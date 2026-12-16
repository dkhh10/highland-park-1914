"""Compact path-trace table: diffuse RT/PT and glossy RT/PT per band from compare2 text outputs.
  python3 build/p33/table.py label1=file1 label2=file2 ...
"""
import re
import sys

runs = [a.split("=", 1) for a in sys.argv[1:]]
data = {}
for lab, fn in runs:
    view = None
    for line in open(fn):
        m = re.match(r"== (\w+):", line)
        if m:
            view = m.group(1)
            continue
        m = re.match(r"\s+(near|mid|far|farfield)\s+n\s+\d+ .*\(RT/PT ([\d.]+)\).*\(x([\d.]+)\)", line)
        if m and view:
            data.setdefault(view, {}).setdefault(m.group(1), {})[lab] = (m.group(2), m.group(3))
labs = [l for l, _ in runs]
print("view band | " + " | ".join(f"{l} diffuse RT/PT, glossy RT/PT" for l in labs))
for v, bands in data.items():
    for b in ("near", "mid", "far", "farfield"):
        if b in bands:
            print(f"{v} {b} | " + " | ".join(f"{bands[b][l][0]}, {bands[b][l][1]}" if l in bands[b] else "-" for l in labs))
