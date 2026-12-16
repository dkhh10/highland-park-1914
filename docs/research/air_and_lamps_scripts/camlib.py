"""Pinhole camera from a committed world/cameras/*.json (plant frame, feet; roll 0,
centred principal point, as the files' 'operative' variant). Used only to turn plate
pixels into distances for the air-clarity reading in docs/research/air_and_lamps.md."""
import json, math, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))


def _sub(a, b): return [a[i] - b[i] for i in range(3)]
def _dot(a, b): return sum(a[i] * b[i] for i in range(3))
def _cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]


def _norm(a):
    n = math.sqrt(_dot(a, a))
    return [x / n for x in a]


class Cam:
    def __init__(self, name, width, height):
        d = json.load(open(os.path.join(ROOT, 'world', 'cameras', name + '.json')))
        p, t = d['position'], d['target']
        self.C = [p['X'], p['Y'], p['Z']]
        T = [t['X'], t['Y'], t['Z']]
        self.fwd = _norm(_sub(T, self.C))
        self.right = _norm(_cross(self.fwd, [0, 0, 1]))
        self.up = _cross(self.right, self.fwd)
        self.w, self.h = width, height
        self.f = (width / 2) / math.tan(math.radians(d['hfov_deg']) / 2)

    def project(self, P):
        v = _sub(P, self.C)
        z = _dot(v, self.fwd)
        return (self.w / 2 + self.f * _dot(v, self.right) / z,
                self.h / 2 - self.f * _dot(v, self.up) / z)

    def ray(self, u, v):
        x = (u - self.w / 2) / self.f
        y = -(v - self.h / 2) / self.f
        return _norm([self.fwd[i] + x * self.right[i] + y * self.up[i] for i in range(3)])

    def hit_plane(self, u, v, axis, value):
        """Distance (ft) along the ray to the plane coordinate[axis] == value."""
        r = self.ray(u, v)
        if abs(r[axis]) < 1e-9:
            return float('inf')
        s = (value - self.C[axis]) / r[axis]
        return s if s > 0 else float('inf')
