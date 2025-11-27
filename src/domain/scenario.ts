import {
  AggregateBases,
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  ElasticityAssumptions,
  ScenarioResult,
} from "./types";

import { computeIncomeTaxBaseline, computeIncomeTaxReform } from "./incomeTax";
import { computeNiBaseline, computeNiReform } from "./nationalInsurance";
import { computeVatBaseline, computeVatReform } from "./vat";
import { computeCgtBaseline, computeCgtReform } from "./cgt";
import { computeCorpBaseline, computeCorpReform } from "./corporationTax";
import { computePropertyBaseline, computePropertyReform } from "./propertyTax";
import { computeEnergyBaseline, computeEnergyReform } from "./energy";
import { computeSpendingReform } from "./spending";
import { computeDecileImpacts } from "./deciles";

export interface ScenarioRunnerDeps {
  incomeTaxSystem: IncomeTaxSystem;
  niSystem: NationalInsuranceSystem;
  bases: AggregateBases;
  baselineVatRate: number;
  baselineCgtRate: number;
  baselineCorpRate: number;
  baselinePropertyRate: number;
  elasticities: ElasticityAssumptions;
}

/**
 * Runs a fiscal scenario comparing baseline to reform.
 *
 * Takes all system parameters and policy levers, computes revenue and spending
 * for both baseline and reform, and returns a comprehensive result.
 */
export function runScenario(
  deps: ScenarioRunnerDeps,
  levers: PolicyLevers
): ScenarioResult {
  const {
    incomeTaxSystem,
    niSystem,
    bases,
    baselineVatRate,
    baselineCgtRate,
    baselineCorpRate,
    baselinePropertyRate,
    elasticities,
  } = deps;

  // Compute baseline revenues
  const itBase = computeIncomeTaxBaseline(bases, incomeTaxSystem);
  const niBase = computeNiBaseline(bases, niSystem);
  const vatBase = computeVatBaseline(bases, baselineVatRate);
  const cgtBase = computeCgtBaseline(bases, baselineCgtRate);
  const corpBase = computeCorpBaseline(bases, baselineCorpRate);
  const propBase = computePropertyBaseline(bases, baselinePropertyRate);
  const energyBase = computeEnergyBaseline(bases);

  const revenueBaseline =
    itBase.total +
    niBase.total +
    vatBase +
    cgtBase +
    corpBase +
    propBase +
    energyBase;

  const spendingBaseline = bases.totalSpendingBaseline;
  const deficitBaseline = spendingBaseline - revenueBaseline;

  // Compute reform revenues
  const itReform = computeIncomeTaxReform(
    bases,
    incomeTaxSystem,
    niSystem,
    levers,
    elasticities
  );
  const niReform = computeNiReform(bases, niSystem, levers);
  const vatReform = computeVatReform(bases, baselineVatRate, levers);
  const cgtReform = computeCgtReform(
    bases,
    baselineCgtRate,
    incomeTaxSystem,
    levers,
    elasticities
  );
  const corpReform = computeCorpReform(bases, baselineCorpRate, levers, elasticities);
  const propReform = computePropertyReform(bases, baselinePropertyRate, levers);
  const energyReform = computeEnergyReform(bases, levers);
  const spendingReform = computeSpendingReform(bases, levers);

  const revenueReform =
    itReform.total +
    niReform.total +
    vatReform +
    cgtReform +
    corpReform +
    propReform +
    energyReform;

  const deficitReform = spendingReform - revenueReform;

  const revenueByHead = {
    incomeTax: itReform.total,
    niEmployee: niReform.employee,
    niEmployer: niReform.employer,
    vat: vatReform,
    cgt: cgtReform,
    corporationTax: corpReform,
    propertyTax: propReform,
    energyLevies: energyReform,
  };

  const notes: string[] = [];

  // Add relevant notes based on levers
  if (levers.abolishNi) {
    notes.push("NI abolished - revenue from NI set to zero");
  }
  if (levers.applyLafferResponse) {
    notes.push("ETI/Laffer behavioural responses applied");
  }
  if (levers.cgtEqualiseWithIncomeTax) {
    notes.push("CGT equalised with income tax rates");
  }
  if (levers.spendingCutPercentOfGdp > 0) {
    notes.push(`Spending cut by ${levers.spendingCutPercentOfGdp}% of GDP`);
  }

  // Compute decile-level distributional impacts
  const decileImpacts = computeDecileImpacts(
    {
      incomeTaxSystem,
      niSystem,
      baselineVatRate,
      baselinePropertyRate,
      energyLevyRevenueBaseline: bases.energyLevyRevenueBaseline,
    },
    levers
  );

  return {
    revenueByHead,
    totalRevenue: revenueReform,
    spendingBaseline,
    spendingReform,
    deficitBaseline,
    deficitReform,
    deltaRevenue: revenueReform - revenueBaseline,
    deltaDeficit: deficitReform - deficitBaseline,
    notes,
    decileImpacts,
  };
}
