import { AggregateBases, PolicyLevers } from "./types";

/**
 * Computes baseline energy levy revenue.
 */
export function computeEnergyBaseline(bases: AggregateBases): number {
  return bases.energyLevyRevenueBaseline;
}

/**
 * Computes reformed energy levy revenue.
 *
 * The energyLevyCutFraction determines how much of the levies are cut:
 * - 0: no cut
 * - 0.5: 50% cut
 * - 1: full abolition
 */
export function computeEnergyReform(
  bases: AggregateBases,
  levers: PolicyLevers
): number {
  const cutFraction = Math.min(Math.max(levers.energyLevyCutFraction, 0), 1);
  return bases.energyLevyRevenueBaseline * (1 - cutFraction);
}
