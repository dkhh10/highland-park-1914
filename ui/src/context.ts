// Late-bound handles shared by the panels: the actions and the read-only scenario data.

import type { Actions } from "./actions";
import type { ParamIndex } from "./data/params";

export const ctx = {
  actions: null as unknown as Actions,
  params: null as unknown as ParamIndex,
  /** Slice 2: teleport to an area ("Go to" in the top bar; ui/src/area.ts). */
  goTo: null as null | ((id: "magneto" | "johnR") => Promise<void>),
};
