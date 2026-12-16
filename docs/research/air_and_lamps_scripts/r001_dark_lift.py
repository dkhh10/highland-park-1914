"""R001 (NARA 1633486, continuous-tone print, daylight time exposure): print value of
known-dark objects against distance, for the air-clarity reading of
docs/research/air_and_lamps.md section 3.

Distances come from the committed camera world/cameras/R001.json (pinhole, plant feet) by
intersecting the pixel's ray with a plane: the floor (Z = 0.04 ft) at a pipe leg's flange,
or the far-row head plane Y = 152.8 ft (R001.corr.json 'far_row_heads') for caps and coats.
Print values are 8-bit scan grey / 255 after a 3x3 median (dust specks). No render of the
twin is used. Run: python3.13 r001_dark_lift.py
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from camlib import Cam, ROOT

PLATE = os.path.join(ROOT, 'docs/reference/photos/NARA_1633486_magneto-line-1913.jpg')
im = Image.open(PLATE).convert('L').filter(ImageFilter.MedianFilter(3))
A = np.asarray(im, dtype=float) / 255.0
cam = Cam('R001', im.width, im.height)
FT = 0.3048

# Black-painted pipe legs of the line (south legs and outer-rail posts), vertical.
# box = (u0, v0, u1, v1) around the pipe; depth from the flange on the floor.
legs = [
    ('leg A', (3030, 1700, 3110, 2400), (3068, 2540)),
    ('leg B', (3420, 1450, 3500, 1950), (3470, 2075)),
    ('leg C', (3650, 1300, 3730, 1700), (3700, 1790)),
    ('leg D', (3840, 1200, 3910, 1550), (3880, 1610)),
]
# Dark caps and coats of the far-row men; depth on the head plane Y = 152.8 ft at the
# box centre (men lean; +-1 ft in Y moves these by the 'dY' column).
dark = [
    ('spectacles man, cap', (2400, 480, 2600, 600)),
    ('spectacles man, waistcoat', (2120, 700, 2300, 900)),
    ('bent man, cap', (3040, 620, 3180, 740)),
    ('third man, cap', (3290, 640, 3430, 720)),
    ('moustache man, cap', (3390, 570, 3520, 620)),
    ('moustache man, coat', (3400, 770, 3540, 890)),
    ('far man 1, cap (blurred)', (3570, 600, 3670, 670)),
    ('far man 2, cap (blurred)', (3700, 610, 3790, 670)),
]


def stats(box):
    u0, v0, u1, v1 = box
    a = A[v0:v1, u0:u1]
    return np.percentile(a, 2), np.percentile(a, 5), np.median(a)


print('R001 plate %dx%d, camera f %.0f px' % (im.width, im.height, cam.f))
print('\nPipe legs: per-row minimum across the box, then median and p10 over rows')
for name, (u0, v0, u1, v1), (fu, fv) in legs:
    a = A[v0:v1, u0:u1]
    rowmin = a.min(axis=1)
    d = cam.hit_plane(fu, fv, 2, 0.04)
    print('%-8s dist %5.1f ft (%4.1f m)  rowmin median %.3f  p10 %.3f' % (
        name, d, d * FT, np.median(rowmin), np.percentile(rowmin, 10)))

print('\nCaps and coats (plane Y = 152.8 ft):')
for name, box in dark:
    u0, v0, u1, v1 = box
    uc, vc = (u0 + u1) / 2, (v0 + v1) / 2
    d = cam.hit_plane(uc, vc, 1, 152.8)
    dlo = cam.hit_plane(uc, vc, 1, 151.8)
    dhi = cam.hit_plane(uc, vc, 1, 153.8)
    p2, p5, med = stats(box)
    print('%-28s dist %5.1f ft (%4.1f m) [%4.1f-%4.1f m]  p2 %.3f  p5 %.3f  median %.3f' % (
        name, d, d * FT, dlo * FT, dhi * FT, p2, p5, med))

# Top band (top sixth of the frame: overhead shafting, girders, roof) against the lower
# two thirds, in five column bands. Distance: ray to a horizontal plane at the girder
# underside (Z = 10 ft, estimate, D155) and at 13 ft (valley, estimate), band centre.
print('\nTop sixth (v 0-470) and lower two thirds (v 940-2826), five column bands:')
H = A.shape[0]
for i in range(5):
    u0, u1 = i * A.shape[1] // 5, (i + 1) * A.shape[1] // 5
    top = A[0:470, u0:u1]
    low = A[940:H, u0:u1]
    uc = (u0 + u1) / 2
    d10 = cam.hit_plane(uc, 235, 2, 10.0) * FT
    d13 = cam.hit_plane(uc, 235, 2, 13.0) * FT
    print('band %d u %4d-%4d: top p2 %.3f p50 %.3f | low p2 %.3f | dist to Z10 %.1f m, Z13 %.1f m' % (
        i + 1, u0, u1, np.percentile(top, 2), np.median(top), np.percentile(low, 2), d10, d13))

# Plate-wide reference levels
print('\nPlate p0.5 %.3f, p1 %.3f, p99 %.3f, p99.9 %.3f, max %.3f' % tuple(
    np.percentile(A, q) for q in (0.5, 1, 99, 99.9, 100)))
