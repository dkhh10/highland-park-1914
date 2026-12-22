"""Point in polygon (even-odd), vectorised."""
import numpy as np


def inside(B, P):
    x, y = P[:, 0], P[:, 1]; r = np.zeros(len(P), bool); a = B; b = np.roll(B, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, b):
        c = (y0 > y) != (y1 > y); 
        if y1 != y0: r ^= c & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return r
