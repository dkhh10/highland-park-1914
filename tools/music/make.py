"""Three pieces of music for rows 7 to 9 of the story (D527 to D529), each 30 s alone and once under the old film.
  python -I tools/music/make.py <clips> <sprite dir> <work dir> [--only 1,2,3] [--alone]
<clips>: build/clips of the main checkout (stage-music/dl_*, stage-music/grid/grid.wav, story_7d9537a1). Needs numpy scipy soundfile pedalboard, ffmpeg.
Time: a link of the simulated chain seats every 10/9 s on average (three lines, 3.333 s each): two quarters at 108. Bar 0 is the jolt."""
import sys, os, re, glob, json, subprocess
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt, fftconvolve
import pedalboard as pb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
CLIPS, SPRITE, WORK = sys.argv[1:4]; SM = CLIPS + "/stage-music"; VS = SM + "/dl_vsco"; OUT = SM
arg = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
SR = 48000; Q = 10 / 18; S16 = Q / 4; BAR = 4 * Q; PC = dict(zip("C C# D D# E F F# G G# A A# B".split(), range(12)))
rng = np.random.default_rng(1914)
db = lambda x: 10 ** (x / 20)
def midi(n): m = re.match(r"([A-G]#?)(-?\d)", n); return PC[m[1]] + 12 * (int(m[2]) + 1)

# ---- free samples (VSCO 2 CE, CC0): every name lies an octave below what sounds
def load(p):
    x, sr = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    return resample_poly(x, 160, 147, axis=0) if sr == 44100 else x
def bank(pat, group=lambda n: True):
    b = {}
    for p in sorted(glob.glob(f"{VS}/*{pat}*.wav")):
        g = re.search(r"_([A-G]#?)(\d)_v", p)
        if g and group(p): b.setdefault(PC[g[1]] + 12 * (int(g[2]) + 2), []).append(p)
    return b
cache = {}
def note(b, m, k, trim=None):
    """The nearest recorded note, moved to pitch m; starts 5 ms before the sound does."""
    key = min(b, key=lambda q: (abs(q - m), q)); p = b[key][k % len(b[key])]; c = (p, m)
    if c not in cache:
        x = load(p); e = np.convolve((x ** 2).mean(1), np.ones(480) / 480, "same"); on = max(0, int(np.argmax(e > e.max() * .08)) - 240); x = x[on:on + int(SR * 8)]
        r = 2 ** ((m - key) / 12)
        if m != key:
            u = resample_poly(x, 2, 1, axis=0); t = np.arange(0, len(u) - 2, 2 * r); i = t.astype(int); f = (t - i)[:, None]; x = u[i] * (1 - f) + u[i + 1] * f
        x = x / np.sqrt(np.convolve((x[:SR] ** 2).mean(1), np.ones(2400) / 2400, "same").max() + 1e-12) * .1
        cache[c] = x
    return cache[c]
class Track:
    def __init__(s, n): s.x = np.zeros((n, 2))
    def put(s, t, x, g=1., pan=0.):
        i = int(round(t * SR)); j = 0
        if i < 0: j, i = -i, 0
        n = min(len(x) - j, len(s.x) - i)
        if n > 0: a = (pan + 1) * np.pi / 4; s.x[i:i + n] += x[j:j + n] * g * np.array([np.cos(a), np.sin(a)]) * 1.414
def cut(x, sec, rel=.08):
    n = min(len(x), int((sec + rel) * SR)); y = x[:n].copy(); r = min(n, int(rel * SR)); y[-r:] *= np.cos(np.linspace(0, np.pi / 2, r))[:, None] ** 2; return y
def lp(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x, axis=0)
def hall(x, wet, sec=2.0):
    n = int(sec * SR * 1.1); r = np.random.default_rng(7); t = np.arange(n) / SR; ir = r.standard_normal((n, 2)) * np.exp(-6.9 * t / sec)[:, None]
    hi = r.standard_normal((n, 2)) * np.exp(-6.9 * t / (sec * .45))[:, None]; ir = lp(ir, 1800) + .5 * hp(hi, 1800); ir = hp(ir, 120); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    return x + wet * np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)

def hit(name, k=0):
    f = sorted(glob.glob(f"{VS}/*{name}*.wav")); p = f[k % len(f)]
    if p not in cache: cache[p] = load(p)
    return cache[p]

# ---- the factory's own blows (assets/stage/audio, made in code for the walk)
man = json.load(open(SPRITE + "/sprite.json"))
spr = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", SPRITE + "/sprite.mp3", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(float)
shift = np.argmax(abs(spr[:, 0]) > .3) / SR - man["marker"]
def blow(shot, k, level):
    p = man["shots"][shot][k % len(man["shots"][shot])]; i = int((p["at"] + shift) * SR); return spr[i:i + int(p["len"] * SR)] * db(level - p["db"])
def chain(n, t0=0., level=-17., till=1e9):
    """The jolt, then a link on every second quarter; it goes on when the music is cut."""
    t = Track(n)
    for s, d, l in (("slack", 0, 2), ("frame", .04, -2), ("slack", .28, -4)): t.put(t0 + d - .04, blow(s, 0, level + l))
    k = 0
    while t0 + k * 2 * Q < min(n / SR, till): t.put(t0 + k * 2 * Q, blow("link", k, level), 1, -.15); t.put(t0 + k * 2 * Q + .04, blow("linkdrop", k, level - 8), 1, .1); k += 1
    return hall(t.x, .25, 1.6)

# ---- 1: ours
CH = {"D": "D F# A", "G/D": "D G B", "D/F#": "F# A D", "G": "G B D", "E/G#": "G# B E", "Em": "E G B", "A": "A C# E", "Bm": "B D F#", "C": "C E G", "D/A": "A D F#", "G/A": "A B D G", "A7": "A C# E G"}
LAST = ["D/F#", "G", "E/G#", "A", "Bm", "C", "D/A", "G/A", "A7"]
# the tune: one shape, a step higher each time (note, quarters)
TUNE = [[("A3", 2), ("D4", 1.5), ("E4", .5)], [("D4", 3), ("B3", 1)], [("E4", 2), ("G#4", 1.5), ("A4", .5)], [("A4", 3), ("E4", 1)], [("F#4", 2), ("B4", 1.5), ("C#5", .5)], [("E5", 2), ("D5", 1), ("E5", 1)], [("F#5", 3), ("E5", .5), ("F#5", .5)], [("G5", 2), ("F#5", 1), ("G5", 1)], [("A5", 4)]]
FIRST = [[("A3", 2), ("D4", 1.5), ("E4", .5)], [("D4", 3), ("B3", 1)], [("G3", 2), ("B3", 1.5), ("D4", .5)], [("C#4", 3), ("E4", 1)]]
def tones(ch, lo, hi): return [m for m in range(lo, hi + 1) if m % 12 in [PC[q] for q in CH[ch].split()]]
def ours(bars, film, layers=None):
    """Layers: 0 bass and chain, 1 the sixteenths of the violas, 2 the horns' tune, 3 violins and blows, 4 everybody."""
    n = int(bars * BAR * SR); full = int(np.ceil(bars))
    form = (["D", "D", "D", "G/D"] + (["D/F#", "G", "Em", "A"] if film else []) + LAST)[:full]; tail = full - 9; L = layers or [0, 2, 4, tail + 3, tail + 6]
    cb, ce, vs, vi, hn, tb, tu, tp, cs, vl, bs, vb = [bank(q) for q in ("Contrabass_Spic", "Cello*_spic_", "Violas_spic", "VlnEns_Spic", "MOHorn", "tenortbn", "Tuba3", "SHTrumpet", "Cello*susvib", "VlnEns_susVib", "Contrabass_SusVib", "ViolaEns_susvib")]
    T = {k: Track(n) for k in "bass mid high horn brass pad perc perc2 perc3 perc4".split()}; j = lambda s=.005: rng.normal(0, s); v = lambda s=1.2: db(rng.normal(0, s)); cnt = 0
    for b, ch in enumerate(form):
        t0 = b * BAR; root = PC[CH[ch].split()[0]]; r = root + 36; r = r if r >= 38 or b >= tail + 3 else r + 12
        if ch == "C": r = 48 # it climbs to here, then falls to the lowest A
        if b >= tail + 6: r = 33
        nxt = form[b + 1] if b + 1 < full else ch; rise = b / full; up = PC[CH[nxt].split()[0]]
        fifth = 7 if b < 4 or ch in ("G", "A", "Bm", "C") else 12; walk = {True: r + fifth}.get(True)
        # bass: 3+3+2, answered by the fifth or the octave, and a step that leads into the next bar
        lead = min((m for m in range(r - 5, r + 13) if m % 12 == (up - (1 if up != root else 5)) % 12), key=lambda m: abs(m - r - 4))
        line = [(0, r, 1), (3, r, .7), (6, walk, .8), (8, r, .95), (11, r + 12, .7), (14, lead if b >= 3 else r + fifth, .8)]
        if b < 1: line = [(0, r, 1), (4, r, .6), (8, r, .85), (12, r, .6), (14, r + 7, .6)]
        for s, m, g in line:
            cnt += 1; a = g * db(-5 + 7 * min(1, rise * 1.5)) * v(); T["bass"].put(t0 + s * S16 + j(), cut(note(cb, m, cnt), .32, .12), a * 1.15, .15); T["bass"].put(t0 + s * S16 + j(), cut(note(ce, m + (12 if m < 36 else 0), cnt), .26, .1), a * .8, .3)
        # sixteenths of violas and cellos: chord tones, leaning on 3+3+2
        if b >= L[1]:
            k = tones(ch, 55, 72); idx = [0, 2, 1, 3, 1, 2, 0, 2, 3, 1, 2, 4, 2, 1, 3, 2] if b % 2 == 0 else [0, 1, 2, 3, 2, 1, 2, 3, 4, 2, 1, 3, 2, 4, 3, 1]; q0 = db(-13 + 6 * min(1, (b - L[1] + 1) / (full - L[1]) * 1.2))
            for s in range(16):
                cnt += 1; acc = 1 if s % 8 in (0, 3, 6) else .52; m = k[min(idx[s], len(k) - 1)]
                x = cut(note(vs, m, cnt), .15, .07); T["mid"].put(t0 + s * S16 + j(.004), x, q0 * acc * v(), -.35)
                if acc == 1 and b >= L[2]: T["mid"].put(t0 + s * S16 + j(.004), cut(note(ce, m - 12, cnt), .2, .08), q0 * .8 * v(), .4)
        # violins an octave higher, running against them
        if b >= L[3]:
            k = tones(ch, 67, 86); idx = [4, 3, 2, 3, 5, 3, 2, 4, 3, 2, 4, 5, 4, 3, 5, 4]; q0 = db(-12 + 5 * (b - L[3] + 1) / (full - L[3]))
            for s in range(16): cnt += 1; T["high"].put(t0 + s * S16 + j(.004), cut(note(vi, k[min(idx[s], len(k) - 1)], cnt), .13, .06), q0 * (1 if s % 8 in (0, 3, 6) else .5) * v(), -.55)
        # held chord
        if b >= L[2]:
            g = db(-15 + 9 * (b - L[2] + 1) / (full - L[2])); k = tones(ch, 50, 69)
            for i, m in enumerate(k[:5]): T["pad"].put(t0 - .05, cut(note(cs if m < 60 else vb, m, 0), BAR, .35), g * .7, (-.2 if m >= 60 else .35)); 
            T["pad"].put(t0 - .03, cut(note(bs, r, 0), BAR, .25), g * 1.0, .1)
        # the tune: horns, then violins and trumpet
        tune = (FIRST[b % 4] if film and (4 <= b < 8 or layers and b < 4) else TUNE[b - tail] if b >= tail else []); tq = 0.
        for name, d in tune:
            m = midi(name); t = t0 + tq * Q - .02; sec = d * Q; tq += d; g = db(-7 + 6 * (b - L[2] + 1) / (full - L[2]))
            if m <= 73: T["horn"].put(t + j(), cut(note(hn, m, 0), sec, .16), g * 1.25, -.4); T["horn"].put(t + .012, cut(note(hn, m - 12, 0), sec, .16), g * .7, -.2)
            elif b >= L[4]: T["horn"].put(t + j(), cut(note(hn, m - 12, 0), sec, .16), g * 1.25, -.4)
            if b >= L[3]: T["high"].put(t - .03, cut(note(vl, m if m > 66 else m + 12, 0), sec, .2), g * 1.0, -.45); T["high"].put(t - .03, cut(note(vb, m, 0), sec, .2), g * .6, 0)
            if b >= L[4] - 1: T["brass"].put(t, cut(note(tp, m if m <= 81 else m - 12, 0), sec, .12), g * .62, .3)
        # low brass at the widest: held, struck again on 3+3+2
        if b >= L[4]:
            for s, d in ((0, 3), (3, 3), (6, 2), (8, 3), (11, 3), (14, 2)):
                for m, bk in ((r + 12, tb), (r + 19, tb), (r + 24, tb), (r, tu)): T["brass"].put(t0 + s * S16 + j(.003), cut(note(bk, m, 0), d * S16 * .82, .07), .42 * (1 if s in (0, 8) else .75), .35)
        # blows of the shop, one more kind with every layer; drum
        P, P2, P3, P4 = (T["perc" + q] for q in ("", "2", "3", "4")); h = hit
        P.put(t0, h("BDrumNewhit_v7", b), .32 * db(-9 + 10 * rise))
        for s in range(0, 16, 1 if b >= L[3] else 2):
            if b >= 1: P.put(t0 + s * S16 + j(.003), h("LogDrumLo_MedM_v2", s), db(-3 + 5 * rise) * (1 if s % 8 in (0, 3, 6) else .45) * v(), .25)
        if b >= L[2]:
            for s in (4, 12): P2.put(t0 + s * S16, blow("tap", b + s, -25 + 4 * rise), 1, -.5)
        if b >= L[3]:
            for s in (3, 6, 11, 14): P3.put(t0 + s * S16, h("BrakeDrum1_Hammer_v2"), .22 * db(4 * rise) * v(), .5)
            P3.put(t0 + 8 * S16, h("BDrumNewhit_v7", 1), .22 * db(-6 + 8 * rise))
        if b >= L[4]:
            for s in (0, 8): P4.put(t0 + s * S16, h("Anvil_Hit1_v3"), .55 * v(), .1); P4.put(t0 + s * S16, h("bdrum_fff"), .26)
        # the drum runs up into each new layer
        if not layers and b + 1 in L[2:]:
            for s in range(8, 16): m = [38, 45][s % 2] if b + 1 < L[4] else 45; P.put(t0 + s * S16 + j(.003), tim(m, s), db(-16 + 1.6 * (s - 8)) * 1.0, .2)
        for s in ((0,) if b < L[2] else (0, 8, 14)): m = {33: 45}.get(r, r); m = m if 40 <= m <= 48 else m + 12 if m < 40 else m - 12; P.put(t0 + s * S16, tim(m, s), db(-9 + 8 * rise), .15)
    G = {"bass": 1.25, "mid": 2.3, "high": 1.3, "horn": .7, "brass": 1.35, "pad": .9, "perc": .9, "perc2": .9, "perc3": .9, "perc4": .9}; W_ = {"bass": .12, "mid": .3, "high": .4, "horn": .55, "brass": .45, "pad": .5, "perc": .28, "perc2": .28, "perc3": .28, "perc4": .28}
    # one breath before the widest: everybody stops for an eighth, only the room rings on
    i0, i1 = int((L[4] * BAR - 2 * S16) * SR), int(L[4] * BAR * SR) - 400
    for t in () if layers else T.values(): t.x[i0:i1] *= np.interp(np.arange(i1 - i0), [0, 900, i1 - i0], [1, 0, 0])[:, None]
    stems = {k: hall(hp(t.x, 32 if k[:4] in ("bass", "perc") else 90) * G[k], W_[k]) for k, t in T.items()}
    rise = curve(n, [(0, -1), (L[2] * BAR, -4), (L[3] * BAR, -3), (L[4] * BAR - .1, -1.5), (L[4] * BAR, 1), (n / SR, 1.5)])
    return sum(stems.values()) * rise, [q * BAR for q in L], stems
def tim(m, k):
    c = ("tim", m, k % 2)
    if c not in cache:
        x = load(sorted(glob.glob(f"{VS}/*Timpani1_Hit_v3*.wav"))[1 - k % 2])[:SR * 3]; r = 2 ** ((m - 42) / 12) # it sounds F#2, 90 Hz
        t = np.arange(0, len(x) - 2, r); i = t.astype(int); f = (t - i)[:, None]; x = x[i] * (1 - f) + x[i + 1] * f; cache[c] = x / abs(x).max() * .5
    return cache[c]

# ---- 2 and 3: recordings, moved beat by beat onto the grid
def rec(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32).reshape(-1, 2)
def warp(x, beats, step):
    """Beats of the recording (s) come to lie `step` apart. Pitch stays."""
    i = (beats * SR).astype(int); y = x[i[0]:i[-1]].T.copy(); f = np.empty(y.shape[1])
    d = np.diff(beats); d = np.convolve(np.pad(d, 1, "edge"), [.25, .5, .25], "valid"); d *= np.diff(beats).sum() / d.sum()
    for a in range(len(i) - 1): f[i[a] - i[0]:i[a + 1] - i[0]] = (beats[a + 1] - beats[a]) / step
    return pb.time_stretch(y.astype(np.float32), SR, stretch_factor=f, pitch_shift_in_semitones=0.0, high_quality=True, transient_mode="mixed").T.astype(float)
def ends(x, edge=.004): n = int(edge * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n)[:, None]; return x
def curve(n, pts): return db(np.interp(np.arange(n) / SR, *zip(*pts)))[:, None]
def holst(bars, film):
    b = np.load(WORK + "/holst_beats.npy"); stop = np.argmin(abs(b - 240.9)); nb = int(np.ceil(bars * 3)); a = stop - nb
    while a % 3 != 2: a -= 1
    n = int(bars * BAR * SR); y = warp(rec(SM + "/dl_holst/chaconne.ogg"), b[a:a + nb + 2], BAR / 3)[:n]; s = n / SR
    print("holst from", b[a], "to", b[a + nb]); return ends((hp(y, 30) + .5 * hp(y, 3000)) * curve(len(y), [(0, 5), (s * .5, 3), (s * .85, 0), (s, 0)])), [], {}
def bach(bars, film):
    b = np.load(WORK + "/bach_beats.npy")[1:]; first = 32 - int(np.floor(bars)); a = (first - 1) * 4; nb = int(np.ceil(bars * 4)); n = int(bars * BAR * SR)
    y = warp(rec(SM + "/dl_bach/09.flac"), b[a:a + nb + 2], Q)[:n]; s = n / SR; print("bach from bar", first, b[a], "to", b[a + nb])
    L = [0, 2, 5, 8, 10] if not film else [0, 3, 7, 11, 14]; t = np.arange(len(y)) / SR; m = lambda k, w=BAR: np.clip((t - (L[k] * BAR - w)) / w, 0, 1)[:, None]
    dark = lp(y, 420, 2) * 1.5; low = pb.Pedalboard([pb.PitchShift(-12)])(lp(y, 330, 4).T.astype(np.float32), SR).T.astype(float); low = hp(lp(low, 220), 35)[:len(y)]
    x = dark * (1 - m(1)) + y * m(1) + low * (1.1 * m(0, .01) + .9 * m(2) + .6 * m(4)); P = Track(len(y)); h = hit
    for q in range(int(np.ceil(bars))):
        t0 = q * BAR; P.put(t0, h("BDrumNewhit_v7", q), .16 * db(-6 + 9 * q / bars))
        if q >= L[2]:
            for k in (0, 3, 6, 8, 11, 14): P.put(t0 + k * S16, h("LogDrumLo_MedM_v2", k), .55, .2)
        if q >= L[3]:
            for k in (4, 12): P.put(t0 + k * S16, blow("tap", q + k, -22), 1, -.4); P.put(t0 + k * S16, h("BrakeDrum1_Hammer_v2"), .12, .4)
        if q >= L[4]:
            for k in (0, 8): P.put(t0 + k * S16, h("Anvil_Hit1_v3"), .22, .1); P.put(t0 + k * S16, h("bdrum_ff_"), .16)
    return ends(hall(x, .1, 1.6) + hall(P.x, .3)), [q * BAR for q in L], {}

# ---- loudness, mixing
def lufs(x):
    p = WORK + "/_l.wav"; sf.write(p, x, SR, subtype="FLOAT"); e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.split("Summary")[1]
    return float(re.search(r"I:\s+(-?[\d.]+)", e)[1]), float(re.search(r"Peak:\s+(-?[\d.]+)", e)[1])
def master(x, target, ceiling=-2., ratio=1.6):
    for _ in range(4):
        x = x * db(target - lufs(x)[0]); x = pb.Pedalboard([pb.Compressor(-12, ratio, 20, 200), pb.Limiter(ceiling, 120)])(x.T.astype(np.float32), SR).T.astype(float)
        if abs(target - lufs(x)[0]) < .2: break
    x = x * db(target - lufs(x)[0]); pk = abs(x).max(); return x * min(1, db(ceiling) / pk)
def dead(x, sec):
    """Cut in the middle of a bar: 6 ms, and nothing of it hangs on."""
    n = int(sec * SR); y = np.zeros_like(x); y[:n] = x[:n]; e = int(.006 * SR); y[n - e:n] *= np.linspace(1, 0, e)[:, None]; return y
PIECES = {1: ours, 2: holst, 3: bach}; NAMES = {1: "ours", 2: "holst", 3: "bach"}
RATIO = {1: 1.6, 2: 1.1, 3: 1.4} # the recordings are left to breathe
SHORT, LONG = 12.375, 16.875
if __name__ == "__main__":
    from under import film_mix
    for k in map(int, arg("--only", "1,2,3").split(",")):
        n = int(30.5 * SR); x, L, stems = PIECES[k](SHORT, False); x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]
        m = dead(master(dead(x, SHORT * BAR), -16., ratio=RATIO[k]), SHORT * BAR); sf.write(f"{WORK}/alone_{k}.wav", m, SR, subtype="FLOAT"); c = chain(n, .04, -19.); y = m + c * .8; y *= min(1, db(-1.5) / abs(y).max())
        fade = int(.6 * SR); y[-fade:] *= np.linspace(1, 0, fade)[:, None]; w = f"{WORK}/music_{k}_30s.wav"; sf.write(w, y, SR, subtype="PCM_24")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", w, "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", f"{OUT}/music_{k}_30s.m4a"], check=True)
        print(k, NAMES[k], "30 s: LUFS, peak", lufs(y), "layers at", [round(q, 1) for q in L])
        for a in range(0, 30, 3): print("%.0f" % (10 * np.log10((m[a * SR:(a + 3) * SR] ** 2).mean() + 1e-12)), end=" ")
        print()
        for q, s in stems.items(): print("   ", q, " ".join("%4.0f" % (10 * np.log10((s[int(a * SR):int((a + 3) * SR)] ** 2).mean() + 1e-12)) for a in range(0, 27, 3)))
        if "--alone" not in sys.argv: x, L, _ = PIECES[k](LONG, True); film_mix(k, x, LONG * BAR, L)
