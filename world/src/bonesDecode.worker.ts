// Worker of decodeBonesF32 (bonesPack.ts, fe-long-frames): inflates and converts one body's bone
// file to 32-bit floats off the main thread and transfers the result back.

import { decodeBonesHalfHere, decodeBonesHere } from "./bonesPack";

const scope = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; buf: ArrayBuffer; packed: boolean; half?: boolean }>) => void) | null; postMessage: (m: unknown, t?: Transferable[]) => void };

scope.onmessage = (e) => {
  const { id, buf, packed, half } = e.data;
  // fe-crowd: half = the RGBA16F halfs as they are (the bone texture's format), else 32-bit floats.
  (half ? decodeBonesHalfHere(buf, packed) : decodeBonesHere(buf, packed)).then(
    (f) => scope.postMessage({ id, f }, [f.buffer]),
    (err: unknown) => scope.postMessage({ id, error: String((err as Error)?.message ?? err) }),
  );
};
