import {
  AggregateBases,
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  ElasticityAssumptions,
} from "./types";
import { adjustBaseWithEti, effectiveMarginalWedge } from "./behaviour";

export interface IncomeTaxResult {
  total: number;
  byBand: Record<string, number>;
}

/**
 * Computes baseline income tax revenue from aggregate band bases and rates.
 */
export function computeIncomeTaxBaseline(
  bases: AggregateBases,
  system: IncomeTaxSystem
): IncomeTaxResult {
  const rates = {
    basic: system.bands[0].rate,
    higher: system.bands[1].rate,
    additional: system.bands[2].rate,
  };

  const byBand = {
    basic: bases.incomeTaxBaseBasic * rates.basic,
    higher: bases.incomeTaxBaseHigher * rates.higher,
    additional: bases.incomeTaxBaseAdditional * rates.additional,
  };

  const total = byBand.basic + byBand.higher + byBand.additional;
  return { total, byBand };
}

/**
 * Computes reformed income tax revenue, accounting for:
 * - Rate overrides
 * - NI abolition (changes the effective marginal wedge)
 * - ETI/Laffer behavioural responses
 */
export function computeIncomeTaxReform(
  bases: AggregateBases,
  system: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers,
  elasticities: ElasticityAssumptions
): IncomeTaxResult {
  const override = levers.incomeTaxRatesOverride ?? {};

  const currentRates = {
    basic: system.bands[0].rate,
    higher: system.bands[1].rate,
    additional: system.bands[2].rate,
  };

  // New rates: use override if provided, converting from percentage to decimal if needed
  const newRates = {
    basic: override.basic !== undefined
      ? (override.basic > 1 ? override.basic / 100 : override.basic)
      : currentRates.basic,
    higher: override.higher !== undefined
      ? (override.higher > 1 ? override.higher / 100 : override.higher)
      : currentRates.higher,
    additional: override.additional !== undefined
      ? (override.additional > 1 ? override.additional / 100 : override.additional)
      : currentRates.additional,
  };

  // Current NI rates by band
  const niEmployeeCurrent = {
    basic: niSystem.employeeMainRate,
    higher: niSystem.employeeMainRate,
    additional: niSystem.employeeUelRate,
  };

  const niEmployerCurrent = {
    basic: niSystem.employerRate,
    higher: niSystem.employerRate,
    additional: niSystem.employerRate,
  };

  // New NI rates (zero if abolished)
  const niEmployeeNew = levers.abolishNi
    ? { basic: 0, higher: 0, additional: 0 }
    : niEmployeeCurrent;

  // Employer rate: use employmentTaxRate if set, otherwise zero if abolished, else baseline
  const employerRateNew = levers.employmentTaxRate !== undefined && levers.employmentTaxRate !== null
    ? levers.employmentTaxRate
    : (levers.abolishNi ? 0 : niSystem.employerRate);
  const niEmployerNew = {
    basic: employerRateNew,
    higher: employerRateNew,
    additional: employerRateNew,
  };

  const baseMap = {
    basic: bases.incomeTaxBaseBasic,
    higher: bases.incomeTaxBaseHigher,
    additional: bases.incomeTaxBaseAdditional,
  };

  const etis = {
    basic: elasticities.etiBasic,
    higher: elasticities.etiHigher,
    additional: elasticities.etiAdditional,
  };

  const byBand: Record<string, number> = { basic: 0, higher: 0, additional: 0 };

  (["basic", "higher", "additional"] as const).forEach((band) => {
    const tauOld = effectiveMarginalWedge(
      currentRates[band],
      niEmployeeCurrent[band],
      niEmployerCurrent[band]
    );
    const tauNew = effectiveMarginalWedge(
      newRates[band],
      niEmployeeNew[band],
      niEmployerNew[band]
    );

    const netOld = 1 - tauOld;
    const netNew = 1 - tauNew;

    const baseNew = levers.applyLafferResponse
      ? adjustBaseWithEti(baseMap[band], netOld, netNew, etis[band])
      : baseMap[band];

    byBand[band] = baseNew * newRates[band];
  });

  const total = byBand.basic + byBand.higher + byBand.additional;
  return { total, byBand };
}
