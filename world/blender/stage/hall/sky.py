"""Morning sky and sun of the hall; the same function as world/stage/hall/sky.ts."""
import numpy as np
A, B, C, DD, E = -1., -.32, 16., -3., .30   # CIE general sky type 13 (ISO 15469): clear, polluted atmosphere
HORIZONTAL = 14000 / 6000                    # estimate; 1 unit = 6,000 lux
SUN_OUTSIDE = 10.                            # normal irradiance outside, estimate 60,000 lux
SUN_COLOUR = (1.17, .97, .72)                # about 4,900 K, luminance 1 (estimate, low sun through city haze)


def cie(cz, cc):
    cz = np.maximum(cz, .02); cc = np.clip(cc, -1, 1); chi = np.arccos(cc)
    return (1 + A * np.exp(B / cz)) * (1 + C * (np.exp(DD * chi) - np.exp(DD * np.pi / 2)) + E * cc * cc)


def scale(sun):
    th = (np.arange(60) + .5) / 60 * np.pi / 2; ph = (np.arange(120) + .5) / 120 * 2 * np.pi; T, P = np.meshgrid(th, ph, indexing="ij")
    d = np.stack([np.sin(T) * np.cos(P), np.sin(T) * np.sin(P), np.cos(T)], -1)
    return HORIZONTAL / (cie(d[..., 2], d @ sun) * np.cos(T) * np.sin(T) * (np.pi / 120) * (2 * np.pi / 120)).sum()


def radiance(d, sun):
    """d (n,3) plant axes, z up."""
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t[:, None]
    cc = d @ sun; L = cie(d[:, 2], cc) * scale(sun)
    col = mix(mix(np.array([[.94, 1., 1.12]]), np.array([[.82, 1., 1.27]]), ss(.02, .75, d[:, 2])), np.array([[1.1, 1., .82]]), ss(.35, .98, cc) * .85)
    return col * L[:, None]
