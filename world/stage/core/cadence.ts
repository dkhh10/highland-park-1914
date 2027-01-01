// Even steps (D524). When the machine is busy with other programs the pictures of the story came after one, two or three refreshes of the screen by turns, and that unrest is seen as jerking, more than a lower rate is.
// So when many are late every second refresh is left out on purpose: thirty a second, evenly (or twenty, when even that is not kept), and half the work for the chip that others want too. Back when it has gone well for a while; each time that was too early the next try waits twice as long.

/** Share of late pictures in a stretch of SPAN seconds from which on it goes at half the rate, and from there at a third; at half the rate, the share up to which all is well; first and longest wait before the way back (s). TRY: so soon (s) it is seen that a step back up was too early; so a try costs little and may come often: with long waits the story went on at twenty when the machine had long been free. Choices. */
const MANY = 0.3, MOST = 0.4, FEW = 0.04, SPAN = 1.5, TRY = 0.6, WAIT = 3, LONGEST = 16;
/** Sixty a second is in time; at the full rate a faster screen gets a picture at every refresh. */
const FULL = 1 / 60;
export class Cadence {
  /** 1: as fast as the screen; 2: thirty a second; 3: twenty. */ steps = 1;
  private owed = 0; private t = 0; private span = 0; private n = 0; private late = 0; private well = 0; private wait = WAIT; private up = -1e9;
  /** Called at every refresh, `dt` (s) after the one before. How long the picture now due stands for; null: leave this refresh out. */
  due(dt: number): number | null {
    this.owed += dt; const step = this.steps * FULL; if (this.steps > 1 && this.owed < step - FULL * 0.4) return null;
    const real = this.owed; this.owed = 0; this.t += real; this.span += real; this.n++; if (real > step + FULL * 0.5) this.late++;
    if (this.span >= (this.t - this.up < SPAN ? TRY : SPAN)) {
      const share = this.late / this.n; this.well = share <= FEW ? this.well + this.span : 0; this.span = this.n = this.late = 0;
      if (this.steps < 3 && share >= (this.steps === 1 ? MANY : MOST)) { this.wait = this.t - this.up < 5 ? Math.min(LONGEST, this.wait * 2) : WAIT; this.steps++; this.well = 0; }
      else if (this.steps > 1 && this.well >= this.wait) { this.steps--; this.up = this.t; this.well = 0; }
    }
    return real;
  }
  /** The picture stood for a reason of its own (the page was hidden, a year was loaded). */
  forget(): void { this.owed = this.span = this.n = this.late = 0; }
}
