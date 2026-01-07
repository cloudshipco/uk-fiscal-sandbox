// Entry point for browser bundle - exports everything needed client-side

export {
  baselineIncomeTaxSystem,
  baselineNiSystem,
  baselineAggregateBases,
  baselineElasticities,
  baselineVatRate,
  baselineCgtRate,
  baselineCorpRate,
  baselinePropertyRate,
} from "./domain/config";

export { runScenario } from "./domain/scenario";
export { computeMarginalRateSchedule } from "./domain/marginalRates";

export type {
  PolicyLevers,
  ScenarioResult,
  ScenarioRunnerDeps,
  MarginalRatePoint,
  MarginalRateSchedule,
} from "./domain/types";
export type { ScenarioRunnerDeps as RunnerDeps } from "./domain/scenario";

export type {
  DecileProfile,
  DecileImpact,
  DecileImpactResult,
  TaxBreakdown,
} from "./domain/deciles";
