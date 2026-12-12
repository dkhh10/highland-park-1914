"""Historian r10: recompute SHA-256 and licence/author lines of the four CC0 items (D055/D056).
Reads the packs as text only (never executes or copies them); prints a markdown table.
Run with: python3 -I build/hist_r10/provenance.py"""
import hashlib
import json
import os
import sys

PACKS = "/Users/dk/Projects/First Ford Factory 3D/build/vendor/mh_packs"
ITEMS = [("pants01", "toigo_wool_pants"), ("shoes01", "toigo_ankle_boots_male"),
         ("shirts01", "toigo_basic_tucked_t-shirt"), ("suits01", "toigo_male_suit_3")]
TEXT = (".mhclo", ".obj", ".mhmat")


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def lines(p, keys):
    out = []
    with open(p, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            low = line.lower()
            if any(k in low for k in keys):
                out.append(line.strip())
    return out


print("| file | bytes | licence line(s) | author line(s) | SHA-256 |")
print("|---|---|---|---|---|")
for pack, item in ITEMS:
    meta = json.load(open(os.path.join(PACKS, pack, "x", "packs", pack + ".json"))).get(item, {})
    sys.stderr.write("%s: manifest license=%r author=%r source=%r changed=%r\n" % (
        item, meta.get("license"), meta.get("author"), meta.get("source"), meta.get("changed")))
    d = os.path.join(PACKS, pack, "x", "clothes", item)
    for fn in sorted(os.listdir(d)):
        p = os.path.join(d, fn)
        is_text = fn.lower().endswith(TEXT)
        lic = lines(p, ["licen"]) if is_text else []
        au = lines(p, ["author"]) if is_text else []
        print("| `%s/x/clothes/%s/%s` | %d | %s | %s | `%s` |" % (
            pack, item, fn, os.path.getsize(p),
            " / ".join(lic) or "(none: binary)" if not is_text else (" / ".join(lic) or "(no licence line)"),
            " / ".join(au) or "-", sha(p)))
