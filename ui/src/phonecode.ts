// Result code HP6/2 of the on-device performance run (`?perf=1`), as docs/interfaces/scorer.md
// "Changes in v0.5" and the reference encoder scorer/lib/phone.ts formatPhoneCode specify. The page
// cannot import the scorer module (Node imports); ui/test/phonecode.test.ts checks that a code made
// here is accepted by the scorer's own parser.

export const PHONE_CODE_VERSION = "HP6/2";

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 (IEEE 802.3, zlib) of the UTF-8 bytes of s, 8 upper-case hex digits. */
export function crc32Hex(s: string): string {
  let c = 0xffffffff;
  for (const b of new TextEncoder().encode(s)) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

/** The device line the page shows and `d` covers: "<w>x<h>@<dpr>; <userAgent>". */
export function deviceLine(screenW: number, screenH: number, dpr: number, userAgent: string): string {
  return `${screenW}x${screenH}@${dpr}; ${userAgent}`.trim().replace(/\s+/g, " ");
}

export interface PhoneCodeFields {
  commitShort: string;
  dirtyBuild: boolean;
  durationS: number;
  requestedS: number;
  frames: number;
  medianFps: number;
  low1Fps: number;
  p99Fps: number;
  maxFrameMs: number;
  longFrames: number;
  readyS: number | null;
  builtS: number | null;
  completeS: number | null;
  tier: string;
  backend: string;
  canvas: string;
}

/** The one-line code: fields joined by " | ", then `d` (device CRC) and `k` (CRC of the canonical fields). */
export function formatPhoneCode(v: PhoneCodeFields, device: string): string {
  const f1 = (x: number) => x.toFixed(1);
  const s = (x: number | null) => (x === null ? "-" : `${x.toFixed(1)}s`);
  const fields = [
    PHONE_CODE_VERSION, `c ${v.commitShort}${v.dirtyBuild ? "+" : ""}`, `dur ${f1(v.durationS)}/${Math.round(v.requestedS)}`, `n ${v.frames}`,
    `med ${f1(v.medianFps)}`, `low1 ${f1(v.low1Fps)}`, `p99 ${f1(v.p99Fps)}`, `max ${Math.round(v.maxFrameMs)}ms`, `long ${v.longFrames}`,
    `ready ${s(v.readyS)}`, `built ${s(v.builtS)}`, `complete ${s(v.completeS)}`, `${v.tier}/${v.backend}`, v.canvas,
    `d ${crc32Hex(device.trim().replace(/\s+/g, " "))}`,
  ];
  const canonical = fields.map((f) => f.replace(/\s+/g, "").toLowerCase()).join("|");
  return [...fields, `k ${crc32Hex(canonical)}`].join(" | ");
}
