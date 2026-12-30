// Worker of one plant: its simulation, and its choreography while it is brought to a moment (away.ts).
import { PlantHost, type SeekAway } from "./away";
import type { Film, Word } from "./reel";
import type { Request } from "../../../sim/worker/protocol";

const scope = globalThis as unknown as { onmessage: ((e: { data: unknown }) => void) | null; postMessage(m: unknown): void };
const host = new PlantHost((m) => scope.postMessage(m));
scope.onmessage = (e) => host.handle(e.data as Request | SeekAway | Film | Word);
