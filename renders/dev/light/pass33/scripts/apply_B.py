"""Light pass 33 step B (D165 ruling 3): roof haze 0.008 per m, floor 0.003 per m, both relabelled
"estimate, bracketed". Text-level edit of world/lighting/shop_se.json (the file is hand-formatted).
  python3 build/p33/apply_B.py
"""
import json

P = "world/lighting/shop_se.json"
s = open(P).read()
old = '    "extinction_per_m": {"floor": 0.003, "roof": 0.012},\n'
assert s.count(old) == 1
new = (
    '    "extinction_per_m": {"floor": 0.003, "roof": 0.008},\n'
    '    "extinction_src": {"source": "estimate", "label": "estimate, bracketed", "confidence": "low", "ruling": "D165 ruling 3 (light pass 33)", '
    '"bracket": "docs/research/air_and_lamps.md section 3 (historian, documents only; no render of the twin used as evidence)", '
    '"floor": {"value_per_m": 0.003, "range_per_m": [0.001, 0.005], "reason": "Kept. R001 bench-height dark lift (pipe legs, black caps and coats at 4-10 m, committed camera R001.json, print curve bracketed L ~ v^k, k 1.2-2.2): extinction about 0.0002 to 0.004 per m at the model\'s albedo 0.5, an upper-side estimate since part of the lift is lighting; inside the physical bracket for machining oil mist, 0.001 to 0.02 per m (Mie efficiency 1-4 m2/g x 0.5-5 mg/m3, S363 NIOSH 1998 for the modern limit, 1913 concentration not sourced)."}, '
    '"roof": {"value_per_m": 0.008, "range_per_m": [0.003, 0.015], "previous_per_m": 0.012, "reason": "R001 top sixth (girder plane about 19-29 m away): darks lifted to 0.13-0.29, read as haze alone extinction about 0.003 to 0.012 per m; an upper bound, because the band of pulleys and girders 3-6 m from the lens is lifted as much (not haze: blurred belts and pulleys, overhead members lit from the glazing, veiling glare); the south-east block is most likely the 1911-12 \'new portion\' with underfloor supply at the columns and an air washer (S142 Colvin, S359 Chapman, 1913; low-medium for the identification). The previous 0.012 was fitted to plate ratios in light pass 12, before D082 (no parameter tuned to a plate ratio or brightness); 0.008 replaces it from evidence that uses no render of the twin. Keeping 0.012 would also have been defensible: the difference is inside the uncertainty."}, '
    '"conditions": "Both tied to singleScatterAlbedo 0.5: the plate constrains the scattering coefficient (extinction x albedo), not extinction alone. The stratification (roof about 2-4 x the floor) has no source and stays an estimate."},\n'
)
s = s.replace(old, new)
old_h = '    "history": "light pass 11: floor 0.002, roof 0.008 (extinction_pass11).'
assert s.count(old_h) == 1
s = s.replace(old_h, '    "history": "light pass 33: floor 0.003 (kept), roof 0.012 -> 0.008, both \'estimate, bracketed\' (extinction_src, D165 ruling 3). light pass 12: floor 0.003, roof 0.012 (extinction_pass12, fitted to plate ratios before D082, withdrawn as a basis). light pass 11: floor 0.002, roof 0.008 (extinction_pass11).')
old_p = '"extinction_pass12": "Light pass 12: floor 0.002 -> 0.003, roof 0.008 -> 0.012 per m (x 1.5; one value for every view; estimate, FITTED, PROVISIONAL'
assert s.count(old_p) == 1
s = s.replace(old_p, '"extinction_pass12": "SUPERSEDED in light pass 33 (D165 ruling 3; see extinction_src): kept as the record of how the 0.012 roof value was obtained, a fit to plate ratios before D082. Light pass 12: floor 0.002 -> 0.003, roof 0.008 -> 0.012 per m (x 1.5; one value for every view; estimate, FITTED, PROVISIONAL')
open(P, "w").write(s)
d = json.load(open(P))
print("haze", d["haze"]["extinction_per_m"], d["haze"]["extinction_src"]["label"])
