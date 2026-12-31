"""The piece under the old film: from the 1914 hall to her line about the slave driver, cut dead before it."""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf
def film_mix(k, x, sec, layers):
    from __main__ import RATIO, SR, SM, CLIPS, WORK, OUT, db, dead, master, lufs, lp, hp
    FILM = CLIPS + "/story_7d9537a1"; A, B = 42.0, 89.0; JOLT = json.load(open(WORK + "/jolt.json"))["t"]; said = json.load(open(FILM + "/story.sound/report.json"))["film"]["spoken"]
    grid = os.environ.get("BASE") or SM + "/grid/film.wav"; base, sr = sf.read(grid if os.path.exists(grid) else FILM + "/story.sound/film.wav", always_2d=True); assert sr == SR
    base = base[int(A * SR):int(B * SR)]; n = len(base); m = np.zeros((n, 2)); at = int((JOLT - A) * SR); mus = dead(master(dead(x, sec), -16., ratio=RATIO[k]), sec); e = min(len(mus), n - at); m[at:at + e] = mus[:e]
    # under every line the music goes down by as much as that line needs to stand 11 dB over it (where words live, 300 to 4000 Hz), and comes back in about half a second
    r = lambda z, a, b: 10 * np.log10((z[int((a - A) * SR):int((b - A) * SR)] ** 2).mean() + 1e-12); sp = lambda z: hp(lp(z, 4000), 300)
    m *= db(-1.5); t = np.arange(n) / SR + A; d = np.zeros(n); u = np.zeros(n); M, V = sp(m), sp(base)
    for q in said:
        a, b = q["t"], q["t"] + q["seconds"]
        if a < A or b > B: continue
        e = np.clip(np.minimum((t - a + .28) / .22, (b + .65 - t) / .5), 0, 1); e = e * e * (3 - 2 * e); need = np.clip(11 - (r(V, a, b) - r(M, a, b)), 3, 18); d = np.maximum(d, e * need); u = np.maximum(u, e)
    mid = hp(lp(m, 4200), 450); m = (m - mid * (.2 * u)[:, None]) * db(-d * .9)[:, None]
    y = base + m; pk = abs(y).max(); y *= min(1, db(-1.5) / pk); w = f"{WORK}/under_{k}.wav"; sf.write(w, y, SR, subtype="PCM_24")
    out = f"{OUT}/music_{k}.mp4"
    clip = WORK + "/clip.mp4"
    if not os.path.exists(clip): subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(A), "-t", str(B - A), "-i", FILM + "/story.mp4", "-an", "-c:v", "libx264", "-threads", "3", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p", clip], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", clip, "-i", w, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], check=True)
    print(f"film {k}: base", os.path.basename(os.path.dirname(grid)) if os.path.exists(grid) else "old sound", "jolt", JOLT, "cut", round(JOLT + sec, 2), "LUFS, peak", lufs(y), "layers", [round(JOLT + q, 1) for q in layers])
    M, V = sp(m), sp(base)
    for q in said:
        a, b = q["t"], q["t"] + q["seconds"]
        if a > A and b < B: print("  row", q["row"], q["who"], "%.1f" % a, "voice %.0f, music %.0f, over it by %.0f dB" % (r(V, a, b), r(M, a, b), r(V, a, b) - r(M, a, b)))
    print("  music before the jolt %.0f, last second %.0f, after the cut %.0f dB" % (r(m, A, JOLT - .01), r(m, JOLT + sec - 1, JOLT + sec), r(m, JOLT + sec + .01, B)))
    print("  film before the jolt %.0f, after the cut, before her %.0f dB" % (r(base, JOLT - 1.5, JOLT - .1), r(base, JOLT + sec + .05, 84.3)))
