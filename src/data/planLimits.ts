// Rate limits for each API plan, from plan-limits.json. One row per plan, so a
// new plan is a data change: the Limits page and anything excerpting it update.
import plans from "./plan-limits.json";

export interface PlanLimit {
  plan: string;
  daily: number;
  burst: number;
  perMinute: number;
  intendedUse: string;
}

export const planLimits: PlanLimit[] = plans;
