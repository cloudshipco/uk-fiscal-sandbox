export interface Band {
  lower: number | null;
  upper: number | null;
  rate: number; // e.g. 0.45 for 45%
}

export interface IncomeTaxSystem {
  bands: Band[];             // ordered, must cover full range
  personalAllowance: number; // e.g. 12570
  paTaperStart: number;      // 100000
  paTaperEnd: number;        // 125140
}

export interface NationalInsuranceSystem {
  employeeMainRate: number;         // 0.08
  employeeUelRate: number;          // 0.02
  employeePrimaryThreshold: number; // ~12k
  employeeUel: number;              // 50270
  employerRate: number;             // 0.15
  employerSecondaryThreshold: number;
}

export interface AggregateBases {
  incomeTaxBaseBasic: number;
  incomeTaxBaseHigher: number;
  incomeTaxBaseAdditional: number;

  niBaseEmployee: number;
  niBaseEmployer: number;

  vatConsumptionBase: number;

  cgtRealisedBase: number;
  corporationTaxBase: number;
  propertyTaxBase: number;
  energyLevyRevenueBaseline: number;

  totalSpendingBaseline: number;
  gdp: number;
}

export interface ElasticityAssumptions {
  etiBasic: number;
  etiHigher: number;
  etiAdditional: number;
  etiCgt?: number;
  etiCorp?: number;
}

export interface PolicyLevers {
  abolishNi: boolean;
  employmentTaxRate?: number; // replacement employer-side tax rate (e.g. 0.10 for 10%)

  /**
   * If true, disable the personal allowance taper between paTaperStart and paTaperEnd.
   * Everyone receives the full personal allowance regardless of income.
   * Baseline behaviour keeps this false.
   */
  removePaTaper?: boolean;

  incomeTaxRatesOverride?: {
    basic?: number;      // e.g. 0.30
    higher?: number;     // 0.43
    additional?: number; // 0.47
  };

  applyLafferResponse: boolean;

  vatRateDelta: number;       // fraction, e.g. -0.025
  vatBaseMultiplier: number;  // e.g. 1.05

  cgtEqualiseWithIncomeTax: boolean;
  cgtAnnualAllowance: number;
  cgtRealGainMargin: number;  // CPI + x as fraction, e.g. 0.03

  corporationTaxRate?: number;
  corporationAllowanceFactor: number;

  propertyProgressivityFactor: number;
  energyLevyCutFraction: number;

  spendingCutPercentOfGdp: number;

  // Optional toggles for individual recommendations
  applyFriend1AbolishNi?: boolean;
  applyFriend2IncomeTaxChange?: boolean;
  applyFriend3VatChange?: boolean;
  applyFriend4CgtReform?: boolean;
  applyFriend5CorpReform?: boolean;
  applyFriend6PropertyReform?: boolean;
  applyFriend7EnergyReform?: boolean;
  applyFriend8SpendingCut?: boolean;
}

import type { DecileImpactResult } from "./deciles";

// ============================================================================
// Marginal Rate Schedule Types
// ============================================================================

export interface MarginalRatePoint {
  income: number;
  incomeTaxRate: number;      // marginal income tax only (0..1)
  employeeNiRate: number;     // employee NI rate at this income
  employerTaxRate: number;    // employer NI/employment tax rate
  combinedRate: number;       // income tax + employee NI (0..1)
  labourWedge: number;        // total labour wedge: income tax + employee NI + employer tax (0..1)
}

export interface MarginalRateSchedule {
  points: MarginalRatePoint[];
}

export interface ScenarioResult {
  revenueByHead: {
    incomeTax: number;
    niEmployee: number;
    niEmployer: number;
    vat: number;
    cgt: number;
    corporationTax: number;
    propertyTax: number;
    energyLevies: number;
  };
  totalRevenue: number;

  spendingBaseline: number;
  spendingReform: number;

  deficitBaseline: number;
  deficitReform: number;

  deltaRevenue: number;
  deltaDeficit: number;

  notes: string[];

  decileImpacts?: DecileImpactResult;
}
