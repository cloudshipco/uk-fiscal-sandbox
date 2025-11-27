/**
 * Adjusts a tax base using the Elasticity of Taxable Income (ETI) approach.
 *
 * When the net-of-tax rate changes, taxpayers adjust their reported income.
 * This function models that behavioural response using a constant elasticity formula:
 *   base_new = base_current * (netOfTaxRateNew / netOfTaxRateCurrent)^elasticity
 *
 * @param baseCurrent - Current taxable base (e.g. aggregate taxable income in a band)
 * @param netOfTaxRateCurrent - Current net-of-tax rate (1 - marginal tax rate)
 * @param netOfTaxRateNew - New net-of-tax rate after reform
 * @param elasticity - ETI parameter (higher = more responsive to tax changes)
 * @returns Adjusted taxable base after behavioural response
 */
export function adjustBaseWithEti(
  baseCurrent: number,
  netOfTaxRateCurrent: number,
  netOfTaxRateNew: number,
  elasticity: number
): number {
  if (elasticity === 0 || netOfTaxRateCurrent === 0) return baseCurrent;

  const ratio = netOfTaxRateNew / netOfTaxRateCurrent;
  const factor = Math.pow(ratio, elasticity);
  return baseCurrent * factor;
}

/**
 * Calculates the effective marginal tax wedge from multiple tax components.
 *
 * The total wedge is the combined rate of income tax, employee NI, and employer NI.
 * This represents the gap between what an employer pays and what an employee keeps.
 *
 * @param incomeTaxRate - Marginal income tax rate (e.g. 0.40 for 40%)
 * @param employeeNiRate - Employee NI rate at this income level
 * @param employerNiRate - Employer NI rate at this income level
 * @returns Combined marginal wedge, clamped between 0 and 0.99
 */
export function effectiveMarginalWedge(
  incomeTaxRate: number,
  employeeNiRate: number,
  employerNiRate: number
): number {
  const tau = incomeTaxRate + employeeNiRate + employerNiRate;
  return Math.min(Math.max(tau, 0), 0.99);
}
