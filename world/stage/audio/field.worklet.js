// Audio thread of the stage's sound. Two processors:
//   hp-field   mixes every blow that got no place of its own: hundreds a second, each a grain of
//              the sprite with its own pan, low-pass and share of the room. Output 0 is the direct
//              sound (stereo), output 1 what goes to the hall's reverberation (stereo).
//   hp-master  a look-ahead limiter, so that a pile-up of blows never clips.
// Plain JavaScript: loaded as text and handed to addModule() as a Blob, the same in the dev
// server, the build and the offline renderer.

const MAX = 192, ROW = 14, IN = 11;

class Field extends AudioWorkletProcessor {
  constructor() {
    super();
    this.data = null;
    this.n = 0;
    // one row per grain: pos, step, end, gainL, gainR, sendL, sendR, lp, z, attack, age, wait, hp, zh
    this.g = new Float64Array(MAX * ROW);
    this.level = 1;
    this.goal = 1;
    this.glide = 0.001;
    this.queue = [];
    this.dropped = 0;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.data) this.data = m.data;
      if (m.grains) this.queue.push(m.grains);
      if (m.fade !== undefined) { this.goal = m.fade; this.glide = 1 - Math.exp(-1 / (sampleRate * m.tau)); }
      if (m.clear) { this.n = 0; this.queue.length = 0; }
      if (m.ping !== undefined) this.port.postMessage({ pong: m.ping, playing: this.n, dropped: this.dropped });
    };
  }

  add(a, i) {
    // [when, at, len, rate, gainL, gainR, sendL, sendR, lp, attack, hp]
    const g = this.g;
    let k = this.n;
    if (k >= MAX) {
      // full: the quietest one goes, unless the new one is quieter still
      let q = Infinity;
      for (let j = 0; j < MAX; j++) { const o = j * ROW, v = (g[o + 5] + g[o + 6] + g[o + 3] + g[o + 4]) * (1 - g[o] / Math.max(1, g[o + 2])); if (v < q) { q = v; k = j; } }
      this.dropped++;
      if (q > a[i + 4] + a[i + 5] + a[i + 6] + a[i + 7]) return;
    } else this.n++;
    const o = k * ROW, at = a[i + 1] * sampleRate;
    g[o] = at;
    g[o + 1] = a[i + 3];
    g[o + 2] = Math.min(this.data.length - 2, at + a[i + 2] * sampleRate);
    g[o + 3] = a[i + 4]; g[o + 4] = a[i + 5]; g[o + 5] = a[i + 6]; g[o + 6] = a[i + 7];
    g[o + 7] = 1 - Math.exp((-2 * Math.PI * Math.min(a[i + 8], sampleRate * 0.45)) / sampleRate);
    g[o + 8] = 0;
    g[o + 9] = 1 / Math.max(1, a[i + 9] * sampleRate);
    g[o + 10] = 0;
    g[o + 11] = Math.max(0, Math.round((a[i] - currentTime) * sampleRate));
    g[o + 12] = 1 - Math.exp((-2 * Math.PI * a[i + 10]) / sampleRate);
    g[o + 13] = 0;
  }

  process(_in, out) {
    const [dl, dr] = out[0], [sl, sr] = out[1], N = dl.length;
    if (this.data && this.queue.length) {
      for (const a of this.queue) for (let i = 0; i < a.length; i += IN) this.add(a, i);
      this.queue.length = 0;
    }
    const g = this.g, D = this.data;
    for (let k = 0; k < this.n; k++) {
      const o = k * ROW;
      let pos = g[o], z = g[o + 8], zh = g[o + 13], age = g[o + 10], wait = g[o + 11];
      const step = g[o + 1], end = g[o + 2], a = g[o + 3], b = g[o + 4], c = g[o + 5], d = g[o + 6], lp = g[o + 7], rise = g[o + 9], hp = g[o + 12];
      let i = 0;
      if (wait > 0) { const w = Math.min(N, wait); wait -= w; i = w; }
      for (; i < N && pos < end; i++) {
        const p = pos | 0, f = pos - p, x = D[p] + (D[p + 1] - D[p]) * f;
        z += lp * (x - z);
        zh += hp * (z - zh);
        const v = age < 1 ? (z - zh) * age : z - zh;
        age += rise;
        dl[i] += v * a; dr[i] += v * b; sl[i] += v * c; sr[i] += v * d;
        pos += step;
      }
      if (pos >= end) {
        // the last grain takes this place
        this.n--;
        if (k < this.n) { g.copyWithin(o, this.n * ROW, this.n * ROW + ROW); k--; }
        continue;
      }
      g[o] = pos; g[o + 8] = z; g[o + 13] = zh; g[o + 10] = age; g[o + 11] = wait;
    }
    let l = this.level;
    for (let i = 0; i < N; i++) { l += this.glide * (this.goal - l); dl[i] *= l; dr[i] *= l; sl[i] *= l; sr[i] *= l; }
    this.level = l;
    return true;
  }
}
registerProcessor("hp-field", Field);

class Master extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = (o && o.processorOptions) || {};
    this.top = p.ceiling || 0.8;
    this.look = Math.round(0.004 * sampleRate);
    this.size = this.look + 1;
    this.l = new Float32Array(this.size); this.r = new Float32Array(this.size);
    this.i = 0;
    this.gain = 1;
    this.hold = 0;
    this.fall = 1 - Math.exp(-3 / this.look);
    this.rise = 1 - Math.exp(-1 / (0.16 * sampleRate));
    this.want = 1;
    this.least = 1;
    this.port.onmessage = () => { this.port.postMessage({ least: this.least }); this.least = 1; };
  }
  process(input, output) {
    const I = input[0], [ol, or] = output[0];
    if (!I.length) return true;
    const il = I[0], ir = I[1] || I[0], top = this.top, knee = top * 0.6;
    for (let k = 0; k < ol.length; k++) {
      const a = il[k], b = ir[k], p = Math.max(Math.abs(a), Math.abs(b));
      // above the knee the level is bent softly towards the ceiling
      const need = p <= knee ? 1 : (knee + (top - knee) * (1 - Math.exp(-(p - knee) / (top - knee)))) / p;
      if (need <= this.want) { this.want = need; this.hold = this.look; } else if (this.hold > 0) this.hold--; else this.want += this.rise * (need - this.want);
      this.gain += (this.want < this.gain ? this.fall : this.rise) * (this.want - this.gain);
      if (this.gain < this.least) this.least = this.gain;
      this.l[this.i] = a; this.r[this.i] = b;
      this.i = (this.i + 1) % this.size;
      const g = this.gain, x = this.l[this.i] * g, y = this.r[this.i] * g;
      ol[k] = x > top ? top : x < -top ? -top : x;
      or[k] = y > top ? top : y < -top ? -top : y;
    }
    return true;
  }
}
registerProcessor("hp-master", Master);
