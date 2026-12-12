"""Historian r10 task 3: list values in world/materials/library.json that carry no source id and no
`estimate` mark. Read-only. A value counts as covered when the object holding it, or any ancestor
object, has a `src` (or `*src*`/`source` key) whose source is an S-id or 'estimate'.
Run: python3 -I build/hist_r10/audit_library.py <repo root>"""
import json
import os
import re
import sys

root = sys.argv[1]
lib = json.load(open(os.path.join(root, "world/materials/library.json")))
sources_md = open(os.path.join(root, "docs/sources.md")).read()
known = set(re.findall(r"\*\*(S\d{3})", sources_md)) | set(re.findall(r"^- \*\*(S\d{3})", sources_md, re.M))


def src_ok(obj):
    """-> (has_src, list of source ids/marks found directly on obj)"""
    marks = []
    for k, v in obj.items():
        if k == "src" or k == "source":
            if isinstance(v, dict):
                s = v.get("source")
                if s:
                    marks.append(str(s))
                for kk, vv in v.items():  # nested e.g. colour: {source: estimate}
                    if isinstance(vv, dict) and "source" in vv:
                        marks.append(str(vv["source"]))
            elif isinstance(v, str):
                marks.append(v)
    return marks


uncovered, bad_ids, report = [], [], []


def walk(node, path, covered):
    if isinstance(node, dict):
        marks = src_ok(node)
        for m in marks:
            for sid in re.findall(r"S\d{3}", m):
                if sid not in known:
                    bad_ids.append((path, sid))
            if not (re.search(r"S\d{3}", m) or "estimate" in m.lower() or m.startswith("docs/")):
                bad_ids.append((path, "unrecognised source: %r" % m))
        here = covered or bool(marks)
        for k, v in node.items():
            if k in ("src", "source", "notes", "description", "note", "reason", "why") or k.endswith("_why"):
                continue
            walk(v, path + "." + k if path else k, here)
    elif isinstance(node, list):
        if node and all(isinstance(x, (int, float)) for x in node):
            if not covered:
                uncovered.append((path, node))
            return
        for i, v in enumerate(node):
            walk(v, "%s[%s]" % (path, (v.get("id") if isinstance(v, dict) and "id" in v else i)), covered)
    elif isinstance(node, (int, float)) and not isinstance(node, bool):
        if not covered:
            uncovered.append((path, node))


walk(lib, "", False)
print("UNCOVERED numeric values (no src/estimate on the object or any ancestor): %d" % len(uncovered))
for p, v in uncovered:
    print("  %s = %s" % (p, v))
print("SOURCE IDS not resolved in docs/sources.md or unrecognised marks: %d" % len(bad_ids))
for p, s in bad_ids:
    print("  %s: %s" % (p, s))
