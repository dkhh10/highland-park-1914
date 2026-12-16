"""Grey levels of the pendant lamps visible in the plates, against the plate's own
references, for docs/research/air_and_lamps.md section 2. Scan grey / 255 after a 3x3 median.
Boxes were read off enlarged crops (build/airlamps/, not committed); coordinates are pixels
of the committed files named below. Run: python3.13 lamp_greys.py
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from camlib import ROOT

P = lambda f: os.path.join(ROOT, 'docs/reference', f)


def load(f):
    im = Image.open(P(f)).convert('L').filter(ImageFilter.MedianFilter(3))
    return np.asarray(im, dtype=float) / 255.0


def row(a, name, box):
    u0, v0, u1, v1 = box
    r = a[v0:v1, u0:u1]
    print('  %-44s p5 %.3f  median %.3f  p95 %.3f  max %.3f' % (
        name, np.percentile(r, 5), np.median(r), np.percentile(r, 95), r.max()))


def plate_refs(a, box=None):
    r = a if box is None else a[box[1]:box[3], box[0]:box[2]]
    print('  plate area: p1 %.3f  p50 %.3f  p99 %.3f  p99.9 %.3f  max %.3f' % tuple(
        np.percentile(r, q) for q in (1, 50, 99, 99.9, 100)))


print('R001 (NARA 1633486, photos/NARA_1633486_magneto-line-1913.jpg; daylight time exposure)')
a = load('photos/NARA_1633486_magneto-line-1913.jpg')
plate_refs(a)
row(a, 'dome 1 (nearest, top right): underside', (3157, 15, 3225, 37))
row(a, 'dome 1: lamp or socket A below the dome', (3232, 12, 3255, 60))
row(a, 'dome 1: lamp or socket B below the dome', (3287, 12, 3308, 55))
row(a, 'dome 1: background below it', (3170, 75, 3220, 105))
row(a, 'dome 2 (right): top surface (lit from above)', (3715, 277, 3775, 285))
row(a, 'dome 2: underside rim', (3690, 287, 3815, 300))
row(a, 'dome 2: lamp zone below the dome', (3720, 300, 3745, 322))
row(a, 'dome 2: background right of it', (3815, 310, 3855, 335))
row(a, 'dome 3 (far, top centre-right)', (2820, 440, 2860, 465))
row(a, 'reference: white sleeve, spectacles man', (2330, 1180, 2420, 1300))
# brightest 0.1 % of the top third of the frame: is anything blown up there?
top = a[:940, :]
print('  top third: p99.9 %.3f, max %.3f, pixels >= 0.98: %d' % (
    np.percentile(top, 99.9), top.max(), int((top >= 0.98).sum())))

print('\nR018 (LoC cph 3a21293, photos/LOC_cph3a21293_chassis-runoff-test-197.jpg; John R bldg)')
b = load('photos/LOC_cph3a21293_chassis-runoff-test-197.jpg')
plate_refs(b)
row(b, 'left dome: bowl interior', (935, 40, 1010, 70))
row(b, 'right dome: bowl', (1270, 95, 1330, 115))
row(b, 'window glazing right of the domes', (1190, 70, 1260, 110))
row(b, 'white tyre, nearest wheel', (555, 840, 580, 1000))

print('\nR017 (LoC cph 3a20510, photos/LOC_cph3a20510_chassis-line-runoff-755.jpg; John R bldg)')
c = load('photos/LOC_cph3a20510_chassis-line-runoff-755.jpg')
plate_refs(c)
row(c, 'long pale bar at the ceiling, upper left', (860, 45, 1030, 120))
row(c, 'white tyre, nearest wheel', (175, 850, 205, 1000))

print('\nR004 (S001 leaf 133 lower, photos/S001_leaf133_...jpg; halftone, about 150 ppi)')
d = load('photos/S001_leaf133_magneto-line-middle-and-east-end.jpg')
plate_refs(d, (145, 845, 820, 1195))
row(d, 'pale overhead blob, centre ("dome")', (460, 880, 500, 892))
row(d, 'pale overhead blob, left of centre', (396, 889, 428, 897))
row(d, 'pale overhead blob, right', (652, 888, 680, 895))
row(d, 'flywheel stacks, right (daylit pale metal)', (610, 975, 730, 1000))
row(d, 'paper margin (white of the page)', (40, 1300, 120, 1360))

print('\nR112 (S001 leaf 130 lower; flash, halftone)')
e = load('photos/S001_leaf130_piston-rod-north-bench-two-views.jpg')
plate_refs(e, (100, 750, 855, 1000))
row(e, 'disc reflector, underside', (315, 755, 410, 772))
row(e, 'below the disc (lamp position)', (350, 770, 375, 785))
