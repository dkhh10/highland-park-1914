// Where the paid time of a line goes, aggregated over its stations and seeds: shares of
// assigned worker-time (working, blocked, starved/idle, waiting for parts, allowance), plus
// line stops, stopped share and follow events of paced lines. Reported in the round file and
// the calibration report so the cause of each KPI miss is visible. Not scored.

import type { KpiReport } from "../../sim/src/index";
import { mean } from "./formula";

export interface Breakdown {
  units: number;
  work: number;
  blocked: number;
  starved: number;
  waitPart: number;
  allowance: number;
  stops: number;
  stoppedShare: number;
  follows: number;
  bottleneck: string | null;
}

export function breakdownOf(ks: KpiReport[]): Breakdown {
  const share = (f: (s: KpiReport["stations"][number]) => number) =>
    mean(ks.map((k) => {
      const tot = k.stations.reduce((a, s) => a + s.workerMinutes, 0);
      return tot > 0 ? k.stations.reduce((a, s) => a + f(s) * s.workerMinutes, 0) / tot : 0;
    }));
  const tr = (f: (t: KpiReport["transports"][number]) => number) => mean(ks.map((k) => k.transports.reduce((a, t) => a + f(t), 0)));
  return {
    units: mean(ks.map((k) => k.throughput.units)),
    work: share((s) => s.utilisation),
    blocked: share((s) => s.blockedShare),
    starved: share((s) => s.starvedShare),
    waitPart: share((s) => s.waitPartShare),
    allowance: share((s) => s.allowanceShare),
    stops: tr((t) => t.stops),
    stoppedShare: tr((t) => t.stoppedShare),
    follows: tr((t) => t.follows),
    bottleneck: ks[0] ? (ks[0].bottleneck.stationId ?? ks[0].bottleneck.transportId) : null,
  };
}
