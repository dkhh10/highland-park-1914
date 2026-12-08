// Future-event list: a binary heap stored in a plain array so that it is part of the
// JSON-serialisable simulation state (snapshot/restore, stateHash).
// Order: (t, p, q) = (time in ms, priority, insertion sequence). Stable by construction.

export interface QItem {
  t: number; // integer ms
  p: number; // priority, lower first at equal time
  q: number; // insertion sequence, lower first at equal (t, p)
  type: string;
  [k: string]: unknown;
}

export interface QueueState {
  heap: QItem[];
  nextSeq: number;
}

export function newQueue(): QueueState {
  return { heap: [], nextSeq: 0 };
}

function less(a: QItem, b: QItem): boolean {
  if (a.t !== b.t) return a.t < b.t;
  if (a.p !== b.p) return a.p < b.p;
  return a.q < b.q;
}

export function qPush(qs: QueueState, item: Omit<QItem, "q">): QItem {
  if (!Number.isInteger(item.t)) throw new Error(`event time must be an integer ms, got ${item.t}`);
  const it = { ...item, q: qs.nextSeq++ } as QItem;
  const h = qs.heap;
  h.push(it);
  let i = h.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (!less(h[i], h[parent])) break;
    const tmp = h[i];
    h[i] = h[parent];
    h[parent] = tmp;
    i = parent;
  }
  return it;
}

export function qPeek(qs: QueueState): QItem | undefined {
  return qs.heap[0];
}

export function qPop(qs: QueueState): QItem | undefined {
  const h = qs.heap;
  if (h.length === 0) return undefined;
  const top = h[0];
  const last = h.pop() as QItem;
  if (h.length > 0) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < h.length && less(h[l], h[m])) m = l;
      if (r < h.length && less(h[r], h[m])) m = r;
      if (m === i) break;
      const tmp = h[i];
      h[i] = h[m];
      h[m] = tmp;
      i = m;
    }
  }
  return top;
}
