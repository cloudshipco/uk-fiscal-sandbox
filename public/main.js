// Import from bundled domain code
import {
  runScenario,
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

// URL encoding/decoding for sharing
// Compact format: single param 's' with comma-separated values
// Order: ni,laffer,itB,itH,itA,vatD,vatM,cgtEq,cgtA,cgtM,corpR,corpA,propP,energy,spend,empTax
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
};

// Make fiscalApp available globally for Alpine
window.fiscalApp = function() {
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

    applyLevers(preset) {
      this.levers = {
        abolishNi: preset.abolishNi ?? false,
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
