import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import {
  baselineIncomeTaxSystem,
  baselineNiSystem,
  baselineAggregateBases,
  baselineElasticities,
  baselineVatRate,
  baselineCgtRate,
  baselineCorpRate,
  baselinePropertyRate,
} from "../domain/config";
import { runScenario } from "../domain/scenario";
import type { PolicyLevers } from "../domain/types";

const app = express();
app.use(express.json());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../../public");
app.use(express.static(publicDir));

// Standard dependencies for all scenarios
const deps = {
  incomeTaxSystem: baselineIncomeTaxSystem,
  niSystem: baselineNiSystem,
  bases: baselineAggregateBases,
  baselineVatRate,
  baselineCgtRate,
  baselineCorpRate,
  baselinePropertyRate,
  elasticities: baselineElasticities,
};

// Default levers representing no policy change
const noChangeLevers: PolicyLevers = {
  abolishNi: false,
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

/**
 * GET /api/baseline
 * Returns the baseline scenario (no policy changes).
 */
app.get("/api/baseline", (_req, res) => {
  const result = runScenario(deps, noChangeLevers);
  res.json(result);
});

/**
 * POST /api/scenario
 * Runs a scenario with the provided policy levers.
 */
app.post("/api/scenario", (req, res) => {
  const levers = req.body as PolicyLevers;

  // Ensure all required fields have defaults
  const fullLevers: PolicyLevers = {
    ...noChangeLevers,
    ...levers,
  };

  const result = runScenario(deps, fullLevers);
  res.json(result);
});

/**
 * GET /api/presets
 * Returns preset scenarios for easy selection.
 */
app.get("/api/presets", (_req, res) => {
  const presets = {
    baseline: noChangeLevers,

    friendFullPackage: {
      abolishNi: true,
      incomeTaxRatesOverride: { basic: 30, higher: 43, additional: 47 },
      applyLafferResponse: true,
      vatRateDelta: -0.025,
      vatBaseMultiplier: 1.05,
      cgtEqualiseWithIncomeTax: true,
      cgtAnnualAllowance: 10000,
      cgtRealGainMargin: 0.03,
      corporationTaxRate: 0.19,
      corporationAllowanceFactor: 1.2,
      propertyProgressivityFactor: 1.5,
      energyLevyCutFraction: 0.5,
      spendingCutPercentOfGdp: 3,
    },

    abolishNiOnly: {
      abolishNi: true,
      incomeTaxRatesOverride: { basic: 30, higher: 43, additional: 47 },
      applyLafferResponse: true,
      vatRateDelta: 0,
      vatBaseMultiplier: 1,
      cgtEqualiseWithIncomeTax: false,
      cgtAnnualAllowance: 0,
      cgtRealGainMargin: 0,
      corporationAllowanceFactor: 1,
      propertyProgressivityFactor: 1,
      energyLevyCutFraction: 0,
      spendingCutPercentOfGdp: 0,
    },
  };

  res.json(presets);
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Fiscal sandbox server on http://localhost:${port}`);
});
