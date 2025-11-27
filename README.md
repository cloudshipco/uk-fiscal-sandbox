# UK Fiscal Sandbox

A browser-based tool for exploring UK tax policy scenarios with ETI (Elasticity of Taxable Income) and Laffer curve behavioural modelling.

**Live demo:** https://fs.cloudship.co.uk/

## Features

- **Tax policy levers**: Adjust income tax rates, NI, VAT, CGT, corporation tax, property tax, and energy levies
- **Behavioural responses**: Toggle ETI/Laffer effects to see how tax bases respond to rate changes
- **Distributional analysis**: View impact across 10 income deciles with detailed breakdowns
- **Share scenarios**: URL-encoded state for sharing specific policy configurations
- **Export reports**: Download Markdown reports for LLM analysis

## Policy Levers

| Lever | Description |
|-------|-------------|
| Abolish NI | Merge employee National Insurance into income tax |
| Employment Tax | Replace employer NI with a flat employment tax |
| Income Tax Rates | Adjust basic (20%), higher (40%), additional (45%) rates |
| Remove PA Taper | Eliminate the 60% effective rate band (£100k-£125k) |
| VAT | Change rate and/or broaden the base |
| CGT | Equalise with income tax, set allowance and real-gain margin |
| Corporation Tax | Adjust rate and capital allowance generosity |
| Property Tax | Increase progressivity of council tax |
| Energy Levies | Cut levies on energy bills |
| Spending | Model spending cuts as % of GDP |

## Tech Stack

- **Runtime**: [Bun](https://bun.sh/)
- **Frontend**: Alpine.js + vanilla JS
- **Charts**: Apache ECharts
- **Build**: Bun bundler (TypeScript → browser JS)
- **Deployment**: Static files via rsync

## Development

```bash
# Install dependencies
bun install

# Run development server (serves static files on port 3000)
bun run dev

# Build browser bundle
bun run build

# Deploy to production
bun run deploy
```

## Architecture

All calculations run client-side in the browser - no server required.

```
src/
├── domain/           # Core fiscal calculations
│   ├── types.ts      # TypeScript interfaces
│   ├── scenario.ts   # Main scenario runner
│   ├── deciles.ts    # Distributional impact module
│   ├── incomeTax.ts  # Income tax calculations
│   ├── behaviour.ts  # ETI/Laffer responses
│   └── ...           # Other tax modules
└── bundle-entry.ts   # Browser bundle entry point

public/
├── index.html        # Main UI (Alpine.js)
├── main.js           # App logic and presets
├── styles.css        # Styling
└── fiscal.js         # Built bundle (gitignored)
```

## Model Approach

### Aggregate Tax Bases

The model uses aggregate tax bases calibrated to approximate 2025/26 UK values:

- Income tax bases by band (~£900bn basic, £350bn higher, £150bn additional)
- NI bases for employee and employer contributions
- VAT consumption base (~£1,050bn)
- CGT, corporation tax, and property tax bases

### Behavioural Responses

When ETI responses are enabled, tax bases adjust using:

```
New Base = Old Base × (New Net Rate / Old Net Rate)^ETI
```

ETI assumptions:
- Basic rate: 0.1
- Higher rate: 0.2
- Additional rate: 0.4
- CGT: 0.5
- Corporation tax: 0.3

### Distributional Analysis

The decile module models 10 representative households with:
- Labour, pension, property, and dividend income
- Consumption patterns (VAT incidence)
- Property values (council tax incidence)
- Energy bills (levy incidence)

This provides static incidence analysis showing who bears the tax burden before behavioural responses.

## Limitations

- Macro-level model, not a microsimulation
- Numbers are illustrative, not precise forecasts
- Behavioural elasticities are uncertain
- Second-order effects (growth, migration) not modelled
- Scottish/Welsh rate variations not included

## License

MIT
