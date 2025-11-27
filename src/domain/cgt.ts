import {
  AggregateBases,
  IncomeTaxSystem,
  PolicyLevers,
  ElasticityAssumptions,
} from "./types";
import { adjustBaseWithEti } from "./behaviour";

/**
 * Computes baseline CGT revenue.
 */
export function computeCgtBaseline(
  bases: AggregateBases,
  baselineRate: number
): number {
  return bases.cgtRealisedBase * baselineRate;
}

/**
 * Computes reformed CGT revenue.
 *
 * If cgtEqualiseWithIncomeTax is true:
 * - Uses higher/additional income tax rates as the CGT rate
 * - Applies annual allowance reduction to base
 * - Applies real gain margin reduction (only real gains taxed)
 * - Optionally applies ETI behavioural response
 */
export function computeCgtReform(
  bases: AggregateBases,
  baselineRate: number,
  incomeTaxSystem: IncomeTaxSystem,
  levers: PolicyLevers,
  elasticities: ElasticityAssumptions
): number {
  if (!levers.cgtEqualiseWithIncomeTax) {
    // No CGT reform - return baseline
    return computeCgtBaseline(bases, baselineRate);
  }

  // Get the income tax rates (using overrides if provided)
  const override = levers.incomeTaxRatesOverride ?? {};
  const higherRate = override.higher !== undefined
    ? (override.higher > 1 ? override.higher / 100 : override.higher)
    : incomeTaxSystem.bands[1].rate;
  const additionalRate = override.additional !== undefined
    ? (override.additional > 1 ? override.additional / 100 : override.additional)
    : incomeTaxSystem.bands[2].rate;

  // Effective CGT rate is weighted average of higher/additional rates
  // (assuming most CGT is paid by higher-rate taxpayers)
  const effectiveCgtRate = (higherRate + additionalRate) / 2;

  // Reduce base by annual allowance proportion
  // Assumes some fraction of gains are below the allowance
  const allowanceFraction = levers.cgtAnnualAllowance > 0
    ? Math.max(0, 1 - (levers.cgtAnnualAllowance * 1e6) / bases.cgtRealisedBase)
    : 1;

  // Reduce base by real gain margin (only real gains above inflation taxed)
  // E.g. if margin is 0.03, assume ~30% of nominal gains are inflation
  const realGainFraction = Math.max(0.5, 1 - levers.cgtRealGainMargin * 10);

  let adjustedBase = bases.cgtRealisedBase * allowanceFraction * realGainFraction;

  // Apply ETI if enabled
  if (levers.applyLafferResponse && elasticities.etiCgt) {
    const netOld = 1 - baselineRate;
    const netNew = 1 - effectiveCgtRate;
    adjustedBase = adjustBaseWithEti(adjustedBase, netOld, netNew, elasticities.etiCgt);
  }

  return adjustedBase * effectiveCgtRate;
}
