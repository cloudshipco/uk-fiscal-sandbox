// Import from bundled domain code
import {
  runScenario,
  computeMarginalRateSchedule,
  baselineIncomeTaxSystem,
  baselineNiSystem,
  baselineAggregateBases,
  baselineElasticities,
  baselineVatRate,
  baselineCgtRate,
  baselineCorpRate,
  baselinePropertyRate,
} from "./fiscal.js";

// Scenario runner dependencies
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

// Default levers (no policy change)
const noChangeLevers = {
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

// Presets
const presets = {
  baseline: noChangeLevers,

  friendFullPackage: {
    abolishNi: true,
    employmentTaxRate: 0.10, // 10% employment tax
    incomeTaxRatesOverride: { basic: 30, higher: 43, additional: 47 },
    applyLafferResponse: true,
    vatRateDelta: -0.025,
    vatBaseMultiplier: 1.15,
    cgtEqualiseWithIncomeTax: true,
    cgtAnnualAllowance: 2000000,
    cgtRealGainMargin: 0.02,
    corporationTaxRate: 0.21,
    corporationAllowanceFactor: 0.67,
    propertyProgressivityFactor: 1.10,
    energyLevyCutFraction: 0.25,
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

// URL encoding/decoding for sharing
// Compact format: single param 's' with comma-separated values
// Order: ni,laffer,itB,itH,itA,vatD,vatM,cgtEq,cgtA,cgtM,corpR,corpA,propP,energy,spend,empTax,removePaTaper
function encodeState(levers) {
  const vals = [
    levers.abolishNi ? 1 : 0,
    levers.applyLafferResponse ? 1 : 0,
    levers.incomeTaxRatesOverride?.basic ?? 20,
    levers.incomeTaxRatesOverride?.higher ?? 40,
    levers.incomeTaxRatesOverride?.additional ?? 45,
    Math.round((levers.vatRateDelta ?? 0) * 1000), // store as per-mille to avoid decimals
    Math.round((levers.vatBaseMultiplier ?? 1) * 100),
    levers.cgtEqualiseWithIncomeTax ? 1 : 0,
    Math.round((levers.cgtAnnualAllowance ?? 0) / 1000), // store in £k
    Math.round((levers.cgtRealGainMargin ?? 0) * 1000),
    levers.corporationTaxRate ? Math.round(levers.corporationTaxRate * 100) : 0,
    Math.round((levers.corporationAllowanceFactor ?? 1) * 100),
    Math.round((levers.propertyProgressivityFactor ?? 1) * 100),
    Math.round((levers.energyLevyCutFraction ?? 0) * 100),
    Math.round((levers.spendingCutPercentOfGdp ?? 0) * 10),
    levers.employmentTaxRate ? Math.round(levers.employmentTaxRate * 100) : 0,
    levers.removePaTaper ? 1 : 0,
  ];
  return vals.join(",");
}

function decodeState(str) {
  const vals = str.split(",").map(Number);
  if (vals.length < 15) return null;

  return {
    abolishNi: vals[0] === 1,
    applyLafferResponse: vals[1] === 1,
    incomeTaxRatesOverride: {
      basic: vals[2],
      higher: vals[3],
      additional: vals[4],
    },
    vatRateDelta: vals[5] / 1000,
    vatBaseMultiplier: vals[6] / 100,
    cgtEqualiseWithIncomeTax: vals[7] === 1,
    cgtAnnualAllowance: vals[8] * 1000,
    cgtRealGainMargin: vals[9] / 1000,
    corporationTaxRate: vals[10] > 0 ? vals[10] / 100 : null,
    corporationAllowanceFactor: vals[11] / 100,
    propertyProgressivityFactor: vals[12] / 100,
    energyLevyCutFraction: vals[13] / 100,
    spendingCutPercentOfGdp: vals[14] / 10,
    employmentTaxRate: vals[15] > 0 ? vals[15] / 100 : null,
    removePaTaper: vals[16] === 1,
  };
}

// Modal content for info buttons
const modalContent = {
  overview: `
    <h3>UK Fiscal Sandbox</h3>
    <p>This tool models the revenue and deficit impacts of UK tax policy changes using aggregate data and behavioural assumptions.</p>
    <h4>How it works</h4>
    <p>We use <strong>aggregate tax bases</strong> (total taxable income by band, total consumption, etc.) calibrated to approximate 2025/26 UK values. When you change a policy lever, we recalculate revenue as:</p>
    <p><code>Revenue = Tax Base × Tax Rate</code></p>
    <p>If behavioural responses are enabled, the tax base itself adjusts based on how the net-of-tax rate changes.</p>
    <h4>Limitations</h4>
    <ul>
      <li>This is a <em>macro-level</em> model, not a microsimulation</li>
      <li>Numbers are illustrative, not precise forecasts</li>
      <li>Behavioural elasticities are uncertain and contested</li>
      <li>Second-order effects (growth, migration) are not modelled</li>
    </ul>
  `,

  presets: `
    <h3>Quick Presets</h3>
    <p><strong>Baseline:</strong> Current UK tax system with no changes. Use this to see the starting point.</p>
    <p><strong>Abolish NI + 30/43/47:</strong> Merges National Insurance into income tax with adjusted rates (30% basic, 43% higher, 47% additional) designed to be roughly revenue-neutral before behavioural effects.</p>
    <p><strong>Prescription ala FM:</strong> A comprehensive reform package including NI abolition, income tax restructuring, VAT base broadening, CGT equalisation, and spending cuts.</p>
  `,

  ni: `
    <h3>National Insurance</h3>
    <p>National Insurance is effectively a second income tax with different thresholds and rates. The UK currently has:</p>
    <ul>
      <li><strong>Employee NI:</strong> 8% on earnings £12,570-£50,270, then 2% above</li>
      <li><strong>Employer NI:</strong> 15% on earnings above £9,100</li>
    </ul>
    <h4>Controls</h4>
    <ul>
      <li><strong>Abolish employee NI:</strong> Removes employee-side NI entirely (merge into income tax rates)</li>
      <li><strong>Employment tax rate:</strong> Sets a replacement employer-side tax. Set to 0 to abolish entirely, or e.g. 10% for a lower employer tax than current 15%</li>
    </ul>
    <h4>Model approach</h4>
    <p>When you abolish employee NI, we set employee NI revenue to zero but factor the removed rates into the <strong>effective marginal wedge</strong> calculation for behavioural responses.</p>
    <p>The employment tax rate directly replaces employer NI. If set, it's applied to the employer NI base regardless of whether employee NI is abolished.</p>
    <p><em>Source: src/domain/nationalInsurance.ts</em></p>
  `,

  incomeTax: `
    <h3>Income Tax</h3>
    <p>UK income tax has three main bands (2025/26):</p>
    <ul>
      <li><strong>Basic rate:</strong> 20% on £12,571-£50,270</li>
      <li><strong>Higher rate:</strong> 40% on £50,271-£125,140</li>
      <li><strong>Additional rate:</strong> 45% above £125,140</li>
    </ul>
    <h4>Model approach</h4>
    <p>We hold aggregate tax bases for each band (roughly £900bn basic, £350bn higher, £150bn additional). Revenue is calculated as:</p>
    <p><code>Band Revenue = Band Base × Band Rate</code></p>
    <p>When behavioural responses are enabled, each band's base adjusts according to its elasticity of taxable income (ETI).</p>
    <p><em>Source: src/domain/incomeTax.ts</em></p>
  `,

  vat: `
    <h3>VAT</h3>
    <p>Value Added Tax is charged at 20% on most goods and services, with some items zero-rated (food, children's clothes) or exempt.</p>
    <h4>Controls</h4>
    <ul>
      <li><strong>Rate change:</strong> Adjust the VAT rate up or down (in percentage points)</li>
      <li><strong>Base multiplier:</strong> Model broadening the VAT base (e.g., removing exemptions). A multiplier of 1.05 means 5% more consumption is subject to VAT.</li>
    </ul>
    <h4>Model approach</h4>
    <p><code>VAT Revenue = Consumption Base × Base Multiplier × (20% + Rate Change)</code></p>
    <p>We use a baseline consumption base of ~£1,050bn.</p>
    <p><em>Source: src/domain/vat.ts</em></p>
  `,

  cgt: `
    <h3>Capital Gains Tax</h3>
    <p>CGT is charged on profits from selling assets. Current rates are 18%/24% (residential property) or 10%/20% (other assets) depending on income.</p>
    <h4>Controls</h4>
    <ul>
      <li><strong>Equalise with income tax:</strong> Tax capital gains at the same rates as income</li>
      <li><strong>Annual allowance:</strong> Tax-free amount per year (reduces the effective base)</li>
      <li><strong>Real gain margin:</strong> Only tax gains above inflation + X% (to avoid taxing purely inflationary gains)</li>
    </ul>
    <h4>Model approach</h4>
    <p>When equalising, we use an average of higher/additional income tax rates as the effective CGT rate. The base is adjusted for the allowance and real-gain provisions, then behavioural responses (if enabled) are applied.</p>
    <p><em>Source: src/domain/cgt.ts</em></p>
  `,

  corpTax: `
    <h3>Corporation Tax</h3>
    <p>UK corporation tax is currently 25% on company profits (19% for small profits under £50k).</p>
    <h4>Controls</h4>
    <ul>
      <li><strong>Rate:</strong> The headline corporation tax rate</li>
      <li><strong>Allowance factor:</strong> Models the generosity of capital allowances. Values >1 mean more generous write-offs, reducing the effective tax base.</li>
    </ul>
    <h4>Model approach</h4>
    <p><code>Corp Tax = Tax Base × (1 / Allowance Factor) × Rate</code></p>
    <p>Behavioural responses (if enabled) use a corporate ETI to adjust the base when rates change.</p>
    <p><em>Source: src/domain/corporationTax.ts</em></p>
  `,

  otherTaxes: `
    <h3>Other Taxes</h3>
    <h4>Property Tax (Council Tax)</h4>
    <p>The <strong>progressivity factor</strong> models making council tax more proportional to property values. Current council tax is regressive (expensive homes pay proportionally less). A factor >1 shifts the burden toward higher-value properties.</p>
    <p>We model this as roughly revenue-neutral: more progressive doesn't necessarily mean more total revenue.</p>
    <h4>Energy Levies</h4>
    <p>Various levies on energy bills fund renewables and efficiency schemes (~£8bn/year). The <strong>cut percentage</strong> reduces this revenue directly.</p>
    <p><em>Sources: src/domain/propertyTax.ts, src/domain/energy.ts</em></p>
  `,

  spending: `
    <h3>Government Spending</h3>
    <p>UK government spending is approximately £1,200bn per year (~46% of GDP).</p>
    <h4>Model approach</h4>
    <p>The <strong>spending cut</strong> is expressed as a percentage of GDP. For example, a 3% cut means:</p>
    <p><code>Cut Amount = 3% × £2,600bn GDP = £78bn</code></p>
    <p>This directly reduces the spending figure, improving the deficit by the same amount (before any second-order effects on growth, which we don't model).</p>
    <p><em>Source: src/domain/spending.ts</em></p>
  `,

  eti: `
    <h3>Elasticity of Taxable Income (ETI)</h3>
    <p>The ETI measures how much reported taxable income changes when the net-of-tax rate changes. It captures:</p>
    <ul>
      <li>Real labour supply responses (working more/less)</li>
      <li>Tax planning and avoidance</li>
      <li>Income shifting between forms</li>
      <li>Migration of high earners</li>
    </ul>
    <h4>Model approach</h4>
    <p>When enabled, we adjust each tax base using:</p>
    <p><code>New Base = Old Base × (New Net Rate / Old Net Rate)^ETI</code></p>
    <p>Where <code>Net Rate = 1 - Marginal Tax Rate</code></p>
    <h4>Our assumptions</h4>
    <ul>
      <li>Basic rate: ETI = 0.1 (low responsiveness)</li>
      <li>Higher rate: ETI = 0.2</li>
      <li>Additional rate: ETI = 0.4 (high responsiveness)</li>
      <li>CGT: ETI = 0.5</li>
      <li>Corporation tax: ETI = 0.3</li>
    </ul>
    <p>These are mid-range estimates from the academic literature. Real values are uncertain and vary by context.</p>
    <p><em>Source: src/domain/behaviour.ts</em></p>
  `,

  diff: `
    <h3>Comparison to Baseline</h3>
    <p>This shows the difference between your current scenario and the baseline (current UK tax system with no changes).</p>
  `,

  deciles: `
    <h3>Distributional Impact by Decile</h3>
    <p>The population is divided into 10 groups (deciles) from <strong>D1</strong> (lowest income) to <strong>D10</strong> (highest income).</p>

    <h4>Decile Profiles</h4>
    <table style="width:100%; font-size:0.75rem; border-collapse:collapse; margin-bottom:0.75rem;">
      <thead>
        <tr style="border-bottom:1px solid #ddd;">
          <th style="text-align:left; padding:0.25rem;">Decile</th>
          <th style="text-align:right; padding:0.25rem;">Gross Income</th>
          <th style="text-align:right; padding:0.25rem;">Labour</th>
          <th style="text-align:right; padding:0.25rem;">Property Value</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>D1 (Poorest)</td><td style="text-align:right">£11,200</td><td style="text-align:right">£8,000</td><td style="text-align:right">£80,000</td></tr>
        <tr><td>D2</td><td style="text-align:right">£17,300</td><td style="text-align:right">£14,000</td><td style="text-align:right">£100,000</td></tr>
        <tr><td>D3</td><td style="text-align:right">£22,450</td><td style="text-align:right">£19,000</td><td style="text-align:right">£130,000</td></tr>
        <tr><td>D4</td><td style="text-align:right">£27,600</td><td style="text-align:right">£24,000</td><td style="text-align:right">£160,000</td></tr>
        <tr><td>D5</td><td style="text-align:right">£33,750</td><td style="text-align:right">£30,000</td><td style="text-align:right">£190,000</td></tr>
        <tr><td>D6</td><td style="text-align:right">£42,100</td><td style="text-align:right">£38,000</td><td style="text-align:right">£230,000</td></tr>
        <tr><td>D7</td><td style="text-align:right">£52,800</td><td style="text-align:right">£48,000</td><td style="text-align:right">£270,000</td></tr>
        <tr><td>D8</td><td style="text-align:right">£66,800</td><td style="text-align:right">£60,000</td><td style="text-align:right">£320,000</td></tr>
        <tr><td>D9</td><td style="text-align:right">£91,000</td><td style="text-align:right">£80,000</td><td style="text-align:right">£400,000</td></tr>
        <tr><td>D10 (Richest)</td><td style="text-align:right">£180,000</td><td style="text-align:right">£150,000</td><td style="text-align:right">£750,000</td></tr>
      </tbody>
    </table>

    <h4>How to read the chart</h4>
    <ul>
      <li><strong>Green bars</strong>: Households are better off (net income increases)</li>
      <li><strong>Red bars</strong>: Households are worse off (net income decreases)</li>
    </ul>

    <h4>What's included</h4>
    <ul>
      <li>Income tax, Employee NI, Employer tax (passed to workers)</li>
      <li>VAT (based on consumption patterns)</li>
      <li>Energy levies, Property tax</li>
    </ul>

    <h4>Important: Static Analysis</h4>
    <p style="background:#fff8e1; padding:0.5rem; border-radius:4px; border-left:3px solid #ffc107;">
      This is <strong>static incidence</strong> — it shows what happens if households don't change behaviour.
      The aggregate revenue figures use ETI/Laffer responses where higher rates reduce the tax base.
      So the macro numbers may show flat revenue while deciles show higher taxes — the difference is behavioural response.
    </p>

    <h4>Not included</h4>
    <ul>
      <li>CGT and Corporation Tax (not allocated to households)</li>
      <li>Benefits/transfers (only taxes modelled)</li>
    </ul>
  `,

  results: `
    <h3>Understanding Results</h3>
    <h4>Revenue Change</h4>
    <p>The difference between total tax revenue under your reform versus the baseline. Positive = more revenue, negative = less.</p>
    <h4>Deficit Change</h4>
    <p>The change in the gap between spending and revenue. Negative (green) = deficit improves, positive (red) = deficit worsens.</p>
    <p><code>Deficit = Spending - Revenue</code></p>
    <h4>Revenue by Head</h4>
    <p>Breakdown showing how much each tax raises under your reform scenario.</p>
    <h4>Important caveats</h4>
    <ul>
      <li>All figures are rough estimates</li>
      <li>We don't model economic growth effects</li>
      <li>Behavioural responses are uncertain</li>
      <li>Real policy would have transition costs</li>
    </ul>
  `,

  marginalRates: `
    <h3>Marginal Tax Rates by Income</h3>
    <p>This chart shows the <strong>marginal tax rate</strong> — the tax on the next pound earned — at different income levels.</p>

    <h4>The Lines</h4>
    <ul>
      <li><strong style="color:#4285f4">Blue</strong>: Income tax only</li>
      <li><strong style="color:#34a853">Green</strong>: Income tax + Employee NI (what you see on your payslip)</li>
      <li><strong style="color:#ea4335">Red</strong>: Total labour wedge (income tax + employee NI + employer tax)</li>
    </ul>

    <h4>The "Taper Trap" (£100k-£125k)</h4>
    <p style="background:#fff8e1; padding:0.5rem; border-radius:4px; border-left:3px solid #ffc107;">
      Between £100,000 and £125,140, the personal allowance is withdrawn at £1 for every £2 earned.
      This creates an effective <strong>60% marginal income tax rate</strong> in this range — higher than the 45% additional rate!
    </p>
    <p>The "Remove PA taper" checkbox eliminates this cliff, giving everyone the full £12,570 allowance regardless of income.</p>

    <h4>Key Income Thresholds</h4>
    <table style="width:100%; font-size:0.8rem; border-collapse:collapse;">
      <tr><td>£12,570</td><td>Personal allowance ends, 20% basic rate begins</td></tr>
      <tr><td>£50,270</td><td>Higher rate (40%) begins, employee NI drops from 8% to 2%</td></tr>
      <tr><td>£100,000</td><td>PA taper begins (60% effective rate)</td></tr>
      <tr><td>£125,140</td><td>PA fully withdrawn, 45% additional rate begins</td></tr>
    </table>

    <h4>Why This Matters</h4>
    <p>High marginal rates create deadweight loss and discourage work. The taper trap particularly affects professionals around the £100k mark, creating incentives to avoid crossing this threshold.</p>
  `,
};

// Make fiscalApp available globally for Alpine
window.fiscalApp = function() {
  return {
    levers: {
      abolishNi: true,
      removePaTaper: false,
      incomeTaxRatesOverride: { basic: 30, higher: 43, additional: 47 },
      applyLafferResponse: true,
      vatRateDelta: 0,
      vatBaseMultiplier: 1.0,
      cgtEqualiseWithIncomeTax: false,
      cgtAnnualAllowance: 0,
      cgtRealGainMargin: 0,
      corporationTaxRate: null,
      corporationAllowanceFactor: 1,
      propertyProgressivityFactor: 1,
      energyLevyCutFraction: 0,
      spendingCutPercentOfGdp: 3.0,
    },

    // Input fields that need conversion
    vatDeltaInput: 0,
    cgtAllowanceInput: 0,
    cgtMarginInput: 0,
    corpRateInput: 25,
    energyCutInput: 0,
    employmentTaxInput: 0,

    result: null,
    baselineResult: null,
    shareUrl: null,
    copied: false,
    modal: null,

    get modalContent() {
      if (this.modal === 'diff') {
        return this.generateDiffContent();
      }
      return this.modal ? modalContent[this.modal] || "" : "";
    },

    generateDiffContent() {
      if (!this.result || !this.baselineResult) return "<p>No results to compare.</p>";

      const baseline = this.baselineResult;
      const reform = this.result;

      const formatDiff = (val) => {
        const bn = val / 1e9;
        const prefix = bn >= 0 ? "+" : "";
        return prefix + bn.toFixed(1) + "bn";
      };

      const formatClass = (val, invert = false) => {
        const positive = invert ? val < 0 : val >= 0;
        return positive ? "color: #1e7e34" : "color: #c5221f";
      };

      const heads = [
        { key: 'incomeTax', label: 'Income Tax' },
        { key: 'niEmployee', label: 'NI (Employee)' },
        { key: 'niEmployer', baselineLabel: 'NI (Employer)', reformLabel: this.levers.employmentTaxRate ? 'Employment Tax' : 'NI (Employer)' },
        { key: 'vat', label: 'VAT' },
        { key: 'cgt', label: 'Capital Gains Tax' },
        { key: 'corporationTax', label: 'Corporation Tax' },
        { key: 'propertyTax', label: 'Property Tax' },
        { key: 'energyLevies', label: 'Energy Levies' },
      ];

      let rows = heads.map(h => {
        const baseVal = baseline.revenueByHead[h.key] || 0;
        const reformVal = reform.revenueByHead[h.key] || 0;
        const diff = reformVal - baseVal;
        const baselineLabel = h.baselineLabel || h.label;
        const reformLabel = h.reformLabel || h.label;
        const showSplitLabels = baselineLabel !== reformLabel;

        if (showSplitLabels) {
          return `<tr>
            <td>${baselineLabel} → ${reformLabel}</td>
            <td style="text-align:right">${(baseVal / 1e9).toFixed(1)}</td>
            <td style="text-align:right">${(reformVal / 1e9).toFixed(1)}</td>
            <td style="text-align:right; ${formatClass(diff)}">${formatDiff(diff)}</td>
          </tr>`;
        }
        return `<tr>
          <td>${h.label}</td>
          <td style="text-align:right">${(baseVal / 1e9).toFixed(1)}</td>
          <td style="text-align:right">${(reformVal / 1e9).toFixed(1)}</td>
          <td style="text-align:right; ${formatClass(diff)}">${formatDiff(diff)}</td>
        </tr>`;
      }).join('');

      const totalDiff = reform.totalRevenue - baseline.totalRevenue;
      const spendingDiff = reform.spendingReform - baseline.spendingBaseline;
      const deficitDiff = reform.deficitReform - baseline.deficitBaseline;

      return `
        <h3>Comparison to Baseline</h3>
        <table style="width:100%; font-size:0.85rem; border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:2px solid #ddd;">
              <th style="text-align:left; padding:0.4rem;">Tax</th>
              <th style="text-align:right; padding:0.4rem;">Baseline</th>
              <th style="text-align:right; padding:0.4rem;">Reform</th>
              <th style="text-align:right; padding:0.4rem;">Diff (£bn)</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr style="border-top:2px solid #ddd; font-weight:600;">
              <td style="padding:0.4rem;">Total Revenue</td>
              <td style="text-align:right; padding:0.4rem;">${(baseline.totalRevenue / 1e9).toFixed(1)}</td>
              <td style="text-align:right; padding:0.4rem;">${(reform.totalRevenue / 1e9).toFixed(1)}</td>
              <td style="text-align:right; padding:0.4rem; ${formatClass(totalDiff)}">${formatDiff(totalDiff)}</td>
            </tr>
          </tfoot>
        </table>
        <div style="margin-top:1rem; padding:0.75rem; background:#f9f9fb; border-radius:5px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
            <span>Spending change:</span>
            <span style="${formatClass(-spendingDiff)}">${formatDiff(spendingDiff)}</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-weight:600;">
            <span>Deficit change:</span>
            <span style="${formatClass(-deficitDiff)}">${formatDiff(deficitDiff)}</span>
          </div>
        </div>
        <p style="margin-top:1rem; font-size:0.8rem; color:#666;">
          <em>Negative deficit change (green) = improvement</em>
        </p>
      `;
    },

    showModal(key) {
      this.modal = key;
    },

    init() {
      // Compute baseline result for comparisons
      this.baselineResult = runScenario(deps, noChangeLevers);

      // Check for shared state in URL
      const params = new URLSearchParams(window.location.search);
      const state = params.get("s");
      if (state) {
        const decoded = decodeState(state);
        if (decoded) {
          this.applyLevers(decoded);
        }
      }
      // Always run scenario on init to show results
      this.runScenario();
    },

    decileChart: null,
    marginalRateChart: null,

    renderDecileChart() {
      if (!this.result?.decileImpacts) return;

      const chartDom = document.getElementById('decile-chart');
      if (!chartDom) return;

      // Initialize chart if not already done
      if (!this.decileChart) {
        this.decileChart = echarts.init(chartDom);
      }

      const deciles = this.result.decileImpacts.deciles;
      const labels = deciles.map(d => `D${d.decile}`);
      const values = deciles.map(d => Math.round(d.netChangeAbs));

      // Color bars based on positive/negative
      const colors = values.map(v => v >= 0 ? '#34a853' : '#ea4335');

      const option = {
        tooltip: {
          trigger: 'item',
          confine: true,
          formatter: (params) => {
            const d = deciles[params.dataIndex];
            if (!d) return '';

            const decileLabel = d.decile === 1 ? 'D1 (Poorest)' : d.decile === 10 ? 'D10 (Richest)' : `D${d.decile}`;
            const fmt = (v) => (v >= 0 ? '+' : '') + Math.round(v).toLocaleString();

            // Check if detailed breakdown is available
            if (!d.taxBaseline || !d.taxReform) {
              return `<strong>${decileLabel}</strong><br/>
                Gross income: £${d.grossIncomeBaseline.toLocaleString()}<br/>
                Net change: £${fmt(d.netChangeAbs)}/yr (${(d.netChangePct * 100).toFixed(1)}%)`;
            }

            const itChange = d.taxReform.incomeTax - d.taxBaseline.incomeTax;
            const niChange = d.taxReform.niEmployee - d.taxBaseline.niEmployee;
            const empChange = d.taxReform.employerTax - d.taxBaseline.employerTax;
            const vatChange = d.taxReform.vat - d.taxBaseline.vat;
            const energyChange = d.taxReform.energyLevy - d.taxBaseline.energyLevy;
            const propChange = d.taxReform.propertyTax - d.taxBaseline.propertyTax;

            return `<div style="min-width:200px">
              <strong>${decileLabel}</strong><br/>
              <span style="color:#888">Labour: £${(d.labourIncome || 0).toLocaleString()} · Gross: £${d.grossIncomeBaseline.toLocaleString()}</span>
              <hr style="margin:4px 0;border:none;border-top:1px solid #eee"/>
              <table style="width:100%;font-size:11px">
                <tr><td>Income Tax</td><td style="text-align:right;color:${itChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(itChange)}</td></tr>
                <tr><td>Employee NI</td><td style="text-align:right;color:${niChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(niChange)}</td></tr>
                <tr><td>Employer Tax</td><td style="text-align:right;color:${empChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(empChange)}</td></tr>
                <tr><td>VAT</td><td style="text-align:right;color:${vatChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(vatChange)}</td></tr>
                <tr><td>Energy</td><td style="text-align:right;color:${energyChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(energyChange)}</td></tr>
                <tr><td>Property</td><td style="text-align:right;color:${propChange <= 0 ? '#1e7e34' : '#c5221f'}">${fmt(propChange)}</td></tr>
              </table>
              <hr style="margin:4px 0;border:none;border-top:1px solid #ddd"/>
              <strong>Net change: <span style="color:${d.netChangeAbs >= 0 ? '#1e7e34' : '#c5221f'}">£${fmt(d.netChangeAbs)}/yr (${(d.netChangePct * 100).toFixed(1)}%)</span></strong>
            </div>`;
          }
        },
        grid: {
          left: '12%',
          right: '4%',
          top: '12%',
          bottom: '18%'
        },
        title: {
          text: 'Poorest → Richest',
          left: 'center',
          bottom: 0,
          textStyle: {
            fontSize: 10,
            fontWeight: 'normal',
            color: '#888'
          }
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisLabel: {
            fontSize: 11
          },
          axisTick: {
            alignWithLabel: true
          }
        },
        yAxis: {
          type: 'value',
          name: '£/yr',
          nameLocation: 'middle',
          nameGap: 45,
          nameTextStyle: {
            fontSize: 11
          },
          axisLabel: {
            fontSize: 10,
            formatter: (v) => v >= 0 ? `+${v}` : v
          }
        },
        series: [{
          type: 'bar',
          data: values.map((v, i) => ({
            value: v,
            itemStyle: { color: colors[i] }
          })),
          label: {
            show: false
          }
        }]
      };

      this.decileChart.setOption(option);
    },

    renderMarginalRateChart() {
      const chartDom = document.getElementById('marginal-rate-chart');
      if (!chartDom) return;

      // Initialize chart if not already done
      if (!this.marginalRateChart) {
        this.marginalRateChart = echarts.init(chartDom);
      }

      // Compute marginal rates with current levers
      const fullLevers = {
        ...noChangeLevers,
        ...this.levers,
      };

      const schedule = computeMarginalRateSchedule(
        baselineIncomeTaxSystem,
        baselineNiSystem,
        fullLevers,
        { min: 0, max: 200_000, step: 1_000 }
      );

      const incomes = schedule.points.map(p => p.income);
      const incomeTaxRates = schedule.points.map(p => p.incomeTaxRate * 100);
      const combinedRates = schedule.points.map(p => p.combinedRate * 100);
      const labourWedges = schedule.points.map(p => p.labourWedge * 100);

      const option = {
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params) => {
            const income = params[0].axisValue;
            const point = schedule.points.find(p => p.income === income);
            if (!point) return '';

            return `<div style="min-width:180px">
              <strong>£${income.toLocaleString()}</strong>
              <hr style="margin:4px 0;border:none;border-top:1px solid #eee"/>
              <table style="width:100%;font-size:11px">
                <tr><td><span style="color:#4285f4">●</span> Income Tax</td><td style="text-align:right">${(point.incomeTaxRate * 100).toFixed(0)}%</td></tr>
                <tr><td><span style="color:#34a853">●</span> + Employee NI</td><td style="text-align:right">${(point.combinedRate * 100).toFixed(0)}%</td></tr>
                <tr><td><span style="color:#ea4335">●</span> + Employer Tax</td><td style="text-align:right">${(point.labourWedge * 100).toFixed(0)}%</td></tr>
              </table>
            </div>`;
          }
        },
        grid: {
          left: '12%',
          right: '4%',
          top: '8%',
          bottom: '15%'
        },
        xAxis: {
          type: 'category',
          data: incomes,
          axisLabel: {
            fontSize: 10,
            formatter: (v) => {
              const num = parseInt(v);
              if (num >= 1000) return '£' + (num / 1000) + 'k';
              return '£' + num;
            },
            interval: 19 // Show every 20th label (every £20k)
          },
          axisTick: {
            alignWithLabel: true
          },
          name: 'Gross Income',
          nameLocation: 'middle',
          nameGap: 25,
          nameTextStyle: {
            fontSize: 10,
            color: '#888'
          }
        },
        yAxis: {
          type: 'value',
          name: 'Marginal Rate',
          nameLocation: 'middle',
          nameGap: 40,
          nameTextStyle: {
            fontSize: 10
          },
          min: 0,
          max: 80,
          axisLabel: {
            fontSize: 10,
            formatter: (v) => v + '%'
          }
        },
        series: [
          {
            name: 'Income Tax',
            type: 'line',
            data: incomeTaxRates,
            symbol: 'none',
            lineStyle: { width: 2, color: '#4285f4' },
            areaStyle: { color: 'rgba(66, 133, 244, 0.1)' }
          },
          {
            name: '+ Employee NI',
            type: 'line',
            data: combinedRates,
            symbol: 'none',
            lineStyle: { width: 2, color: '#34a853' },
            areaStyle: { color: 'rgba(52, 168, 83, 0.1)' }
          },
          {
            name: '+ Employer Tax',
            type: 'line',
            data: labourWedges,
            symbol: 'none',
            lineStyle: { width: 2, color: '#ea4335' },
            areaStyle: { color: 'rgba(234, 67, 53, 0.1)' }
          }
        ]
      };

      this.marginalRateChart.setOption(option);
    },

    applyLevers(preset) {
      this.levers = {
        abolishNi: preset.abolishNi ?? false,
        removePaTaper: preset.removePaTaper ?? false,
        employmentTaxRate: preset.employmentTaxRate ?? null,
        incomeTaxRatesOverride: preset.incomeTaxRatesOverride ?? { basic: 20, higher: 40, additional: 45 },
        applyLafferResponse: preset.applyLafferResponse ?? false,
        vatRateDelta: preset.vatRateDelta ?? 0,
        vatBaseMultiplier: preset.vatBaseMultiplier ?? 1,
        cgtEqualiseWithIncomeTax: preset.cgtEqualiseWithIncomeTax ?? false,
        cgtAnnualAllowance: preset.cgtAnnualAllowance ?? 0,
        cgtRealGainMargin: preset.cgtRealGainMargin ?? 0,
        corporationTaxRate: preset.corporationTaxRate ?? null,
        corporationAllowanceFactor: preset.corporationAllowanceFactor ?? 1,
        propertyProgressivityFactor: preset.propertyProgressivityFactor ?? 1,
        energyLevyCutFraction: preset.energyLevyCutFraction ?? 0,
        spendingCutPercentOfGdp: preset.spendingCutPercentOfGdp ?? 0,
      };

      // Update input fields
      this.vatDeltaInput = (preset.vatRateDelta ?? 0) * 100;
      this.cgtAllowanceInput = (preset.cgtAnnualAllowance ?? 0) / 1000;
      this.cgtMarginInput = (preset.cgtRealGainMargin ?? 0) * 100;
      this.corpRateInput = preset.corporationTaxRate ? preset.corporationTaxRate * 100 : 25;
      this.energyCutInput = (preset.energyLevyCutFraction ?? 0) * 100;
      this.employmentTaxInput = preset.employmentTaxRate ? preset.employmentTaxRate * 100 : 0;
    },

    normaliseLevers() {
      // Convert percentage inputs to fractions
      this.levers.vatRateDelta = this.vatDeltaInput / 100;
      this.levers.cgtAnnualAllowance = this.cgtAllowanceInput * 1000; // £k to £
      this.levers.cgtRealGainMargin = this.cgtMarginInput / 100;
      this.levers.energyLevyCutFraction = this.energyCutInput / 100;

      // Handle corporation tax rate
      if (this.corpRateInput && this.corpRateInput !== 25) {
        this.levers.corporationTaxRate = this.corpRateInput / 100;
      } else {
        this.levers.corporationTaxRate = undefined;
      }

      // Handle employment tax rate
      if (this.employmentTaxInput && this.employmentTaxInput > 0) {
        this.levers.employmentTaxRate = this.employmentTaxInput / 100;
      } else {
        this.levers.employmentTaxRate = undefined;
      }
    },

    runScenario() {
      this.normaliseLevers();

      // Merge with defaults
      const fullLevers = {
        ...noChangeLevers,
        ...this.levers,
      };

      // Run calculation client-side
      this.result = runScenario(deps, fullLevers);

      // Update share URL
      this.updateShareUrl();

      // Render charts (delay to ensure DOM is ready)
      setTimeout(() => {
        this.renderDecileChart();
        this.renderMarginalRateChart();
      }, 50);
    },

    updateShareUrl() {
      const encoded = encodeState(this.levers);
      const url = new URL(window.location.href);
      url.search = `?s=${encoded}`;
      this.shareUrl = url.toString();

      // Update browser URL without reload
      history.replaceState(null, "", this.shareUrl);
    },

    async share() {
      if (!this.shareUrl) return;

      try {
        await navigator.clipboard.writeText(this.shareUrl);
        this.copied = true;
        setTimeout(() => { this.copied = false; }, 2000);
      } catch (e) {
        prompt("Copy this URL:", this.shareUrl);
      }
    },

    downloadReport() {
      if (!this.result || !this.baselineResult) return;

      const baseline = this.baselineResult;
      const reform = this.result;

      const formatBn = (val) => (val / 1e9).toFixed(1);
      const formatDiff = (val) => {
        const bn = val / 1e9;
        const prefix = bn >= 0 ? "+" : "";
        return prefix + bn.toFixed(1);
      };

      // Build policy changes description
      let policyChanges = [];

      if (this.levers.abolishNi) {
        policyChanges.push("- **Abolish employee National Insurance**: Employee NI contributions eliminated");
      }

      if (this.levers.removePaTaper) {
        policyChanges.push("- **Remove personal allowance taper**: Full £12,570 allowance for all incomes (eliminates 60% effective rate between £100k-£125k)");
      }

      if (this.levers.employmentTaxRate !== undefined && this.levers.employmentTaxRate !== null) {
        const rate = (this.levers.employmentTaxRate * 100).toFixed(0);
        policyChanges.push(`- **Employment tax**: Replace employer NI (15%) with ${rate}% employment tax`);
      } else if (this.levers.abolishNi) {
        policyChanges.push("- **Abolish employer NI**: Employer NI contributions eliminated");
      }

      const itOverride = this.levers.incomeTaxRatesOverride;
      if (itOverride) {
        const basic = itOverride.basic > 1 ? itOverride.basic : itOverride.basic * 100;
        const higher = itOverride.higher > 1 ? itOverride.higher : itOverride.higher * 100;
        const additional = itOverride.additional > 1 ? itOverride.additional : itOverride.additional * 100;
        if (basic !== 20 || higher !== 40 || additional !== 45) {
          policyChanges.push(`- **Income tax rates**: Basic ${basic}% (was 20%), Higher ${higher}% (was 40%), Additional ${additional}% (was 45%)`);
        }
      }

      if (this.levers.vatRateDelta && this.levers.vatRateDelta !== 0) {
        const delta = (this.levers.vatRateDelta * 100).toFixed(1);
        const newRate = 20 + this.levers.vatRateDelta * 100;
        policyChanges.push(`- **VAT rate**: ${delta > 0 ? '+' : ''}${delta}pp (${newRate.toFixed(1)}% total)`);
      }

      if (this.levers.vatBaseMultiplier && this.levers.vatBaseMultiplier !== 1) {
        const pct = ((this.levers.vatBaseMultiplier - 1) * 100).toFixed(0);
        policyChanges.push(`- **VAT base broadening**: ${pct}% wider base (fewer exemptions)`);
      }

      if (this.levers.cgtEqualiseWithIncomeTax) {
        policyChanges.push("- **CGT equalisation**: Capital gains taxed at income tax rates");
        if (this.levers.cgtAnnualAllowance > 0) {
          policyChanges.push(`  - Annual allowance: £${(this.levers.cgtAnnualAllowance / 1000).toFixed(0)}k`);
        }
        if (this.levers.cgtRealGainMargin > 0) {
          policyChanges.push(`  - Real gain margin: ${(this.levers.cgtRealGainMargin * 100).toFixed(1)}%`);
        }
      }

      if (this.levers.corporationTaxRate) {
        const rate = (this.levers.corporationTaxRate * 100).toFixed(0);
        policyChanges.push(`- **Corporation tax rate**: ${rate}% (was 25%)`);
      }

      if (this.levers.corporationAllowanceFactor && this.levers.corporationAllowanceFactor !== 1) {
        policyChanges.push(`- **Corporation tax allowances**: ${this.levers.corporationAllowanceFactor.toFixed(1)}x factor`);
      }

      if (this.levers.propertyProgressivityFactor && this.levers.propertyProgressivityFactor !== 1) {
        policyChanges.push(`- **Property tax progressivity**: ${this.levers.propertyProgressivityFactor.toFixed(1)}x factor`);
      }

      if (this.levers.energyLevyCutFraction && this.levers.energyLevyCutFraction > 0) {
        const pct = (this.levers.energyLevyCutFraction * 100).toFixed(0);
        policyChanges.push(`- **Energy levy cut**: ${pct}% reduction`);
      }

      if (this.levers.spendingCutPercentOfGdp && this.levers.spendingCutPercentOfGdp > 0) {
        const cut = this.levers.spendingCutPercentOfGdp;
        const amount = (cut / 100) * 2600; // GDP in bn
        policyChanges.push(`- **Spending cut**: ${cut}% of GDP (≈£${amount.toFixed(0)}bn)`);
      }

      const behaviouralNote = this.levers.applyLafferResponse
        ? "**Behavioural responses enabled** (ETI/Laffer effects applied)"
        : "**Static scoring** (no behavioural responses)";

      // Build revenue comparison table
      const heads = [
        { key: 'incomeTax', label: 'Income Tax' },
        { key: 'niEmployee', label: 'NI (Employee)' },
        { key: 'niEmployer', label: this.levers.employmentTaxRate ? 'Employer NI → Employment Tax' : 'NI (Employer)' },
        { key: 'vat', label: 'VAT' },
        { key: 'cgt', label: 'Capital Gains Tax' },
        { key: 'corporationTax', label: 'Corporation Tax' },
        { key: 'propertyTax', label: 'Property Tax' },
        { key: 'energyLevies', label: 'Energy Levies' },
      ];

      let tableRows = heads.map(h => {
        const baseVal = baseline.revenueByHead[h.key] || 0;
        const reformVal = reform.revenueByHead[h.key] || 0;
        const diff = reformVal - baseVal;
        return `| ${h.label.padEnd(30)} | ${formatBn(baseVal).padStart(8)} | ${formatBn(reformVal).padStart(8)} | ${formatDiff(diff).padStart(8)} |`;
      }).join('\n');

      const totalDiff = reform.totalRevenue - baseline.totalRevenue;
      const spendingDiff = reform.spendingReform - baseline.spendingBaseline;
      const deficitDiff = reform.deficitReform - baseline.deficitBaseline;

      const markdown = `# UK Fiscal Reform Scenario

## Summary

- **Total revenue change**: ${formatDiff(totalDiff)}bn
- **Spending change**: ${formatDiff(spendingDiff)}bn
- **Deficit change**: ${formatDiff(deficitDiff)}bn

${behaviouralNote}

## Policy Changes

${policyChanges.length > 0 ? policyChanges.join('\n') : '- No changes from baseline'}

## Revenue by Tax Head (£bn)

| Tax                            | Baseline | Reform   | Diff     |
|--------------------------------|----------|----------|----------|
${tableRows}
| **Total Revenue**              | ${formatBn(baseline.totalRevenue).padStart(8)} | ${formatBn(reform.totalRevenue).padStart(8)} | ${formatDiff(totalDiff).padStart(8)} |

## Fiscal Balance (£bn)

| Item                | Baseline | Reform   | Diff     |
|---------------------|----------|----------|----------|
| Total Revenue       | ${formatBn(baseline.totalRevenue).padStart(8)} | ${formatBn(reform.totalRevenue).padStart(8)} | ${formatDiff(totalDiff).padStart(8)} |
| Total Spending      | ${formatBn(baseline.spendingBaseline).padStart(8)} | ${formatBn(reform.spendingReform).padStart(8)} | ${formatDiff(spendingDiff).padStart(8)} |
| **Deficit**         | ${formatBn(baseline.deficitBaseline).padStart(8)} | ${formatBn(reform.deficitReform).padStart(8)} | ${formatDiff(deficitDiff).padStart(8)} |

## Notes

${reform.notes && reform.notes.length > 0 ? reform.notes.map(n => `- ${n}`).join('\n') : '- No additional notes'}

---

*Generated by UK Fiscal Sandbox*
*URL: ${this.shareUrl || window.location.href}*
`;

      // Download as file
      const blob = new Blob([markdown], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'fiscal-scenario.md';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    loadPreset(name) {
      const preset = presets[name];
      if (!preset) {
        console.error("Preset not found:", name);
        return;
      }

      this.applyLevers(preset);
      this.runScenario();
    },

    formatBn(value) {
      const bn = value / 1e9;
      const prefix = bn >= 0 ? "+" : "";
      return prefix + bn.toFixed(1) + " bn";
    },

    formatLabel(key) {
      // Show "Employment Tax" instead of "NI (Employer)" if employment tax rate is set
      if (key === "niEmployer" && this.levers.employmentTaxRate) {
        return "Employment Tax";
      }
      const labels = {
        incomeTax: "Income Tax",
        niEmployee: "NI (Employee)",
        niEmployer: "NI (Employer)",
        vat: "VAT",
        cgt: "Capital Gains Tax",
        corporationTax: "Corporation Tax",
        propertyTax: "Property Tax",
        energyLevies: "Energy Levies",
      };
      return labels[key] || key;
    },

    get deltaRevenueClass() {
      if (!this.result) return "";
      return this.result.deltaRevenue >= 0 ? "positive" : "negative";
    },

    get deltaDeficitClass() {
      if (!this.result) return "";
      // Lower deficit is good, so negative delta is positive
      return this.result.deltaDeficit <= 0 ? "positive" : "negative";
    },
  };
};
