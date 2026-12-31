"""The three pieces as layers for the page (D558): every piece ends where the cut falls, and the page starts it as many bars before its end as the cut leaves room for.
  python tools/music/stems.py <main checkout>/build/clips <repo>/assets/stage/audio <work dir> <repo>/assets/stage/music [--only 1,2,3]
<work dir> holds bach_beats.npy and holst_beats.npy (t_bach.py, t_holst.py). Writes music_<k>.m4a: a click by which the page finds the beginning whatever a decoder puts before it,
then the layers one after the other, each from the bar on from which it may be needed, then a run of drums of half a bar that leads into a new layer. music.json says where each lies."""
import sys, os, json, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt
from make import *
from make import tim
OUT = sys.argv[4]; BARS = 17; FROM = [0, 3, 6, 9]; MARK, FIRST_AT, GAP, EARLY = .1, .5, .15, .03 # EARLY: a layer begins this much before its bar, for bows that start early
# loudness of the whole after each layer has come in, in its last bars (LUFS). The first is there at once: an entry has to be noticed on a telephone in a train, so it already has the tune and the pulse
STEPS = [-18.5, -17.3, -16.1, -15.]; BARE = -18.5 # and of the bare phrase
N = int(BARS * BAR * SR)
zlp = lambda x, f: sosfiltfilt(butter(4, f, "low", fs=SR, output="sos"), x, axis=0)
def layers_ours():
    _, _, s = ours(BARS, True, [0, 0, 0, 3, 6])
    return [near(.7 * s["bass"] + s["perc"] + 1.5 * s["mid"] + 1.9 * s["horn"]), near(s["high"] + s["perc2"]), near(s["brass"] + s["perc3"]), .8 * s["pad"] + s["perc4"] + above(.8 * s["high"] + .5 * s["horn"] + .6 * s["mid"])]
def near(x): return x + .6 * (hp(x, 500) - hp(x, 3500))
def shop(k, beats):
    """Drums and blows of the shop for a recording: layer 3 the drums, layer 4 iron. beats: quarters in a bar."""
    a, b = Track(N), Track(N); e = BAR / beats / 2
    for q in range(BARS):
        t0 = q * BAR; a.put(t0, hit("bdrum_ff_"), .2)
        for s in range(2 * beats): a.put(t0 + s * e, hit("LogDrumLo_MedM_v2", s), .6 if s % 2 == 0 else .3, .2)
        for s in range(beats): b.put(t0 + s * 2 * e, hit("Anvil_Hit1_v3"), .26 if s == 0 else .13, .1); a.put(t0 + (s + .5) * 2 * e, blow("tap", q + s, -20), 1, -.4)
        b.put(t0, hit("bdrum_fff"), .22); b.put(t0 + BAR / 2, hit("BrakeDrum1_Hammer_v2"), .14, .4)
    return hall(a.x, .3), hall(b.x, .3)
def above(x): return pb.Pedalboard([pb.PitchShift(12)])(hp(x, 250).T.astype(np.float32), SR).T.astype(float)[:len(x)] # an octave higher: heard where small loudspeakers play
def ride(y, a, b):
    """The recording on an even line from a to b (LUFS), its swells of a bar or two left as they are."""
    v = np.array([level(bars(y, max(0, q - 1.5), min(BARS, q + 2.5))) for q in range(BARS)]); return y * curve(N, [((q + .5) * BAR, np.interp(q, [8, 15], [a, b]) - v[q]) for q in range(BARS)])
def octave(x, f): return hp(zlp(pb.Pedalboard([pb.PitchShift(-12)])(zlp(x, f).T.astype(np.float32), SR).T.astype(float), 230), 35)[:len(x)]
def layers_of(y, corner, beats):
    """Of a recording: first all of it, nearer in the middle; then drums; then an octave below; then iron and its brightness raised."""
    y = np.pad(y, ((0, max(0, N - len(y))), (0, 0)))[:N]
    y = ride(y, STEPS[0], STEPS[0] + 2.4); a, b = shop(0, beats)
    return [near(hp(y, 60)), near(a), octave(y, 330) + .45 * above(y), b + .5 * hp(y, 2500)]
def bare(k):
    """The tune once, by one instrument: ours a horn; of the two others the recording's own beginning, where low brass has the ground alone, and the piano. Seconds after which it has come home."""
    n = int(9.2 * SR)
    if k == 1:
        t = Track(n); hn = bank("MOHorn"); q = 0.
        for name, d in [x for b in FIRST for x in b]: t.put(q * Q, cut(note(hn, midi(name), 0), d * Q, .14), 1., 0); q += d
        x, home = hall(hp(t.x, 90), .45, 2.4), 3.85
    else: a, home = {2: (1.0, 4.3), 3: (.25, 4.3)}[k]; x = rec(SM + ("/dl_holst/chaconne.ogg" if k == 2 else "/dl_bach/09.flac"))[int(a * SR):][:n].astype(float)
    x = near(x[:n]); i = max(0, int(np.argmax(abs(x).max(1) > .06 * abs(x[:4 * SR]).max())) - int(.01 * SR)); x = np.pad(x[i:], ((0, i), (0, 0))); return x * db(BARE - level(x[:int(home * SR)])), home
def layers_holst(): return layers_of(holst(BARS, True)[0], 420, 3)
def layers_bach():
    from make import WORK
    b = np.load(WORK + "/bach_beats.npy")[1:]; first = 32 - BARS + 1; a = (first - 1) * 4
    y = warp(rec(SM + "/dl_bach/09.flac"), b[a:a + BARS * 4 + 2], Q)[:N]; return layers_of(y * curve(len(y), [(0, 3), (len(y) / SR, 0)]), 420, 4)
def run():
    t = Track(int(BAR / 2 * SR) + SR)
    for s in range(8): t.put(s * S16, tim(45, s), db(-14 + 1.7 * s), .2)
    t.put(4 * S16, hit("BDrumNewhit_v7"), .1); return hall(t.x, .25, 1.2)[:int(BAR / 2 * SR)]
def bars(x, a, b): return x[int(a * BAR * SR):int(b * BAR * SR)]
def level(x): return lufs(x)[0]
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); path = OUT + "/music.json"; man = json.load(open(path)) if os.path.exists(path) else {"pieces": {}}
    man |= {"bar": BAR, "bars": BARS, "marker": MARK, "early": EARLY}
    for k in map(int, arg("--only", "1,2,3").split(",")):
        Ls = {1: layers_ours, 2: layers_holst, 3: layers_bach}[k](); Ls = [np.pad(x, ((0, max(0, N - len(x))), (0, 0)))[:N] for x in Ls]
        # each layer is given the gain at which the sum reaches the next step; the bars it is measured in are those in which it can be the newest
        total = np.zeros((N, 2)); got = []; whole = []
        for i, x in enumerate(Ls):
            a, b = [(5, 10), (8, 13), (9, 14), (13, 17)][i]; lo, hi = -40., 40.; goal = STEPS[i]
            for _ in range(14):
                g = (lo + hi) / 2
                if level(bars(total + x * db(g), a, b)) < goal: lo = g
                else: hi = g
            if i: g = max(g, goal - 9 - level(bars(x, a, b))) # every new layer is heard as one
            got.append(g); Ls[i] = x * db(g); total = total + Ls[i]; whole.append(round(level(bars(total, a, b)), 1)); print(k, NAMES[k], "layer", i + 1, "gain %.1f" % g, "whole %.1f LUFS" % whole[i], "alone %.1f" % level(bars(Ls[i], a, b)))
        lead = run(); lead *= db(-20 - level(np.pad(lead, ((0, SR), (0, 0)))))
        pk = abs(total).max(); print("   peak of the sum %.1f dB" % (20 * np.log10(pk)))
        file = [np.zeros((int(FIRST_AT * SR), 2))]; file[0][int(MARK * SR)] = .9; at = FIRST_AT; parts = []
        def add(x):
            global at
            x = x.copy(); n = int(.012 * SR); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-n:] *= np.linspace(1, 0, n)[:, None]; file.extend([x, np.zeros((int(GAP * SR), 2))]); w = at; at += (len(x) + int(GAP * SR)) / SR; return w
        for i, x in enumerate(Ls):
            i0 = int(FROM[i] * BAR * SR) - int(EARLY * SR); y = x[max(0, i0):]; y = np.pad(y, ((max(0, -i0), 0), (0, 0))); parts.append({"from": FROM[i], "at": round(add(y), 5), "len": round(len(y) / SR, 5)})
        led = {"at": round(add(lead), 5), "len": round(len(lead) / SR, 5)}
        solo, home = bare(k); one = {"at": round(add(solo), 5), "len": round(len(solo) / SR, 5), "home": home, "level": BARE}
        z = np.concatenate(file); top = abs(z[int(.4 * SR):]).max(); assert top < 1, top
        w = f"{WORK}/stems_{k}.wav"; sf.write(w, z, SR, subtype="PCM_24"); np.save(f"{WORK}/layers_{k}.npy", np.stack(Ls).astype(np.float32))
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", w, "-c:a", "aac", "-b:a", "128k", "-map_metadata", "-1", "-movflags", "+faststart", f"{OUT}/music_{k}.m4a"], check=True)
        man["pieces"][str(k)] = {"name": NAMES[k], "file": f"music_{k}.m4a", "layers": parts, "whole": whole, "lead": led, "bare": one}; print("   file %.0f s, %.1f MB" % (at, os.path.getsize(f"{OUT}/music_{k}.m4a") / 1e6))
    json.dump(man, open(path, "w"), indent=1)
