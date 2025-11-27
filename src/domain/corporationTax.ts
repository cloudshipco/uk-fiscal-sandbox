import {
  AggregateBases,
  PolicyLevers,
  ElasticityAssumptions,
} from "./types";
import { adjustBaseWithEti } from "./behaviour";

/**
 * Computes baseline corporation tax revenue.
 */
export function computeCorpBaseline(
  bases: AggregateBases,
  baselineRate: number
): number {
  return bases.corporationTaxBase * baselineRate;
}

/**
 * Computes reformed corporation tax revenue.
 *
 * The reform can adjust:
 * - corporationTaxRate: override the rate
 * - corporationAllowanceFactor: adjust for more generous capital allowances
 *   (values > 1 reduce revenue, < 1 increase it)
 * - ETI behavioural response
 */
export function computeCorpReform(
  bases: AggregateBases,
  baselineRate: number,
  levers: PolicyLevers,
  elasticities: ElasticityAssumptions
): number {
  const newRate = levers.corporationTaxRate ?? baselineRate;

  // Allowance factor reduces the effective tax base
  // Factor > 1 means more generous allowances, reducing revenue
  const allowanceAdjustment = 1 / levers.corporationAllowanceFactor;

  let adjustedBase = bases.corporationTaxBase * allowanceAdjustment;

  // Apply ETI if enabled
  if (levers.applyLafferResponse && elasticities.etiCorp) {
    const netOld = 1 - baselineRate;
    const netNew = 1 - newRate;
    adjustedBase = adjustBaseWithEti(adjustedBase, netOld, netNew, elasticities.etiCorp);
  }

  return adjustedBase * newRate;
}
