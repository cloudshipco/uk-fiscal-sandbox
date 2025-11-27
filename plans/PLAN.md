# UK Fiscal Sandbox – Bun / Express / TypeScript / Alpine.js Plan

This document outlines a simple fiscal sandbox web app to explore UK tax-policy scenarios, including your friend’s eight recommendations and basic Laffer-curve / ETI modelling.

---

## 0. Tech Stack

- **Runtime:** Bun (dev, build, run).
- **Backend:** Express + TypeScript (Node-style, run by Bun).
- **Frontend:** Static HTML + Tailwind (optional) + Alpine.js for interactivity.
- **Build:** `tsc` (no bundler necessary initially; Bun handles ESM).

The goal is clarity and hackability rather than production hardening.

---

## 1. Project Structure

```text
fiscal-sandbox/
  package.json
  bunfig.toml
  tsconfig.json

  src/
    server/
      index.ts          # Express bootstrap
      routes.ts         # (optional) API routes
    domain/
      types.ts          # shared types/interfaces
      config.ts         # baseline config / constants
      behaviour.ts      # ETI / Laffer helpers
      incomeTax.ts
      nationalInsurance.ts
      vat.ts
      cgt.ts
      corporationTax.ts
      propertyTax.ts
      energy.ts
      spending.ts
      scenario.ts       # scenario runner

  public/
    index.html          # Alpine.js front end
    main.js             # Alpine components
    styles.css          # optional (or Tailwind build)

  README.md
```

All tax logic lives in `src/domain` and is imported both by the Express API handlers and (optionally) by any CLI tooling you might add later.

---

## 2. Domain Model (TypeScript Types)

`src/domain/types.ts`

```ts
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
}
```

This is intentionally aggregate: it works at the “by band / by head” level and is driven by published totals and elasticities, not microdata.

---

## 3. Baseline Configuration

`src/domain/config.ts`

Expose rough 2025/26 UK-style baselines that you can tune later:

```ts
import { IncomeTaxSystem, NationalInsuranceSystem, AggregateBases, ElasticityAssumptions } from "./types";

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
};
```

The numbers are only required to be internally consistent (rate × base ≈ revenue). You can recalibrate once you hook in real HMRC aggregates.

---

## 4. Behaviour / ETI / Laffer Helpers

`src/domain/behaviour.ts`

```ts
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

export function effectiveMarginalWedge(
  incomeTaxRate: number,
  employeeNiRate: number,
  employerNiRate: number
): number {
  const tau = incomeTaxRate + employeeNiRate + employerNiRate;
  return Math.min(Math.max(tau, 0), 0.99);
}
```

These capture the simple “elasticity of taxable income” approach to Laffer-style responses, where band-level bases expand or contract depending on the change in net-of-tax rate.

---

## 5. Tax Head Modules

Each of these modules provides a pair of functions:

- `computeBaselineRevenue(...)`
- `computeReformRevenue(...)`

They use `AggregateBases`, baseline systems, and `PolicyLevers` + `ElasticityAssumptions` to return revenue by head.

### 5.1 Income Tax

`src/domain/incomeTax.ts`

Baseline:

```ts
export function computeIncomeTaxBaseline(
  bases: AggregateBases,
  system: IncomeTaxSystem
): { total: number; byBand: Record<string, number> } {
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
```

Reform (with NI abolition and ETI):

```ts
export function computeIncomeTaxReform(
  bases: AggregateBases,
  system: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers,
  elasticities: ElasticityAssumptions
): { total: number; byBand: Record<string, number> } {
  const override = levers.incomeTaxRatesOverride ?? {};

  const currentRates = {
    basic: system.bands[0].rate,
    higher: system.bands[1].rate,
    additional: system.bands[2].rate,
  };

  const newRates = {
    basic: override.basic ?? currentRates.basic,
    higher: override.higher ?? currentRates.higher,
    additional: override.additional ?? currentRates.additional,
  };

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

  const niEmployeeNew = levers.abolishNi ? { basic: 0, higher: 0, additional: 0 } : niEmployeeCurrent;
  const niEmployerNew = levers.abolishNi ? { basic: 0, higher: 0, additional: 0 } : niEmployerCurrent;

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
```

### 5.2 National Insurance

`src/domain/nationalInsurance.ts`

- Baseline: use `niBaseEmployee` × effective employee rate + `niBaseEmployer` × employer rate.
- Reform: if `abolishNi` is true, set revenue to zero; still pass NI parameters into `effectiveMarginalWedge` for baseline calculations.

### 5.3 VAT

`src/domain/vat.ts`

```ts
export function computeVatBaseline(bases: AggregateBases, baselineRate: number): number {
  return bases.vatConsumptionBase * baselineRate;
}

export function computeVatReform(
  bases: AggregateBases,
  baselineRate: number,
  levers: PolicyLevers
): number {
  const newRate = baselineRate + levers.vatRateDelta;        // e.g. 0.20 - 0.025
  const newBase = bases.vatConsumptionBase * levers.vatBaseMultiplier;
  return newBase * newRate;
}
```

### 5.4 CGT

`src/domain/cgt.ts`

- Baseline: `base × baselineCgtRate`.

- Reform, if `cgtEqualiseWithIncomeTax` is true:

  - Use an effective rate derived from income-tax settings (e.g. average of higher/additional new rates).
  - Apply:
    - `cgtAnnualAllowance` (scale base down by assumed proportion below the allowance).
    - `cgtRealGainMargin` (reduce base to approximate “only real gains are taxed”).
  - Optionally apply ETI to the CGT base.

### 5.5 Corporation Tax

`src/domain/corporationTax.ts`

- Baseline: `corpBase * baselineCorpRate * baselineAllowanceFactor`.
- Reform: `corpBase * (levers.corporationTaxRate ?? baselineCorpRate) * levers.corporationAllowanceFactor`, with optional ETI.

### 5.6 Property Tax / Council Tax

`src/domain/propertyTax.ts`

- Baseline: `propertyTaxBase * baselinePropertyRate`.
- Reform: adjust by `propertyProgressivityFactor` and optionally keep revenue neutral by rescaling.

### 5.7 Energy Levies

`src/domain/energy.ts`

- Baseline: `bases.energyLevyRevenueBaseline`.
- Reform: multiply by `(1 - energyLevyCutFraction)`.

### 5.8 Spending

`src/domain/spending.ts`

```ts
export function computeSpendingReform(bases: AggregateBases, levers: PolicyLevers): number {
  const spendingBaseline = bases.totalSpendingBaseline;
  const fractionOfGdp = spendingBaseline / bases.gdp;

  const cutFractionOfSpending =
    levers.spendingCutPercentOfGdp / fractionOfGdp / 100;

  return spendingBaseline * (1 - cutFractionOfSpending);
}
```

This implements “reduce the size of the state by about 3% of GDP” as a proportional cut in total spending.

---

## 6. Scenario Runner

`src/domain/scenario.ts`

```ts
import {
  AggregateBases,
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  ElasticityAssumptions,
  ScenarioResult,
} from "./types";

// import head-specific compute* functions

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

  // Baseline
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

  // Reform
  const itReform = computeIncomeTaxReform(bases, incomeTaxSystem, niSystem, levers, elasticities);
  const niReform = computeNiReform(bases, niSystem, levers);
  const vatReform = computeVatReform(bases, baselineVatRate, levers);
  const cgtReform = computeCgtReform(bases, baselineCgtRate, incomeTaxSystem, levers, elasticities);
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

  return {
    revenueByHead,
    totalRevenue: revenueReform,
    spendingBaseline,
    spendingReform,
    deficitBaseline,
    deficitReform,
    deltaRevenue: revenueReform - revenueBaseline,
    deltaDeficit: deficitReform - deficitBaseline,
    notes: [],
  };
}
```

This is where all the policy levers and elasticities come together into a single `ScenarioResult` that the API returns to the front end.

---

## 7. Express + Bun Server

`src/server/index.ts`

```ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

import {
  baselineIncomeTaxSystem,
  baselineNiSystem,
  baselineAggregateBases,
  baselineElasticities,
} from "../domain/config";
import { runScenario } from "../domain/scenario";
import { PolicyLevers } from "../domain/types";

const app = express();
app.use(express.json());

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../../public");
app.use(express.static(publicDir));

app.get("/api/baseline", (_req, res) => {
  const deps = {
    incomeTaxSystem: baselineIncomeTaxSystem,
    niSystem: baselineNiSystem,
    bases: baselineAggregateBases,
    baselineVatRate: 0.20,
    baselineCgtRate: 0.20,
    baselineCorpRate: 0.25,
    baselinePropertyRate: 0.20,
    elasticities: baselineElasticities,
  };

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

  const result = runScenario(deps, noChangeLevers);
  res.json(result);
});

app.post("/api/scenario", (req, res) => {
  const levers = req.body as PolicyLevers;

  const deps = {
    incomeTaxSystem: baselineIncomeTaxSystem,
    niSystem: baselineNiSystem,
    bases: baselineAggregateBases,
    baselineVatRate: 0.20,
    baselineCgtRate: 0.20,
    baselineCorpRate: 0.25,
    baselinePropertyRate: 0.20,
    elasticities: baselineElasticities,
  };

  const result = runScenario(deps, levers);
  res.json(result);
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Fiscal sandbox server on http://localhost:${port}`);
});
```

`bunfig.toml`

```toml
[entrypoints]
server = "src/server/index.ts"
```

Run with:

```bash
bun install
bun run src/server/index.ts
```

---

## 8. Alpine.js Front End

`public/index.html`

```html
<!DOCTYPE html>
<html lang="en" x-data="fiscalApp()">
<head>
  <meta charset="UTF-8" />
  <title>UK Fiscal Sandbox</title>
  <script defer src="https://unpkg.com/alpinejs@3.x.x/dist/cdn.min.js"></script>
  <script defer src="/main.js"></script>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body class="p-4 max-w-5xl mx-auto">
  <h1 class="text-2xl font-bold mb-4">UK Fiscal Sandbox</h1>

  <!-- Controls -->
  <section class="mb-6 space-y-4">
    <div>
      <label class="block font-semibold">Abolish NI?</label>
      <input type="checkbox" x-model="levers.abolishNi" />
    </div>

    <div class="grid grid-cols-3 gap-4">
      <div>
        <label class="block text-sm">Basic rate</label>
        <input type="number" step="0.1" x-model.number="levers.incomeTaxRatesOverride.basic" class="border p-1 w-full" />
      </div>
      <div>
        <label class="block text-sm">Higher rate</label>
        <input type="number" step="0.1" x-model.number="levers.incomeTaxRatesOverride.higher" class="border p-1 w-full" />
      </div>
      <div>
        <label class="block text-sm">Additional rate</label>
        <input type="number" step="0.1" x-model.number="levers.incomeTaxRatesOverride.additional" class="border p-1 w-full" />
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="block text-sm">VAT rate delta (pp)</label>
        <input type="number" step="0.1" x-model.number="vatDeltaInput" class="border p-1 w-full" />
        <p class="text-xs text-gray-600">
          e.g. -2.5 for -2.5 percentage points; converted to -0.025 internally.
        </p>
      </div>
      <div>
        <label class="block text-sm">VAT base multiplier</label>
        <input type="number" step="0.01" x-model.number="levers.vatBaseMultiplier" class="border p-1 w-full" />
      </div>
    </div>

    <div>
      <label class="block text-sm">Apply ETI / Laffer response?</label>
      <input type="checkbox" x-model="levers.applyLafferResponse" />
    </div>

    <button
      class="mt-2 px-4 py-2 bg-blue-600 text-white rounded"
      @click="runScenario"
    >
      Run scenario
    </button>
  </section>

  <!-- Output -->
  <section x-show="result">
    <h2 class="text-xl font-semibold mb-2">Results</h2>

    <table class="min-w-full border text-sm mb-4">
      <thead>
        <tr>
          <th class="border px-2 py-1 text-left">Head</th>
          <th class="border px-2 py-1 text-right">Reform (£bn)</th>
        </tr>
      </thead>
      <tbody>
        <template x-for="(value, key) in result.revenueByHead" :key="key">
          <tr>
            <td class="border px-2 py-1" x-text="key"></td>
            <td class="border px-2 py-1 text-right" x-text="(value / 1e9).toFixed(1)"></td>
          </tr>
        </template>
      </tbody>
    </table>

    <div class="space-y-1">
      <p>
        <strong>Total revenue (reform):</strong>
        <span x-text="(result.totalRevenue / 1e9).toFixed(1) + ' bn'"></span>
      </p>
      <p>
        <strong>Spending (baseline → reform):</strong>
        <span
          x-text="(result.spendingBaseline / 1e9).toFixed(1) + ' → ' + (result.spendingReform / 1e9).toFixed(1) + ' bn'"
        ></span>
      </p>
      <p>
        <strong>Deficit (baseline → reform):</strong>
        <span
          x-text="(result.deficitBaseline / 1e9).toFixed(1) + ' → ' + (result.deficitReform / 1e9).toFixed(1) + ' bn'"
        ></span>
      </p>
      <p>
        <strong>Δ revenue:</strong>
        <span x-text="(result.deltaRevenue / 1e9).toFixed(1) + ' bn'"></span>
      </p>
    </div>
  </section>
</body>
</html>
```

`public/main.js`

```js
function fiscalApp() {
  return {
    levers: {
      abolishNi: true,
      incomeTaxRatesOverride: { basic: 30, higher: 43, additional: 47 },
      applyLafferResponse: true,
      vatRateDelta: 0,
      vatBaseMultiplier: 1.0,
      cgtEqualiseWithIncomeTax: false,
      cgtAnnualAllowance: 0,
      cgtRealGainMargin: 0,
      corporationAllowanceFactor: 1,
      propertyProgressivityFactor: 1,
      energyLevyCutFraction: 0,
      spendingCutPercentOfGdp: 3.0,
    },
    vatDeltaInput: -2.5,
    result: null,

    normaliseLevers() {
      this.levers.vatRateDelta = this.vatDeltaInput / 100;
    },

    async runScenario() {
      this.normaliseLevers();
      const response = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(this.levers),
      });
      this.result = await response.json();
    },
  };
}
```

This gives you an interactive panel: tick “abolish NI”, set 30/43/47 etc., and see the macro revenue / deficit effect.

---

## 9. Next Steps

1. Implement each module with the signatures sketched above.
2. Hard-code a couple of JSON presets for:
   - “Friend’s full package” (all eight recommendations on).
   - “Abolish NI + 30/43/47 only”.
3. Add a small legend in the UI explaining units (all monetary outputs in billions).

Once wired, you can iterate quickly on:
- ETI assumptions.
- Band bases and baseline calibration.
- Additional levers (e.g. student-loan changes, benefit tapers) if desired.
