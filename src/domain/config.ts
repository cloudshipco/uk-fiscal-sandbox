import {
  IncomeTaxSystem,
  NationalInsuranceSystem,
  AggregateBases,
  ElasticityAssumptions,
} from "./types";

export const baselineIncomeTaxSystem: IncomeTaxSystem = {
  bands: [
    { lower: 0, upper: 50270, rate: 0.20 },
    { lower: 50270, upper: 125140, rate: 0.40 },
    { lower: 125140, upper: null, rate: 0.45 },
  ],
  personalAllowance: 12570,
  paTaperStart: 100000,
  paTaperEnd: 125140,
};

export const baselineNiSystem: NationalInsuranceSystem = {
  employeeMainRate: 0.08,
  employeeUelRate: 0.02,
  employeePrimaryThreshold: 12570,
  employeeUel: 50270,
  employerRate: 0.15,
  employerSecondaryThreshold: 9100,
};

export const baselineAggregateBases: AggregateBases = {
  incomeTaxBaseBasic: 900e9,
  incomeTaxBaseHigher: 350e9,
  incomeTaxBaseAdditional: 150e9,

  niBaseEmployee: 1_300e9,
  niBaseEmployer: 1_200e9,

  vatConsumptionBase: 1_050e9,

  cgtRealisedBase: 120e9,
  corporationTaxBase: 500e9,
  propertyTaxBase: 200e9,
  energyLevyRevenueBaseline: 8e9,

  totalSpendingBaseline: 1_200e9,
  gdp: 2_600e9,
};

export const baselineElasticities: ElasticityAssumptions = {
  etiBasic: 0.1,
  etiHigher: 0.2,
  etiAdditional: 0.4,
  etiCgt: 0.5,
  etiCorp: 0.3,
};

// Baseline rates for other taxes
export const baselineVatRate = 0.20;
export const baselineCgtRate = 0.20;
export const baselineCorpRate = 0.25;
export const baselinePropertyRate = 0.20;
