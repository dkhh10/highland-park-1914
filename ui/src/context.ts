// Late-bound handles shared by the panels: the actions and the read-only scenario data.

import type { Actions } from "./actions";
import type { ParamIndex } from "./data/params";

export const ctx = {
  actions: null as unknown as Actions,
  params: null as unknown as ParamIndex,
};
