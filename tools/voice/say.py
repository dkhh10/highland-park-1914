"""Speaks the narration of the story with Kokoro-82M on this machine. Called by tools/voice.sh; reads the job from a JSON file.

job: { model: folder of model.onnx and the voices, out: folder, lines: [{ text, file }], voice: { mix: { name: share }, speed, lang } }
Writes one WAV (24 kHz, mono) per line and prints file, seconds and the phonemes it has spoken.
A voice is a mean of the model's own style tables: no recording of a person goes in.
"""
import json, sys
from pathlib import Path
import numpy as np, onnxruntime as ort, soundfile as sf
from misaki import en, espeak
from kokoro_onnx.config import MAX_PHONEME_LENGTH, DEFAULT_VOCAB as VOCAB

job = json.loads(Path(sys.argv[1]).read_text())
home, v = Path(job["model"]), job["voice"]
british = v.get("lang", "a") == "b"
g2p = en.G2P(trf=False, british=british, fallback=espeak.EspeakFallback(british=british))
o = ort.SessionOptions(); o.intra_op_num_threads = 4
net = ort.InferenceSession(str(home / "model.onnx"), o, providers=["CPUExecutionProvider"])
total = sum(v["mix"].values())
style = sum(np.fromfile(home / f"{k}.bin", dtype=np.float32).reshape(-1, 1, 256) * (w / total) for k, w in v["mix"].items())
for line in job["lines"]:
    ph, _ = g2p(line.get("say", line["text"]))
    ids = [VOCAB[c] for c in ph if c in VOCAB][:MAX_PHONEME_LENGTH - 2]
    names = {i.name for i in net.get_inputs()}
    a = net.run(None, {("input_ids" if "input_ids" in names else "tokens"): np.array([[0, *ids, 0]], dtype=np.int64), "style": style[min(len(ids), len(style)) - 1].astype(np.float32), "speed": np.array([v.get("speed", 1.0)], dtype=np.float32)})[0].reshape(-1)
    sf.write(Path(job["out"]) / line["file"], a, 24000, subtype="PCM_16")
    print(json.dumps({"file": line["file"], "seconds": round(len(a) / 24000, 2), "phonemes": ph}, ensure_ascii=False))
