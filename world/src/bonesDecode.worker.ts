// Worker of decodeBonesF32 (bonesPack.ts, fe-long-frames): inflates and converts one body's bone
// file to 32-bit floats off the main thread and transfers the result back.

import { decodeBonesHere } from "./bonesPack";

const scope = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; buf: ArrayBuffer; packed: boolean }>) => void) | null; postMessage: (m: unknown, t?: Transferable[]) => void };

scope.onmessage = (e) => {
  const { id, buf, packed } = e.data;
  decodeBonesHere(buf, packed).then(
    (f) => scope.postMessage({ id, f }, [f.buffer]),
    (err: unknown) => scope.postMessage({ id, error: String((err as Error)?.message ?? err) }),
  );
};
