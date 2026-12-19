// Decoder of the packed bone-matrix textures (ui/build/bones_plugin.ts): inflate, then interleave
// the low and high byte planes, then add each value to the one a row earlier (mod 2^16). Returns
// the same RGBA16F halfs as the raw assets/char/vat/*.bones.bin.
//
// fe-long-frames: the page decodes a body's file to 32-bit floats off the main thread
// (decodeBonesF32, bonesDecode.worker.ts). On the main thread, unpacking and converting the
// 1.72 M halfs of one body took 70 to 80 ms of one task on a busy machine (Chrome trace, CPU
// samples in unpackBones and halfToFloat), five bodies in the first seconds after the first view.

export async function unpackBones(packed: ArrayBuffer): Promise<Uint16Array> {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate"));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.byteLength < 8 || dv.getUint32(0, true) !== 0x5a504248) throw new Error("bones.hpz: bad header");
  const row = dv.getUint32(4, true);
  const n = (buf.byteLength - 8) / 2;
  const lo = buf.subarray(8, 8 + n);
  const hi = buf.subarray(8 + n, 8 + 2 * n);
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const d = lo[i] | (hi[i] << 8);
    out[i] = i >= row ? (d + out[i - row]) & 0xffff : d;
  }
  return out;
}

/** IEEE half (binary16) to number; every half is exact in a float32. */
export function halfToFloat(h: number): number {
  const s = (h & 0x8000) >> 15;
  const e = (h & 0x7c00) >> 10;
  const f = h & 0x03ff;
  if (e === 0) return (s ? -1 : 1) * Math.pow(2, -14) * (f / 1024);
  if (e === 0x1f) return f ? NaN : (s ? -1 : 1) * Infinity;
  return (s ? -1 : 1) * Math.pow(2, e - 15) * (1 + f / 1024);
}

let lut: Float32Array | null = null;
/** The 65 536-entry table of every half's float value (halfToFloat), built once. */
export function halfTable(): Float32Array {
  if (!lut) {
    lut = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) lut[i] = halfToFloat(i);
  }
  return lut;
}
/** All halfs as floats through a 65 536-entry table (same values as halfToFloat). */
export function halfsToFloats(half: Uint16Array): Float32Array {
  const lut = halfTable();
  const out = new Float32Array(half.length);
  for (let i = 0; i < half.length; i++) out[i] = lut[half[i]];
  return out;
}

/** A body's bone file (packed .hpz or raw .bin) as 32-bit floats, on the calling thread. */
export async function decodeBonesHere(buf: ArrayBuffer, packed: boolean): Promise<Float32Array> {
  return halfsToFloats(packed ? await unpackBones(buf) : new Uint16Array(buf));
}

/** fe-crowd: a body's bone file (packed .hpz or raw .bin) as its RGBA16F halfs, on the calling thread. */
export async function decodeBonesHalfHere(buf: ArrayBuffer, packed: boolean): Promise<Uint16Array> {
  return packed ? unpackBones(buf) : new Uint16Array(buf);
}

// Declared locally: this module also type-checks without the DOM library (world/test, Node).
interface BonesWorker {
  onmessage: ((e: { data: { id: number; f?: Float32Array | Uint16Array; error?: string } }) => void) | null;
  onerror: (() => void) | null;
  postMessage(m: unknown, transfer: ArrayBuffer[]): void;
}
type WorkerCtor = new (url: URL, options: { type: "module"; name?: string }) => BonesWorker;
let worker: BonesWorker | null = null;
let workerFailed = false;
let nextId = 0;
const pending = new Map<number, { ok: (f: Float32Array | Uint16Array) => void; fail: (e: Error) => void }>();

/**
 * A body's bone file as 32-bit floats, decoded in a worker (the buffer is transferred: detached
 * here once posted). Where no worker can be started, decoded on this thread as before.
 */
export function decodeBonesF32(buf: ArrayBuffer, packed: boolean): Promise<Float32Array> {
  return decodeInWorker(buf, packed, false) as unknown as Promise<Float32Array>;
}

/**
 * fe-crowd: a body's bone file as its RGBA16F halfs (the bone texture's own format), unpacked in the
 * worker like decodeBonesF32, without the conversion to floats.
 */
export function decodeBonesHalf(buf: ArrayBuffer, packed: boolean): Promise<Uint16Array> {
  return decodeInWorker(buf, packed, true) as unknown as Promise<Uint16Array>;
}

function decodeInWorker(buf: ArrayBuffer, packed: boolean, half: boolean): Promise<Float32Array | Uint16Array> {
  const here = (b: ArrayBuffer): Promise<Float32Array | Uint16Array> => (half ? decodeBonesHalfHere(b, packed) : decodeBonesHere(b, packed));
  // The literal `new Worker(new URL(...), { type: "module" })` form is what Vite bundles as a worker chunk.
  const Worker = (globalThis as { Worker?: WorkerCtor }).Worker;
  if (!workerFailed && !worker && Worker) {
    try {
      const w = (worker = new Worker(new URL("./bonesDecode.worker.ts", import.meta.url), { type: "module", name: "bones" }));
      w.onmessage = (e) => {
        const p = pending.get(e.data.id);
        if (!p) return;
        pending.delete(e.data.id);
        if (e.data.f) p.ok(e.data.f);
        else p.fail(new Error(e.data.error ?? "bones worker failed"));
      };
      w.onerror = () => {
        // The worker did not start (or died): what it holds is decoded here instead.
        workerFailed = true;
        worker = null;
        for (const p of pending.values()) p.fail(new Error("bones worker failed"));
        pending.clear();
      };
    } catch {
      workerFailed = true;
      worker = null;
    }
  }
  if (!worker) return here(buf);
  const id = nextId++;
  const copy = buf.slice(0); // kept for the fallback if the worker fails
  const w = worker;
  return new Promise<Float32Array | Uint16Array>((ok, fail) => {
    pending.set(id, { ok, fail });
    w.postMessage({ id, buf, packed, half }, [buf]);
  }).catch(() => here(copy));
}
