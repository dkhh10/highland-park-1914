"""light-cleanse52: Mie asymmetry parameter g and scattering colour of the shop aerosol, plate-free.
Pure Python (no numpy). Bohren & Huffman (1983) BHMIE series for Q_ext, Q_sca and g of a sphere.
Inputs (all physical, none read from any photograph):
  oil mist droplets, diameter 0.5-3 um (docs/research/air_and_lamps.md sec. 3.3), m = 1.47 + 0i
    (mineral oil; estimate, 1.46-1.48);
  soot (black carbon) primary particles / small aggregates, diameter 0.05-0.3 um, m = 1.75 + 0.44i
    (common black-carbon value; estimate);
  mineral and iron-oxide dust, diameter 1-10 um, m = 1.53 + 0.003i (estimate).
Size distribution: uniform in log(diameter) over each range, number-weighted (estimate).
Mixture: equal EXTINCTION shares of absorbing (soot) and scattering (oil + dust, equal halves) parts, the
rule of shop_se.json singleScatterAlbedo_src50; g_mix = sum(sigma_s,i g_i) / sum(sigma_s,i).
Wavelengths: 450, 550, 660 nm (blue, green, red; the orthochromatic band is 400-560 nm).
Run: python3 -I docs/research/cleanse52_scripts/mie_g.py
"""
import cmath, math

def bhmie(x, m):
    nstop = int(x + 4 * x ** (1 / 3) + 2)
    y = m * x
    nmx = int(max(nstop, abs(y)) + 15)
    D = [0j] * (nmx + 1)
    for n in range(nmx - 1, 0, -1):
        en = n + 1
        D[n] = en / y - 1 / (D[n + 1] + en / y)
    psi0, psi1 = math.cos(x), math.sin(x)
    chi0, chi1 = -math.sin(x), math.cos(x)
    xi1 = complex(psi1, -chi1)
    qsca = qext = gsca = 0.0
    an1 = bn1 = None
    for n in range(1, nstop + 1):
        fn = (2 * n + 1) / (n * (n + 1))
        psi = (2 * n - 1) * psi1 / x - psi0
        chi = (2 * n - 1) * chi1 / x - chi0
        xi = complex(psi, -chi)
        an = ((D[n] / m + n / x) * psi - psi1) / ((D[n] / m + n / x) * xi - xi1)
        bn = ((D[n] * m + n / x) * psi - psi1) / ((D[n] * m + n / x) * xi - xi1)
        qsca += (2 * n + 1) * (abs(an) ** 2 + abs(bn) ** 2)
        qext += (2 * n + 1) * (an.real + bn.real)
        gsca += fn * (an.real * bn.real + an.imag * bn.imag)
        if an1 is not None:
            gsca += ((n - 1) * (n + 1) / n) * ((an1 * an.conjugate()).real + (bn1 * bn.conjugate()).real)
        psi0, psi1, chi0, chi1, xi1 = psi1, psi, chi1, chi, xi
        an1, bn1 = an, bn
    qsca *= 2 / x ** 2
    qext *= 2 / x ** 2
    g = gsca * 4 / (x ** 2 * qsca)
    return qext, qsca, g

def population(d0, d1, m, lam, steps=60):
    """Number-weighted, uniform in log d. Returns (sigma_ext, sigma_sca, g) per particle (um^2)."""
    se = ss = sg = 0.0
    for i in range(steps):
        d = d0 * (d1 / d0) ** ((i + 0.5) / steps)
        x = math.pi * d / lam
        qe, qs, g = bhmie(x, m)
        area = math.pi * d * d / 4
        se += qe * area; ss += qs * area; sg += qs * area * g
    return se / steps, ss / steps, sg / ss

POPS = {
    "oil": (0.5, 3.0, complex(1.47, 0.0)),
    "soot": (0.05, 0.3, complex(1.75, 0.44)),
    "dust": (1.0, 10.0, complex(1.53, 0.003)),
}
if __name__ == "__main__":
    # sanity check against a textbook point: water sphere x = 3, m = 1.33 -> g about 0.75 (BH table)
    print("check x=3 m=1.33: Qext %.3f Qsca %.3f g %.3f" % bhmie(3.0, complex(1.33, 0)))
    res = {}
    for lam in (0.45, 0.55, 0.66):
        r = {k: population(*v, lam) for k, v in POPS.items()}
        # equal extinction shares: absorbing part 0.5 (soot), scattering part 0.5 (oil 0.25, dust 0.25)
        share = {"soot": 0.5, "oil": 0.25, "dust": 0.25}
        sca = {k: share[k] * r[k][1] / r[k][0] for k in r}   # scattering per unit total extinction
        g = sum(sca[k] * r[k][2] for k in r) / sum(sca.values())
        w = sum(sca.values())
        res[lam] = (g, w)
        print("lambda %.2f um: " % lam + ", ".join("%s g %.3f albedo %.3f" % (k, r[k][2], r[k][1] / r[k][0]) for k in r)
              + "; mix g %.3f, albedo %.3f" % (g, w))
    # scattering colour at equal extinction (per-channel albedo ratio to green), and the spectral
    # dependence of each population's extinction cross-section (Angstrom-like ratios)
    for k, v in POPS.items():
        e = {lam: population(*v, lam)[0] for lam in (0.45, 0.55, 0.66)}
        print("%s extinction ratio R/G %.3f B/G %.3f" % (k, e[0.66] / e[0.55], e[0.45] / e[0.55]))
    print("mix albedo ratio R/G %.3f B/G %.3f" % (res[0.66][1] / res[0.55][1], res[0.45][1] / res[0.55][1]))
