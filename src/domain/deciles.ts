import {
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
} from "./types";

// ============================================================================
// Types
// ============================================================================

export interface DecileProfile {
  decile: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  populationShare: number;

  // Annual nominal incomes per household
  labourIncome: number;
  pensionIncome: number;
  propertyIncome: number;
  dividendIncome: number;

  // Annual consumption
  totalConsumption: number;

  // Shares of consumption by VAT treatment (must sum to 1.0)
  vatStandardShare: number;
  vatReducedShare: number;
  vatZeroShare: number;
  vatExemptShare: number;

  // Annual energy bill
  energyBill: number;

  // Property value for council tax
  propertyValue: number;
}

export interface TaxBreakdown {
  incomeTax: number;
  niEmployee: number;
  employerTax: number;
  vat: number;
  energyLevy: number;
  propertyTax: number;
}

export interface DecileImpact {
  decile: number;
  grossIncomeBaseline: number;
  grossIncomeReform: number;
  totalTaxBaseline: number;
  totalTaxReform: number;
  netIncomeBaseline: number;
  netIncomeReform: number;
  netChangeAbs: number;
  netChangePct: number;
  // Detailed breakdown
  taxBaseline: TaxBreakdown;
  taxReform: TaxBreakdown;
  labourIncome: number;
  propertyValue: number;
}

export interface DecileImpactResult {
  deciles: DecileImpact[];
  averageNetChangeAbs: number;
  averageNetChangePct: number;
}

// ============================================================================
// Decile Profiles (UK-style illustrative values)
// ============================================================================

export const decileProfiles: DecileProfile[] = [
  {
    decile: 1,
    populationShare: 0.10,
    labourIncome: 8_000,
    pensionIncome: 3_000,
    propertyIncome: 200,
    dividendIncome: 0,
    totalConsumption: 10_000,
    vatStandardShare: 0.45,
    vatReducedShare: 0.10,
    vatZeroShare: 0.35,
    vatExemptShare: 0.10,
    energyBill: 1_000,
    propertyValue: 80_000,
  },
  {
    decile: 2,
    populationShare: 0.10,
    labourIncome: 14_000,
    pensionIncome: 3_000,
    propertyIncome: 300,
    dividendIncome: 0,
    totalConsumption: 14_000,
    vatStandardShare: 0.48,
    vatReducedShare: 0.10,
    vatZeroShare: 0.32,
    vatExemptShare: 0.10,
    energyBill: 1_100,
    propertyValue: 100_000,
  },
  {
    decile: 3,
    populationShare: 0.10,
    labourIncome: 19_000,
    pensionIncome: 3_000,
    propertyIncome: 400,
    dividendIncome: 50,
    totalConsumption: 18_000,
    vatStandardShare: 0.50,
    vatReducedShare: 0.10,
    vatZeroShare: 0.30,
    vatExemptShare: 0.10,
    energyBill: 1_150,
    propertyValue: 130_000,
  },
  {
    decile: 4,
    populationShare: 0.10,
    labourIncome: 24_000,
    pensionIncome: 3_000,
    propertyIncome: 500,
    dividendIncome: 100,
    totalConsumption: 21_000,
    vatStandardShare: 0.52,
    vatReducedShare: 0.10,
    vatZeroShare: 0.28,
    vatExemptShare: 0.10,
    energyBill: 1_200,
    propertyValue: 160_000,
  },
  {
    decile: 5,
    populationShare: 0.10,
    labourIncome: 30_000,
    pensionIncome: 3_000,
    propertyIncome: 600,
    dividendIncome: 150,
    totalConsumption: 24_000,
    vatStandardShare: 0.54,
    vatReducedShare: 0.10,
    vatZeroShare: 0.26,
    vatExemptShare: 0.10,
    energyBill: 1_300,
    propertyValue: 190_000,
  },
  {
    decile: 6,
    populationShare: 0.10,
    labourIncome: 38_000,
    pensionIncome: 3_000,
    propertyIncome: 800,
    dividendIncome: 300,
    totalConsumption: 28_000,
    vatStandardShare: 0.56,
    vatReducedShare: 0.10,
    vatZeroShare: 0.24,
    vatExemptShare: 0.10,
    energyBill: 1_400,
    propertyValue: 230_000,
  },
  {
    decile: 7,
    populationShare: 0.10,
    labourIncome: 48_000,
    pensionIncome: 3_000,
    propertyIncome: 1_200,
    dividendIncome: 600,
    totalConsumption: 32_000,
    vatStandardShare: 0.58,
    vatReducedShare: 0.10,
    vatZeroShare: 0.22,
    vatExemptShare: 0.10,
    energyBill: 1_500,
    propertyValue: 270_000,
  },
  {
    decile: 8,
    populationShare: 0.10,
    labourIncome: 60_000,
    pensionIncome: 4_000,
    propertyIncome: 1_800,
    dividendIncome: 1_000,
    totalConsumption: 38_000,
    vatStandardShare: 0.60,
    vatReducedShare: 0.10,
    vatZeroShare: 0.20,
    vatExemptShare: 0.10,
    energyBill: 1_700,
    propertyValue: 320_000,
  },
  {
    decile: 9,
    populationShare: 0.10,
    labourIncome: 80_000,
    pensionIncome: 5_000,
    propertyIncome: 3_000,
    dividendIncome: 3_000,
    totalConsumption: 45_000,
    vatStandardShare: 0.62,
    vatReducedShare: 0.10,
    vatZeroShare: 0.18,
    vatExemptShare: 0.10,
    energyBill: 1_900,
    propertyValue: 400_000,
  },
  {
    decile: 10,
    populationShare: 0.10,
    labourIncome: 150_000,
    pensionIncome: 8_000,
    propertyIncome: 10_000,
    dividendIncome: 12_000,
    totalConsumption: 70_000,
    vatStandardShare: 0.65,
    vatReducedShare: 0.10,
    vatZeroShare: 0.15,
    vatExemptShare: 0.10,
    energyBill: 2_200,
    propertyValue: 750_000,
  },
];

// ============================================================================
// Direct Tax Helpers
// ============================================================================

interface DirectTaxResult {
  incomeTax: number;
  niEmployee: number;
  employmentTaxOnLabour: number;
}

function computeIncomeTaxForSingleIncome(
  grossIncome: number,
  system: IncomeTaxSystem,
  levers: PolicyLevers
): number {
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
  if (!levers.removePaTaper && grossIncome > system.paTaperStart) {
    const reduction = Math.floor((grossIncome - system.paTaperStart) / 2);
    personalAllowance = Math.max(0, personalAllowance - reduction);
  }

  const taxableIncome = Math.max(0, grossIncome - personalAllowance);

  let tax = 0;

  // Basic rate band
  const basicBandTop = system.bands[0].upper - system.personalAllowance;
  const basicBandIncome = Math.min(taxableIncome, basicBandTop);
  tax += basicBandIncome * rates.basic;

  // Higher rate band
  if (taxableIncome > basicBandTop) {
    const higherBandTop = system.bands[1].upper - system.personalAllowance;
    const higherBandIncome = Math.min(taxableIncome - basicBandTop, higherBandTop - basicBandTop);
    tax += higherBandIncome * rates.higher;
  }

  // Additional rate band
  const additionalBandStart = system.bands[1].upper - system.personalAllowance;
  if (taxableIncome > additionalBandStart) {
    const additionalBandIncome = taxableIncome - additionalBandStart;
    tax += additionalBandIncome * rates.additional;
  }

  return tax;
}

function computeEmployeeNiOnLabour(
  labourIncome: number,
  niSystem: NationalInsuranceSystem
): number {
  let ni = 0;

  // Main rate: from primary threshold to UEL
  if (labourIncome > niSystem.employeePrimaryThreshold) {
    const mainBandIncome = Math.min(
      labourIncome - niSystem.employeePrimaryThreshold,
      niSystem.employeeUel - niSystem.employeePrimaryThreshold
    );
    ni += mainBandIncome * niSystem.employeeMainRate;
  }

  // Additional rate: above UEL
  if (labourIncome > niSystem.employeeUel) {
    const uelIncome = labourIncome - niSystem.employeeUel;
    ni += uelIncome * niSystem.employeeUelRate;
  }

  return ni;
}

function computeEmployerTaxOnLabour(
  labourIncome: number,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): number {
  // Determine rate: use employmentTaxRate if set, otherwise employer NI (or 0 if abolished)
  let rate: number;
  if (levers.employmentTaxRate !== undefined && levers.employmentTaxRate !== null) {
    rate = levers.employmentTaxRate;
  } else if (levers.abolishNi) {
    rate = 0;
  } else {
    rate = niSystem.employerRate;
  }

  // Apply to income above secondary threshold
  const taxableLabour = Math.max(0, labourIncome - niSystem.employerSecondaryThreshold);
  return taxableLabour * rate;
}

function computeDirectTaxForHousehold(
  labourIncome: number,
  pensionIncome: number,
  propertyIncome: number,
  dividendIncome: number,
  incomeTaxSystem: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): DirectTaxResult {
  const grossIncome = labourIncome + pensionIncome + propertyIncome + dividendIncome;

  const incomeTax = computeIncomeTaxForSingleIncome(grossIncome, incomeTaxSystem, levers);

  const niEmployee = levers.abolishNi
    ? 0
    : computeEmployeeNiOnLabour(labourIncome, niSystem);

  const employmentTaxOnLabour = computeEmployerTaxOnLabour(labourIncome, niSystem, levers);

  return { incomeTax, niEmployee, employmentTaxOnLabour };
}

// ============================================================================
// VAT Incidence
// ============================================================================

function computeVatForHousehold(
  profile: DecileProfile,
  vatRateStandard: number,
  baseBroadeningMultiplier: number
): number {
  const { totalConsumption } = profile;

  // Broadening increases the share taxed at standard rate
  const effectiveStandardShare = Math.min(
    profile.vatStandardShare * baseBroadeningMultiplier,
    1.0
  );

  const vatTaxBase = totalConsumption * effectiveStandardShare;

  return vatTaxBase * vatRateStandard;
}

// ============================================================================
// Energy Levy Incidence
// ============================================================================

function computeEnergyLevyForHousehold(
  profile: DecileProfile,
  energyLevyRateBaseline: number,
  energyLevyCutFraction: number
): { baseline: number; reform: number } {
  const baseline = profile.energyBill * energyLevyRateBaseline;
  const reform = baseline * (1 - energyLevyCutFraction);
  return { baseline, reform };
}

// ============================================================================
// Property Tax Incidence
// ============================================================================

function computePropertyTaxForHousehold(
  profile: DecileProfile,
  baselinePropertyRate: number,
  propertyProgressivityFactor: number,
  decile: number
): { baseline: number; reform: number } {
  const base = profile.propertyValue * baselinePropertyRate;

  // Only apply decile progressivity factor when property progressivity is changed
  const decileFactor = propertyProgressivityFactor !== 1
    ? 1 + (decile - 5) * 0.02
    : 1;
  const reformBase = base * propertyProgressivityFactor * decileFactor;

  return { baseline: base, reform: reformBase };
}

// ============================================================================
// Main Computation
// ============================================================================

export interface DecileDeps {
  incomeTaxSystem: IncomeTaxSystem;
  niSystem: NationalInsuranceSystem;
  baselineVatRate: number;
  baselinePropertyRate: number;
  energyLevyRevenueBaseline: number;
}

export function computeDecileImpacts(
  deps: DecileDeps,
  levers: PolicyLevers
): DecileImpactResult {
  const {
    incomeTaxSystem,
    niSystem,
    baselineVatRate,
    baselinePropertyRate,
    energyLevyRevenueBaseline,
  } = deps;

  // Derive energy levy rate from aggregate baseline
  const totalEnergyBills = decileProfiles.reduce(
    (sum, d) => sum + d.energyBill * d.populationShare,
    0
  );
  const energyLevyRateBaseline = totalEnergyBills > 0
    ? energyLevyRevenueBaseline / (totalEnergyBills * 28_000_000) // ~28m households
    : 0;

  const results: DecileImpact[] = [];

  // Baseline levers (no policy changes)
  const baselineLevers: PolicyLevers = {
    abolishNi: false,
    removePaTaper: false,
    applyLafferResponse: false,
    vatRateDelta: 0,
    vatBaseMultiplier: 1,
    cgtEqualiseWithIncomeTax: false,
    cgtAnnualAllowance: 0,
    cgtRealGainMargin: 0,
    corporationAllowanceFactor: 1,
    propertyProgressivityFactor: 1,
    energyLevyCutFraction: 0,
    spendingCutPercentOfGdp: 0,
  };

  for (const d of decileProfiles) {
    const grossIncome =
      d.labourIncome +
      d.pensionIncome +
      d.propertyIncome +
      d.dividendIncome;

    // Baseline direct taxes
    const directBaseline = computeDirectTaxForHousehold(
      d.labourIncome,
      d.pensionIncome,
      d.propertyIncome,
      d.dividendIncome,
      incomeTaxSystem,
      niSystem,
      baselineLevers
    );

    // Reform direct taxes
    const directReform = computeDirectTaxForHousehold(
      d.labourIncome,
      d.pensionIncome,
      d.propertyIncome,
      d.dividendIncome,
      incomeTaxSystem,
      niSystem,
      levers
    );

    // VAT
    const vatBaseline = computeVatForHousehold(d, baselineVatRate, 1.0);
    const vatReform = computeVatForHousehold(
      d,
      baselineVatRate + (levers.vatRateDelta ?? 0),
      levers.vatBaseMultiplier ?? 1
    );

    // Energy levies
    const energy = computeEnergyLevyForHousehold(
      d,
      energyLevyRateBaseline,
      levers.energyLevyCutFraction ?? 0
    );

    // Property tax
    const property = computePropertyTaxForHousehold(
      d,
      baselinePropertyRate,
      levers.propertyProgressivityFactor ?? 1,
      d.decile
    );

    const totalTaxBaseline =
      directBaseline.incomeTax +
      directBaseline.niEmployee +
      directBaseline.employmentTaxOnLabour +
      vatBaseline +
      energy.baseline +
      property.baseline;

    const totalTaxReform =
      directReform.incomeTax +
      directReform.niEmployee +
      directReform.employmentTaxOnLabour +
      vatReform +
      energy.reform +
      property.reform;

    const netIncomeBaseline = grossIncome - totalTaxBaseline;
    const netIncomeReform = grossIncome - totalTaxReform;

    const netChangeAbs = netIncomeReform - netIncomeBaseline;
    const netChangePct =
      netIncomeBaseline !== 0 ? netChangeAbs / netIncomeBaseline : 0;

    results.push({
      decile: d.decile,
      grossIncomeBaseline: grossIncome,
      grossIncomeReform: grossIncome,
      totalTaxBaseline,
      totalTaxReform,
      netIncomeBaseline,
      netIncomeReform,
      netChangeAbs,
      netChangePct,
      taxBaseline: {
        incomeTax: directBaseline.incomeTax,
        niEmployee: directBaseline.niEmployee,
        employerTax: directBaseline.employmentTaxOnLabour,
        vat: vatBaseline,
        energyLevy: energy.baseline,
        propertyTax: property.baseline,
      },
      taxReform: {
        incomeTax: directReform.incomeTax,
        niEmployee: directReform.niEmployee,
        employerTax: directReform.employmentTaxOnLabour,
        vat: vatReform,
        energyLevy: energy.reform,
        propertyTax: property.reform,
      },
      labourIncome: d.labourIncome,
      propertyValue: d.propertyValue,
    });
  }

  // Population-weighted averages
  let avgAbs = 0;
  let avgPct = 0;
  for (const r of results) {
    const pop = decileProfiles[r.decile - 1].populationShare;
    avgAbs += r.netChangeAbs * pop;
    avgPct += r.netChangePct * pop;
  }

  return {
    deciles: results,
    averageNetChangeAbs: avgAbs,
    averageNetChangePct: avgPct,
  };
}
