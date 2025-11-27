import { AggregateBases, PolicyLevers } from "./types";

/**
 * Computes baseline VAT revenue.
 */
export function computeVatBaseline(
  bases: AggregateBases,
  baselineRate: number
): number {
  return bases.vatConsumptionBase * baselineRate;
}

/**
 * Computes reformed VAT revenue.
 *
 * The reform can adjust:
 * - vatRateDelta: change in rate (e.g. -0.025 for -2.5pp)
 * - vatBaseMultiplier: expansion of the base (e.g. 1.05 if more items are included)
 */
export function computeVatReform(
  bases: AggregateBases,
  baselineRate: number,
  levers: PolicyLevers
): number {
  const newRate = baselineRate + levers.vatRateDelta;
  const newBase = bases.vatConsumptionBase * levers.vatBaseMultiplier;
  return newBase * newRate;
}
