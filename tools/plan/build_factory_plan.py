#!/usr/bin/env python3
"""Build docs/plan/factory_plan.html: the whole-plant build plan, drawn from world/layout/plant.json.

Usage: python3 tools/plan/build_factory_plan.py
The page's build status per block lives in the template (OVR table); footprints come from plant.json.
"""
import datetime
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
plant = json.loads((ROOT / "world/layout/plant.json").read_text())

keep = lambda e: {"id": e["id"], "name": e["name"], "footprint": e.get("footprint")}
data = {
    "buildings": [keep(b) for b in plant["buildings"] if b.get("footprint")],
    "departments": [keep(d) for d in plant["departments"] if d.get("footprint")],
    "lots": [keep(l) for l in plant["lots"] if l.get("footprint")],
}
# Values go into a <script>: escape "<" so no name can close the tag.
js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()

html = (ROOT / "tools/plan/factory_plan.template.html").read_text()
html = (html.replace("__PLANT__", js)
            .replace("__NDEPT__", str(len(data["departments"])))
            .replace("__GENERATED__", datetime.date.today().isoformat())
            .replace("__COMMIT__", commit or "unknown"))
out = ROOT / "docs/plan/factory_plan.html"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(f"wrote {out.relative_to(ROOT)} ({len(html)//1024} KiB, {len(data['buildings'])} buildings, {len(data['departments'])} departments)")
