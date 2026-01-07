import {
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  MarginalRatePoint,
  MarginalRateSchedule,
} from "./types";

/**
 * Computes the marginal income tax rate at a given income level.
 * Uses the delta method: tax(income+1) - tax(income)
 * This naturally captures the 60% effective rate in the PA taper region.
 */
function computeMarginalIncomeTaxRate(
  income: number,
  system: IncomeTaxSystem,
  levers: PolicyLevers
): number {
  const taxAt = (y: number): number => {
    if (y <= 0) return 0;

    const override = levers.incomeTaxRatesOverride ?? {};

    // Get rates (handle percentage vs decimal)
    const rates = {
      basic: override.basic !== undefined
        ? (override.basic > 1 ? override.basic / 100 : override.basic)
        : system.bands[0].rate,
      higher: override.higher !== undefined
        ? (override.higher > 1 ? override.higher / 100 : override.higher)
        : system.bands[1].rate,
      additional: override.additional !== undefined
        ? (override.additional > 1 ? override.additional / 100 : override.additional)
        : system.bands[2].rate,
    };

    // Personal allowance with taper (unless removePaTaper is true)
    let personalAllowance = system.personalAllowance;
    if (!levers.removePaTaper && y > system.paTaperStart) {
      const reduction = Math.floor((y - system.paTaperStart) / 2);
      personalAllowance = Math.max(0, personalAllowance - reduction);
    }

    const taxableIncome = Math.max(0, y - personalAllowance);

    let tax = 0;

    // Basic rate band (up to £50,270 taxable, which is £37,700 above PA)
    const basicBandTop = system.bands[0].upper! - system.personalAllowance;
    const basicBandIncome = Math.min(taxableIncome, basicBandTop);
    tax += basicBandIncome * rates.basic;

    // Higher rate band
    if (taxableIncome > basicBandTop) {
      const higherBandTop = system.bands[1].upper! - system.personalAllowance;
      const higherBandIncome = Math.min(taxableIncome - basicBandTop, higherBandTop - basicBandTop);
      tax += higherBandIncome * rates.higher;
    }

    // Additional rate band
    const additionalBandStart = system.bands[1].upper! - system.personalAllowance;
    if (taxableIncome > additionalBandStart) {
      const additionalBandIncome = taxableIncome - additionalBandStart;
      tax += additionalBandIncome * rates.additional;
    }

    return tax;
  };

  // Compute marginal rate using small increment
  const taxAtIncome = taxAt(income);
  const taxAtIncomePlus1 = taxAt(income + 1);

  return Math.max(0, taxAtIncomePlus1 - taxAtIncome);
}

/**
 * Gets the employee NI rate at a given income level.
 */
function getEmployeeNiRate(
  income: number,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): number {
  if (levers.abolishNi) return 0;

  if (income <= niSystem.employeePrimaryThreshold) {
    return 0;
  } else if (income <= niSystem.employeeUel) {
    return niSystem.employeeMainRate;
  } else {
    return niSystem.employeeUelRate;
  }
}

/**
 * Gets the employer tax rate at a given income level.
 */
function getEmployerTaxRate(
  income: number,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): number {
  if (income <= niSystem.employerSecondaryThreshold) {
    return 0;
  }

  // Use employmentTaxRate if set, otherwise employer NI (or 0 if abolished)
  if (levers.employmentTaxRate !== undefined && levers.employmentTaxRate !== null) {
    return levers.employmentTaxRate;
  } else if (levers.abolishNi) {
    return 0;
  } else {
    return niSystem.employerRate;
  }
}

export interface MarginalRateOptions {
  min?: number;
  max?: number;
  step?: number;
}

/**
 * Computes a marginal rate schedule over a grid of incomes.
 * Shows income tax, employee NI, employer tax, and combined rates.
 *
 * The schedule reveals the 60% marginal rate spike in the £100k-£125k region
 * when the PA taper is active (removePaTaper = false).
 */
export function computeMarginalRateSchedule(
  incomeTaxSystem: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers,
  options?: MarginalRateOptions
): MarginalRateSchedule {
  const min = options?.min ?? 0;
  const max = options?.max ?? 200_000;
  const step = options?.step ?? 1_000;

  const points: MarginalRatePoint[] = [];

  for (let income = min; income <= max; income += step) {
    const incomeTaxRate = computeMarginalIncomeTaxRate(income, incomeTaxSystem, levers);
    const employeeNiRate = getEmployeeNiRate(income, niSystem, levers);
    const employerTaxRate = getEmployerTaxRate(income, niSystem, levers);

    const combinedRate = incomeTaxRate + employeeNiRate;
    const labourWedge = incomeTaxRate + employeeNiRate + employerTaxRate;

    points.push({
      income,
      incomeTaxRate,
      employeeNiRate,
      employerTaxRate,
      combinedRate,
      labourWedge,
    });
  }

  return { points };
}
