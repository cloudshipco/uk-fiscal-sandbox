# UK Fiscal Sandbox – Removing the £100k–£125,140 Personal Allowance Taper

This spec describes how to extend the **UK Fiscal Sandbox** (Bun / Express / TypeScript / Alpine.js) so that it can:
- Correctly model the current UK **personal allowance taper** between £100,000 and £125,140 (the “60% band”), and
- Optionally **remove** that taper in reform scenarios (i.e. full personal allowance for all incomes), and
- Expose the effect in both:
  - The per-scenario revenue calculations, and
  - A **marginal tax-rate schedule** view suitable for plotting.

The focus is on **income tax on individuals**; NI/employment tax remains unchanged by this spec.

---

## 1. Conceptual Behaviour

### 1.1 Baseline (current law)

For an individual with gross income `y`:

- Personal allowance (PA) is:
  - `PA = personalAllowance` if `y <= paTaperStart` (currently £100k)
  - `PA = personalAllowance - 0.5 * (y - paTaperStart)` if `paTaperStart < y < paTaperEnd`
  - `PA = 0` if `y >= paTaperEnd`

- Taxable income is `TI = max(0, y - PA)`.
- Tax bands and rates are applied to `TI` as usual (20/40/45 in baseline).

This produces an **effective marginal income tax rate of 60%** between `paTaperStart` and `paTaperEnd` (ignoring NI).

### 1.2 Reform (remove the taper)

When the taper is removed:

- PA is **not withdrawn** at higher incomes:
  - `PA = personalAllowance` for all `y` (or until it naturally saturates at `TI = 0` for low incomes).
- There is **no 60% band**; marginal rates are exactly the headline band rates (30/43/47 in your reform scenario).

We are *not* introducing any compensating extra band to mimic the lost progressivity; this spec is just about the mechanics of “taper on vs taper off”.

---

## 2. Type Changes

### 2.1 PolicyLevers

In `src/domain/types.ts` extend `PolicyLevers`:

```ts
export interface PolicyLevers {
  // ...existing fields...

  /**
   * If true, disable the personal allowance taper between paTaperStart and paTaperEnd.
   * Everyone receives the full personal allowance regardless of income.
   * Baseline behaviour keeps this false.
   */
  removePaTaper: boolean;
}
```

For backwards compatibility in existing scenarios, default `removePaTaper` to `false` in any code that constructs `PolicyLevers` (e.g. baseline scenario in `server/index.ts` and any preset JSON).

---

## 3. Income Tax Computation

### 3.1 Single-income helper with taper logic

Add a reusable helper in `src/domain/incomeTax.ts` (or a new file `incomeTaxSingle.ts` if you prefer separation):

```ts
import { IncomeTaxSystem, PolicyLevers } from "./types";

/**
 * Compute income tax for a single individual given gross income and an IncomeTaxSystem.
 * This function fully respects the personal allowance and its taper, unless levers.removePaTaper is true.
 */
export function computeIncomeTaxForSingleIncome(
  grossIncome: number,
  system: IncomeTaxSystem,
  levers: PolicyLevers
): number {
  if (grossIncome <= 0) return 0;

  const { personalAllowance, paTaperStart, paTaperEnd, bands } = system;

  let personalAllowanceEffective: number;

  if (levers.removePaTaper) {
    // Full personal allowance for all incomes.
    personalAllowanceEffective = personalAllowance;
  } else {
    if (grossIncome <= paTaperStart) {
      personalAllowanceEffective = personalAllowance;
    } else if (grossIncome >= paTaperEnd) {
      personalAllowanceEffective = 0;
    } else {
      const excess = grossIncome - paTaperStart;
      const reduction = 0.5 * excess; // £1 allowance lost per £2 income
      personalAllowanceEffective = Math.max(0, personalAllowance - reduction);
    }
  }

  const taxableIncome = Math.max(0, grossIncome - personalAllowanceEffective);

  // Apply banded rates to taxable income
  let remaining = taxableIncome;
  let tax = 0;

  for (const band of bands) {
    const lower = band.lower ?? 0;
    const upper = band.upper ?? Number.POSITIVE_INFINITY;

    if (remaining <= 0) break;
    if (taxableIncome <= lower) continue;

    const bandStart = lower;
    const bandEnd = Math.min(upper, taxableIncome);
    const bandWidth = Math.max(0, bandEnd - bandStart);

    if (bandWidth > 0) {
      tax += bandWidth * band.rate;
      remaining -= bandWidth;
    }
  }

  return tax;
}
```

Notes:

- This uses the existing `IncomeTaxSystem` structure with `bands`, `personalAllowance`, `paTaperStart`, `paTaperEnd`.
- When `removePaTaper` is `true`, the taper section is skipped entirely.

### 3.2 Use in decile module

In the decile-spec you already introduced `computeDirectTaxForHousehold(...)`. Update it to call `computeIncomeTaxForSingleIncome` with a `PolicyLevers` object where `removePaTaper` is toggled appropriately:

- For **baseline** decile calculation: `removePaTaper: false`.
- For **reform**: copy from the scenario levers (user can choose true/false).

Example snippet inside `computeDirectTaxForHousehold`:

```ts
const incomeTax = computeIncomeTaxForSingleIncome(
  grossIncome,
  incomeTaxSystem,
  levers
);
```

### 3.3 Aggregate band-level model

Your aggregate revenue model currently uses band-level bases (`incomeTaxBaseBasic`, `incomeTaxBaseHigher`, `incomeTaxBaseAdditional`) and does **not** distinguish sub-bands like 100k–125,140. The taper is therefore only material for:

- The **marginal-rate schedule**; and
- Any **decile-level** or per-income views.

For simplicity:

- **Keep the aggregate income tax revenue model as-is**, i.e. do not attempt to approximate the taper at band level. The 100k–125,140 strip is thin enough that ignoring the taper in aggregate revenue is acceptable for this toy model.

If you want, you can later approximate it by slightly raising the effective higher-rate average in the baseline and lowering it when `removePaTaper` is true, but that is beyond this spec.

---

## 4. Marginal Rate Schedule (“map”)

Add a function that returns marginal income-tax rates (optionally including NI/employment tax) over a grid of incomes, with and without the taper. This is purely diagnostic and for plotting / UI.

### 4.1 Type

In `src/domain/types.ts`:

```ts
export interface MarginalRatePoint {
  income: number;
  incomeTaxRate: number;      // marginal income tax only (0..1)
  labourTaxRateTotal: number; // inc tax + employee NI + employer tax (0..1)
}

export interface MarginalRateSchedule {
  points: MarginalRatePoint[];
}
```

### 4.2 Computation

In a new file `src/domain/marginalRates.ts`:

```ts
import {
  IncomeTaxSystem,
  NationalInsuranceSystem,
  PolicyLevers,
  MarginalRateSchedule,
} from "./types";
import { computeIncomeTaxForSingleIncome } from "./incomeTax";
import { effectiveMarginalWedge } from "./behaviour";

/**
 * Compute a marginal rate schedule over a grid of incomes.
 * Resolution and income range are configurable.
 */
export function computeMarginalRateSchedule(
  incomeTaxSystem: IncomeTaxSystem,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers,
  options?: { min?: number; max?: number; step?: number }
): MarginalRateSchedule {
  const min = options?.min ?? 0;
  const max = options?.max ?? 250_000;
  const step = options?.step ?? 1_000;

  const points: MarginalRatePoint[] = [];

  for (let y = min; y <= max; y += step) {
    const baseLevers = { ...levers };

    // Compute tax at y and y + £1
    const taxY = computeIncomeTaxForSingleIncome(y, incomeTaxSystem, baseLevers);
    const taxYPlus = computeIncomeTaxForSingleIncome(y + 1, incomeTaxSystem, baseLevers);

    const marginalIncomeTaxRate = Math.max(0, taxYPlus - taxY); // this is in £ per £1

    // For labour wedge, approximate using current band rates + NI/employment tax.
    // We re-use effectiveMarginalWedge by inferring which band y is in.
    const band = incomeTaxSystem.bands.find(
      (b) =>
        (b.lower ?? 0) <= y && y < (b.upper ?? Number.POSITIVE_INFINITY)
    );
    const incomeTaxRateForBand = band?.rate ?? 0;

    const employeeNiRate =
      y <= niSystem.employeeUel
        ? niSystem.employeeMainRate
        : niSystem.employeeUelRate;

    const employerRate = baseLevers.abolishNi
      ? (baseLevers.employmentTaxRate ?? 0)
      : niSystem.employerRate;

    const labourTaxRateTotal = effectiveMarginalWedge(
      incomeTaxRateForBand,
      employeeNiRate,
      employerRate
    );

    points.push({
      income: y,
      incomeTaxRate: marginalIncomeTaxRate,
      labourTaxRateTotal,
    });
  }

  return { points };
}
```

Notes:

- `marginalIncomeTaxRate` is approximated as Δtax for a £1 increment – this naturally shows the 60% spike in the 100k–125,140 region when `removePaTaper` is `false`.
- When `removePaTaper` is `true`, that spike disappears and `marginalIncomeTaxRate` equals band rates (ignoring NI).

### 4.3 API hook (optional)

Expose an endpoint such as:

- `GET /api/marginal-rates?s=<serialized-levers>`

that:

1. Parses the levers (including `removePaTaper`),  
2. Uses `baselineIncomeTaxSystem` / `baselineNiSystem`,  
3. Calls `computeMarginalRateSchedule(...)`,  
4. Returns the schedule as JSON.

The front end could then plot the marginal-rate curve with and without the taper (two lines). For a first version you can just log the schedule in dev tools or inspect it via `curl` / Postman.

---

## 5. Front-end Toggle

In `public/index.html`, under the Income Tax section, add a checkbox:

```html
<div class="mt-2">
  <label class="inline-flex items-center space-x-2 text-sm">
    <input type="checkbox" x-model="levers.removePaTaper" />
    <span>Remove personal allowance taper (£100k–£125k “60% band”)</span>
  </label>
</div>
```

In `public/main.js`, ensure `levers` initial state includes:

```js
levers: {
  // ...existing fields...
  removePaTaper: false,
},
```

When the user toggles this and runs the scenario:

- Revenue numbers may change slightly (only if you later decide to approximate the effect at band level).
- The decile table will reflect the changed personal-allowance treatment for any deciles with incomes in that range.
- If you implement the marginal-rate endpoint, a small plot or hover text can show that the 60% spike is gone.

---

## 6. Defaults and Backwards Compatibility

- Baseline preset scenarios: set `removePaTaper: false`.  
- Reform presets (e.g. “FM Prescription”) are free to set `removePaTaper: true` if that is part of the package design.  
- If `removePaTaper` is omitted anywhere, treat it as `false` to avoid breaking saved URLs.

---

## 7. Future Refinements (Optional)

1. **Redistribute lost taper progressivity**  
   - If you want to maintain overall progressivity after removing the taper, you can slightly increase the additional rate or introduce a thin explicit band above £125k with a higher rate. This is a policy choice rather than a mechanical necessity.

2. **Band-aware aggregate revenue adjustment**  
   - Enhance the aggregate revenue model to approximate the extra revenue from the taper and its removal by treating the 100k–125,140 strip as a sub-band with an effective rate of 60% in the baseline, then recomputing revenue when `removePaTaper` is true.

3. **Marginal-rate visualisation in the UI**  
   - Add a small SVG chart in the Alpine front end that fetches `/api/marginal-rates` with and without the taper and plots both lines. This will be visually very compelling when discussing the 60% band.

For now, implementing the `removePaTaper` lever, the single-income computation with taper logic, and (optionally) the marginal-rate schedule will give you a clear, inspectable way to see the impact of removing the £100k–£125,140 band in your sandbox.
