import { createHash } from "node:crypto";
import { SCENES } from "../../world/stage/story/scenes";
export interface Speaker { mix: Record<string, number>; speed: number; lang: string }
/** What a voice file was made from: the words and the voice. A test holds the files against the table by it. */
export const keyOf = (text: string, v: Speaker): string => createHash("sha256").update(JSON.stringify([text, Object.entries(v.mix).sort(), v.speed, v.lang])).digest("hex").slice(0, 16);

interface Said { scene: string | null; at: number; file: string }
/** When each line is said, by the rules of the player (audio/voice.ts): not before its second, not while another is spoken, not at all when its scene is over before that. Seconds of the story. */
export function placed<T extends Said>(lines: readonly T[], done: Record<string, { seconds: number }>, scenes: readonly { id: string; seconds: number }[] = SCENES): Map<T, { want: number | null; from: number | null; ends?: string }> {
  const out = new Map<T, { want: number | null; from: number | null; ends?: string }>(), begin = scenes.map((_, i) => scenes.slice(0, i).reduce((a, q) => a + q.seconds, 0)), no = (l: T) => scenes.findIndex((q) => q.id === l.scene); let free = 0;
  for (const l of lines) out.set(l, { want: null, from: null });
  for (const l of lines.filter((q) => q.scene !== null && no(q) >= 0).sort((a, b) => no(a) - no(b) || a.at - b.at)) {
    const want = begin[no(l)] + l.at, from = Math.max(want, free); if (from >= begin[no(l)] + scenes[no(l)].seconds) { out.set(l, { want, from: null }); continue; }
    const end = from + done[l.file].seconds; free = end + 0.5; out.set(l, { want, from, ends: scenes[begin.filter((b) => b <= end).length - 1].id + (end > begin[begin.length - 1] + scenes[scenes.length - 1].seconds ? ", after the end" : "") });
  }
  return out;
}
