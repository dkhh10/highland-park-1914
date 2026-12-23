// Tells the visitor one thing at a time, when he is likely to want it, and never again once he has done it.
export interface GuideState { moved: number; year: string; changing: boolean; traced: boolean; led: boolean }
export type Hint = "walk" | "year" | "trace" | null;
/** Seconds: how long he may look before the next thing is offered, and how long an offer stays. */
const LOOK = 22, FAR = 9, AFTER = 13, STAY = 24;

export class Guide {
  private since = 0; private year: string | null = null;
  private stage: "walk" | "year" | "trace" | "done" = "walk";
  private shown = 0;
  update(dt: number, s: GuideState): Hint {
    this.year ??= s.year;
    if (s.led || s.changing) return null;
    this.since += dt;
    const next = (k: Guide["stage"]) => { this.stage = k; this.since = 0; this.shown = 0; };
    if (this.stage === "walk" && (s.moved > 2.5 || this.since > 40)) next("year");
    if (s.year !== this.year && (this.stage === "walk" || this.stage === "year")) next("trace");
    if (s.traced && this.stage === "trace") next("done");
    const offer = this.stage === "walk" ? this.since > 0.8 : this.stage === "year" ? this.since > LOOK || s.moved > FAR : this.stage === "trace" && this.since > AFTER;
    if (offer) this.shown += dt;
    if (this.stage === "trace" && this.shown > STAY) next("done");
    return offer && this.stage !== "done" ? this.stage : null;
  }
}
