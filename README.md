# Stock average calculator

[Use the calculator on iPulse AI](https://ipulseai.com/tools/stock-average-calculator)

How does another purchase change your average cost and your potential loss? Compare the same holding with and without the last purchase at a price you choose. Use fractional shares, enter each trade's fees and export the running totals as CSV.

[Download the offline demo](https://github.com/TheFutureEdge/stock-average-calculator/releases/download/v1.1.1/demo.html) and open it in a browser. The calculator needs no account, network connection, dependencies or market data. It saves nothing unless you download the CSV.

![Worked example with two purchases](https://github.com/TheFutureEdge/stock-average-calculator/releases/download/v1.0.0/example.png)

## Compare two scenarios

Select **Pin these results** and edit your assumptions. Add a purchase or change the exit price to see the effect on your cost and total risk.
The comparison stays in memory until you clear it or leave the calculator.
The download still describes the current plan. The module also exports
`scenarioChanges(current, pinned)` for comparing two calculation results.
It returns the value, the previous figure and the signed change. A missing
checkpoint has no numeric change. Dollar amounts use dollars even when
the underlying model represents a value in cents.

## Try the model

Use Node.js 24 or a modern browser with ES modules and BigInt. From this repository or the extracted release archive, import the model directly.

```js
import { calculate, toCsv } from './index.js'

const plan = calculate({
  purchases: [
    { shares: 10, price: 100, fee: 1 },
    { shares: 30, price: 60, fee: 1 }
  ],
  marketPrice: 54,
  exitFee: 0
})
console.log(plan.current.averageCents) // 7005
console.log(plan.prior.profitCents, plan.current.profitCents) // -46100 -64200
console.log(toCsv(plan))
```

The two purchases cost $2,802 for 40 shares. The average falls from $100.10 to $70.05. At $54 a share the loss increases by $181 because the second purchase costs $1,801 and adds $1,620 in market value.

## Reuse the widget

Include `widget.css` and provide an empty element with the ID `calculator`. The example is also suitable for server rendering. Mount the controls once the element exists.

```js
import { renderCalculator, mountCalculator } from './widget.js'
const root = document.getElementById('calculator')
root.innerHTML = renderCalculator()
const cleanup = mountCalculator(root)
// Call cleanup() before removing the widget.
```

## Method and limits

- Enter 1 to 20 purchases of one holding in US dollars, with no intervening sales. Adjust earlier quantities and prices for splits first. The last entry is the purchase under comparison. A single entry gives a null `prior`.
- Each purchase permits up to 10 million shares (six decimals) and a positive price up to $10 million (four decimals). The comparison price can be zero. Fees permit two decimals up to $100,000. Inputs outside the model's limits raise a RangeError.
- Multiply quantity by price using scaled integers. Round each purchase to the nearest cent, half up, before adding its fee. Each purchase must round to at least one cent before fees. Divide cumulative cost by total shares for the average, displayed to the nearest cent.
- Market value rounds the entire position to cents at the comparison price. Net result subtracts cumulative cost and one exit fee. Break-even rounds the exact cost per share including that exit fee **up** to the next whole cent when necessary. It uses unrounded proceeds. Dollar totals must stay below $1 trillion.
- This is an educational illustration. It excludes income, taxes, currency changes, spreads and tax lot selection. A portfolio average can differ from the basis used for a sale. See [IRS Topic 703](https://www.irs.gov/taxtopics/tc703) for US tax context.

## Development

Run `npm run build` after changes to regenerate `demo.html`. Run `npm test` to check the calculations, exports, generated positions and offline example. Use `npm pack` to create the distribution archive with TypeScript declarations.

[MIT license](LICENSE) · [Security and maintenance](SECURITY.md)

## Display precision

Monetary results and exported dollar amounts use at most two decimal places. The model retains calculation precision internally.
