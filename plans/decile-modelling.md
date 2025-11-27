# UK Fiscal Sandbox – Decile Distribution Module Spec

This document extends the existing **UK Fiscal Sandbox** (Bun / Express / TypeScript / Alpine.js) with a **decile-level distributional view**. The goal is to estimate static incidence by income decile for any tax/spending scenario that the sandbox can run.

The model is deliberately approximate and aggregate, not a microsimulation. It should be easy to understand and hack.

---

## 1. Objectives

1. Represent **10 income deciles** as synthetic household profiles.
2. For each decile and for any scenario (baseline or reform):
   - Compute direct taxes on income (income tax, employee NI or employment tax).
   - Compute indirect taxes (VAT, energy levies).
   - Compute property tax.
   - Derive **net income** and simple changes vs baseline.
3. Expose this as:
   - A new **domain function**: `computeDecileImpacts(...)`.
   - Extra data in the API responses so the Alpine UI can show:
     - `Δ net income (£)` and `Δ net income (%)` by decile.

Behavioural responses (ETI) will continue to be applied at aggregate band level; decile-level results are **static incidence** unless otherwise noted.

---

## 2. Data Structures

### 2.1 `DecileProfile`

Create `src/domain/deciles.ts`:

```ts
export interface DecileProfile {
  decile: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

  /** Share of total households represented by this profile. Should sum to 1.0 */
  populationShare: number;

  // Annual nominal incomes per household
  labourIncome: number;      // wages + self-employment
  pensionIncome: number;     // state + private
  propertyIncome: number;    // rents + interest
  dividendIncome: number;    // dividends + realised financial income

  // Annual consumption (could be <= income to allow for saving)
  totalConsumption: number;

  /** Shares of consumption by VAT treatment, must sum to 1.0 */
  vatStandardShare: number;  // subject to standard rate
  vatReducedShare: number;   // if reduced rate is ever modelled explicitly
  vatZeroShare: number;      // zero-rated but VATable
  vatExemptShare: number;    // outside VAT system (no input recovery)

  // Annual energy bill – the part affected by energy levies
  energyBill: number;

  // Property value proxy for council tax / property tax
  propertyValue: number;
}
```

You can later refine this (e.g. split adults/children), but this is enough for a first-pass incidence layer.

### 2.2 Decile impact outputs

In the same module define:

```ts
export interface DecileImpact {
  decile: number;

  grossIncomeBaseline: number;
  grossIncomeReform: number;  // usually equal, unless behaviour is pushed down

  totalTaxBaseline: number;
  totalTaxReform: number;

  netIncomeBaseline: number;
  netIncomeReform: number;

  netChangeAbs: number;   // reform - baseline
  netChangePct: number;   // netChangeAbs / netIncomeBaseline
}

export interface DecileImpactResult {
  deciles: DecileImpact[];

  // Optional population-weighted average change
  averageNetChangeAbs: number;
  averageNetChangePct: number;
}
```

`DecileImpactResult` will be attached to `ScenarioResult` as a new field `decileImpacts`.

Update `src/domain/types.ts` to import and reference `DecileImpactResult`:

```ts
import type { DecileImpactResult } from "./deciles";

export interface ScenarioResult {
  // existing fields...
  decileImpacts?: DecileImpactResult;
}
```

---

## 3. Example Decile Profiles

Populate `const deciles: DecileProfile[]` in `src/domain/deciles.ts` with plausible UK-style numbers. These are **illustrative** and will likely need tuning, but they should:

- Be monotone in income and property value.
- Roughly sum to your aggregate bases when weighted by `populationShare`.

```ts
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
```

These values are **not** intended to match ONS precisely; they are a starting point. You can later rescale them to match your aggregate bases more closely if desired.

---

## 4. Tax Calculations per Decile

### 4.1 Direct taxes: income tax + NI / employment tax

Add a helper in `deciles.ts` or a small `directTax.ts`:

```ts
import {
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
} from "./types";

export interface DirectTaxResult {
  incomeTax: number;
  niEmployee: number;
  employmentTaxOnLabour: number;
}

export function computeDirectTaxForHousehold(
  labourIncome: number,
  pensionIncome: number,
  propertyIncome: number,
  dividendIncome: number,
  incomeTaxSystem: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): DirectTaxResult {
  const grossIncome =
    labourIncome + pensionIncome + propertyIncome + dividendIncome;

  // For now, apply income tax schedule to total gross income,
  // ignoring the detailed IT/NI differences between income types.

  const incomeTax = computeIncomeTaxForSingleIncome(
    grossIncome,
    incomeTaxSystem,
    levers
  );

  // Employee NI (or equivalent): apply only to labour income
  const niEmployee = levers.abolishNi
    ? 0
    : computeEmployeeNiOnLabour(labourIncome, niSystem);

  // Employer-side incidence: treat 100% of employment tax as borne by labour.
  const employmentTaxOnLabour = computeEmployerTaxOnLabour(
    labourIncome,
    niSystem,
    levers
  );

  return { incomeTax, niEmployee, employmentTaxOnLabour };
}
```

You can implement `computeIncomeTaxForSingleIncome`, `computeEmployeeNiOnLabour`, and `computeEmployerTaxOnLabour` by reusing your existing marginal-rate machinery; they should be pure functions that take an income and the current system/levers and return a scalar amount of tax.

### 4.2 VAT incidence

Given a `DecileProfile d` and a VAT regime:

```ts
export function computeVatForHousehold(
  profile: DecileProfile,
  vatRateStandard: number,
  baseBroadeningMultiplier: number
): number {
  const { totalConsumption } = profile;

  // Simple option: assume base broadening proportionally increases
  // the share of consumption taxed at the standard rate.
  const effectiveStandardShare =
    Math.min(
      profile.vatStandardShare * baseBroadeningMultiplier,
      1.0
    );

  const vatTaxBase = totalConsumption * effectiveStandardShare;

  return vatTaxBase * vatRateStandard;
}
```

You can refine this by shifting from `vatZeroShare` / `vatExemptShare` into standard-rated rather than simply scaling `vatStandardShare`, but the effect is similar for first-pass incidence.

### 4.3 Energy levies

If your macro model treats **energy levies** as a fixed proportion of energy bills at baseline, you can mirror that here:

```ts
export function computeEnergyLevyForHousehold(
  profile: DecileProfile,
  energyLevyRateBaseline: number,
  energyLevyCutFraction: number
): { baseline: number; reform: number } {
  const baseline = profile.energyBill * energyLevyRateBaseline;
  const reform = baseline * (1 - energyLevyCutFraction);
  return { baseline, reform };
}
```

You can derive `energyLevyRateBaseline` by equating:

- `Σ energyBill_i * levyRate ≈ aggregate energy levy revenue baseline`.

### 4.4 Property tax

Simple proxy:

```ts
export function computePropertyTaxForHousehold(
  profile: DecileProfile,
  baselinePropertyRate: number,
  propertyProgressivityFactor: number,
  decile: number
): { baseline: number; reform: number } {
  const base = profile.propertyValue * baselinePropertyRate;

  // Optional: more progressive rates for higher deciles
  const decileFactor = 1 + (decile - 5) * 0.02; // e.g. D1≈0.92, D10≈1.1
  const reformBase = base * propertyProgressivityFactor * decileFactor;

  return { baseline: base, reform: reformBase };
}
```

If you prefer to keep the global factor only, drop `decileFactor`.

---

## 5. Computing Decile Impacts

In `src/domain/deciles.ts` add:

```ts
import {
  AggregateBases,
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  ElasticityAssumptions,
} from "./types";
import { ScenarioRunnerDeps } from "./scenario";

export function computeDecileImpacts(
  deps: ScenarioRunnerDeps,
  levers: PolicyLevers
): DecileImpactResult {
  const {
    incomeTaxSystem,
    niSystem,
    bases,
    baselineVatRate,
    baselineCgtRate,      // unused in decile layer initially
    baselineCorpRate,     // unused in decile layer (CT incidence omitted)
    baselinePropertyRate,
    elasticities,         // unused at decile level initially
  } = deps;

  const energyLevyRateBaseline =
    bases.energyLevyRevenueBaseline /
    (decileProfiles.reduce(
      (sum, d) => sum + d.energyBill * d.populationShare,
      0
    ) || 1);

  const results: DecileImpact[] = [];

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
      {
        ...levers,
        abolishNi: false,                 // enforce baseline
        incomeTaxRatesOverride: undefined,
      }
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
    const vatBaseline = computeVatForHousehold(
      d,
      baselineVatRate,
      1.0
    );

    const vatReform = computeVatForHousehold(
      d,
      baselineVatRate + levers.vatRateDelta,
      levers.vatBaseMultiplier
    );

    // Energy
    const energy = computeEnergyLevyForHousehold(
      d,
      energyLevyRateBaseline,
      levers.energyLevyCutFraction
    );

    // Property tax
    const property = computePropertyTaxForHousehold(
      d,
      baselinePropertyRate,
      levers.propertyProgressivityFactor,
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
      netIncomeBaseline !== 0
        ? netChangeAbs / netIncomeBaseline
        : 0;

    results.push({
      decile: d.decile,
      grossIncomeBaseline: grossIncome,
      grossIncomeReform: grossIncome, // behaviour not modelled at decile level yet
      totalTaxBaseline,
      totalTaxReform,
      netIncomeBaseline,
      netIncomeReform,
      netChangeAbs,
      netChangePct,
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
```

Then update `runScenario` in `src/domain/scenario.ts` to call `computeDecileImpacts` and attach its result to the returned `ScenarioResult`:

```ts
import { computeDecileImpacts } from "./deciles";

export function runScenario(
  deps: ScenarioRunnerDeps,
  levers: PolicyLevers
): ScenarioResult {
  // existing code ...

  const decileImpacts = computeDecileImpacts(deps, levers);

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
    decileImpacts,  // <--- new
  };
}
```

---

## 6. API and Front-end Changes

### 6.1 API

No route changes are required; the existing `/api/scenario` endpoint will now return:

```jsonc
{
  "revenueByHead": { /* ... */ },
  "totalRevenue": 1040.2,
  "spendingBaseline": 1200.0,
  "spendingReform": 1122.0,
  "deficitBaseline": 160.5,
  "deficitReform": 81.8,
  "deltaRevenue": 0.7,
  "deltaDeficit": -78.7,
  "notes": [],
  "decileImpacts": {
    "deciles": [
      {
        "decile": 1,
        "grossIncomeBaseline": 11200,
        "grossIncomeReform": 11200,
        "totalTaxBaseline": 1200,
        "totalTaxReform": 1150,
        "netIncomeBaseline": 10000,
        "netIncomeReform": 10050,
        "netChangeAbs": 50,
        "netChangePct": 0.005
      },
      // ...
    ],
    "averageNetChangeAbs": 500,
    "averageNetChangePct": 0.007
  }
}
```

(values here are illustrative).

### 6.2 Alpine.js UI

Extend `public/index.html` with a simple “Distribution” section below the existing results:

```html
<section x-show="result?.decileImpacts" class="mt-6">
  <h2 class="text-xl font-semibold mb-2">Distributional impact (by decile)</h2>

  <table class="min-w-full border text-sm mb-4">
    <thead>
      <tr>
        <th class="border px-2 py-1 text-left">Decile</th>
        <th class="border px-2 py-1 text-right">Net income baseline (£)</th>
        <th class="border px-2 py-1 text-right">Net income reform (£)</th>
        <th class="border px-2 py-1 text-right">Δ net (£)</th>
        <th class="border px-2 py-1 text-right">Δ net (%)</th>
      </tr>
    </thead>
    <tbody>
      <template x-for="d in result.decileImpacts.deciles" :key="d.decile">
        <tr>
          <td class="border px-2 py-1" x-text="d.decile"></td>
          <td class="border px-2 py-1 text-right" x-text="d.netIncomeBaseline.toFixed(0)"></td>
          <td class="border px-2 py-1 text-right" x-text="d.netIncomeReform.toFixed(0)"></td>
          <td class="border px-2 py-1 text-right" x-text="d.netChangeAbs.toFixed(0)"></td>
          <td class="border px-2 py-1 text-right" x-text="(d.netChangePct * 100).toFixed(2) + '%'"></td>
        </tr>
      </template>
    </tbody>
  </table>
</section>
```

`public/main.js` does not need heavy changes; ensure `runScenario()` stores the full JSON response (including `decileImpacts`) into `result`:

```js
async runScenario() {
  this.normaliseLevers();
  const response = await fetch("/api/scenario", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(this.levers),
  });
  this.result = await response.json();
}
```

---

## 7. Future Refinements (Optional)

- **Calibrate deciles** using ONS HBAI or LCFS tables so that:
  - Aggregate labour income, consumption, etc. match your macro bases more closely.
- **Different VAT broadening by decile:**
  - Higher deciles plausibly have higher shares of currently exempt/zero-rated discretionary services, so you could apply a larger base-multiplier there.
- **Behavioural responses at decile level:**
  - Map each decile to a dominant tax band (basic/higher/additional) and scale labour income by the band-level ETI response. This keeps things consistent with the aggregate Laffer modelling while adding a small behavioural component to decile incomes.
- **Incorporate cash transfers / benefits:**
  - To show the net effect including any compensating payments for low-income households.

For now, the above spec gives a concrete, implementable static distributional layer that fits cleanly into your existing Bun / Express / TypeScript / Alpine.js sandbox.
