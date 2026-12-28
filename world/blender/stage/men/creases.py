"""Creases of worn cotton as one more tiling layer of the fabrics (0.5 m): a shirt that was sat in, sweated in and dried on the line is never smooth (F-row "bodies like rubber").
Every crease is a short fold with a sharp crest that runs out at both ends; most run down or slantwise, as cloth hangs. R, G slope, B height. Invented, no picture used.
    creases.py            takes build/men/cache/fabrics.png (layers 0 to 6), writes assets/stage/men/fabrics.webp with layer 7"""
import os
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../.."); im = Image.open(os.path.join(R, "build/men/cache/fabrics.png")).convert("RGB"); n = im.size[0]; im = im.crop((0, 0, n, 7 * n))
M = 1024; rng = np.random.default_rng(1914); y, x = np.mgrid[0:M, 0:M] / M; h = np.zeros((M, M))
for size, count, amp in ((.30, 26, 1.), (.17, 80, .55), (.09, 210, .26)):
    for _ in range(count):
        cx, cy, t = rng.uniform(), rng.uniform(), rng.normal(0, .75) + (np.pi / 2 if rng.uniform() < .22 else 0); l = size * rng.uniform(.6, 1.3); w = l * rng.uniform(.07, .16); bend = rng.normal(0, .35) / l
        dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5; u, v = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t); u = u + bend * v * v * .5; w_ = w * (.55 + .9 * np.clip(v / l + .5, 0, 1)); sharp = np.where(u > 0, u / w_, -u / (w_ * rng.uniform(1.6, 3.)))
        h += amp * rng.choice([1, 1, -.7]) * w * np.exp(-np.minimum(sharp, 30) ** 1.25) * np.exp(-(2 * v / l) ** 4)
f = np.fft.fftfreq(M) * M; G = np.exp(-2 * (np.pi * 1.6 / M) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); h = np.fft.ifft2(np.fft.fft2(h) * G).real; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * M / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * M / 2; s = np.percentile(np.hypot(gx, gy), 99); lo = np.fft.ifft2(np.fft.fft2(h) * np.exp(-2 * (np.pi * .05) ** 2 * (f[:, None] ** 2 + f[None] ** 2))).real; b = (h - lo) / (3 * (h - lo).std())
a = np.stack([.5 - .5 * gx / s, .5 - .5 * gy / s, .5 + .5 * b], -1); q = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((n, n), 1); out = Image.new("RGB", (n, 8 * n)); out.paste(im, (0, 0)); out.paste(q, (0, 7 * n)); p = os.path.join(R, "assets/stage/men/fabrics.webp"); out.save(p, quality=88, method=5); q.save(os.path.join(R, "build/men/creases.png")); print(n, im.size, os.path.getsize(p) // 1000, "kB")
