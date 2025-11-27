import { AggregateBases, PolicyLevers } from "./types";

/**
 * Computes baseline property tax revenue.
 */
export function computePropertyBaseline(
  bases: AggregateBases,
  baselineRate: number
): number {
  return bases.propertyTaxBase * baselineRate;
}

/**
 * Computes reformed property tax revenue.
 *
 * The propertyProgressivityFactor adjusts how progressive the tax is:
 * - Factor = 1: no change
 * - Factor > 1: more progressive (higher bands pay more, lower pay less)
 *              Overall revenue roughly neutral if factor is close to 1
 * - Factor < 1: less progressive
 *
 * For simplicity, we model this as a revenue-neutral shift:
 * higher progressivity doesn't change total revenue in this model.
 */
export function computePropertyReform(
  bases: AggregateBases,
  baselineRate: number,
  levers: PolicyLevers
): number {
  // Revenue-neutral progressivity adjustment
  // The factor slightly adjusts total yield based on distribution assumptions
  const yieldMultiplier = 1 + (levers.propertyProgressivityFactor - 1) * 0.1;

  return bases.propertyTaxBase * baselineRate * yieldMultiplier;
}
