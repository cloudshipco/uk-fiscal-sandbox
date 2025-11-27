import { AggregateBases, PolicyLevers } from "./types";

/**
 * Computes reformed government spending.
 *
 * The spendingCutPercentOfGdp determines the size of the cut as a percentage of GDP.
 * For example, 3 means a 3% of GDP cut in spending.
 */
export function computeSpendingReform(
  bases: AggregateBases,
  levers: PolicyLevers
): number {
  const spendingBaseline = bases.totalSpendingBaseline;

  // Convert percentage of GDP cut to actual spending reduction
  const cutAmount = (levers.spendingCutPercentOfGdp / 100) * bases.gdp;

  return Math.max(0, spendingBaseline - cutAmount);
}
