// Decimal inputs are checked before converting to exact, scaled BigInt units.
const million = 1000000n
const costScale = 100000000n // microshares x $0.0001, expressed in cents
const nearest = (value, unit) => (value + unit / 2n) / unit
function units(value, scale, upper, zero, message) {
  const scaled = Math.round(value * scale)
  if (!Number.isFinite(value) || value > upper || value < 0 || (!zero && scaled === 0) ||
      scaled / scale !== value) throw new RangeError(message)
  return BigInt(scaled)
}
const fee = value => units(value, 100, 100000, true, 'Use fees from $0 to $100,000 with up to two decimals.')
const quote = (value, zero) => units(value, 10000, 10000000, zero,
  zero ? 'Enter a comparison price from $0 to $10 million with up to four decimals.' :
  'Each purchase needs a positive price up to $10 million, with up to four decimals.')
function cents(value) {
  if (value > 99999999999999n) throw new RangeError('Use a smaller position or price. Dollar totals must be below $1 trillion.')
  return Number(value)
}

export function calculate({ purchases, marketPrice, exitFee = 0 }) {
  if (!Array.isArray(purchases) || !purchases.length || purchases.length > 20)
    throw new RangeError('Enter 1 to 20 purchases of one stock.')
  const spot = quote(marketPrice, true)
  const exit = fee(exitFee)
  let quantity = 0n, cost = 0n, fees = 0n
  const rows = Array.from(purchases, (purchase, i) => {
    const qty = units(purchase?.shares, 1000000, 10000000, false,
      'Enter positive shares up to 10 million per purchase, with up to six decimals.')
    const price = quote(purchase?.price, false)
    const paid = fee(purchase.fee === undefined ? 0 : purchase.fee)
    const principal = nearest(price * qty, costScale)
    if (principal === 0n) throw new RangeError('Each purchase must round to at least one cent before fees.')
    quantity += qty
    cost += principal + paid
    fees += paid
    const value = nearest(spot * quantity, costScale)
    const average = nearest(cost * million, quantity)
    // A whole-cent quote that covers cost plus one sale fee before rounding proceeds.
    const breakEven = ((cost + exit) * million + quantity - 1n) / quantity
    return { purchase: i + 1, shares: purchase.shares, price: purchase.price, feeCents: Number(paid),
      purchaseCents: cents(principal + paid), totalShares: Number(quantity) / 1e6,
      costCents: cents(cost), feesCents: Number(fees), averageCents: cents(average),
      breakEvenCents: cents(breakEven), valueCents: cents(value), profitCents: Number(value - cost - exit) }
  })
  return { rows, marketPrice, exitFeeCents: Number(exit), current: rows.at(-1), prior: rows.at(-2) ?? null }
}

export function toCsv(plan) {
  const usd = cents => (cents / 100).toFixed(2)
  const price = n => Number(n.toLocaleString('en-US',{useGrouping:false, maximumFractionDigits:2}))
  const header = 'Purchase,Shares,Price USD,Buy fee USD,Purchase cost USD,Total shares,Total paid USD,Average USD,Break-even USD,Comparison price USD,Exit fee USD,Value USD,Net gain or loss USD'
  const data = plan.rows.map(r => [r.purchase, r.shares, price(r.price), usd(r.feeCents), usd(r.purchaseCents),
    r.totalShares, usd(r.costCents), usd(r.averageCents), usd(r.breakEvenCents), price(plan.marketPrice),
    usd(plan.exitFeeCents), usd(r.valueCents), usd(r.profitCents)].join(','))
  return [header, ...data, ''].join('\r\n')
}
// Turn the exact model output into comparable metrics without parsing display text.
export function scenarioChanges(current, pinned) {
  function values(r) {
    return [
      ['Amount invested', r.current.costCents / 100, '$'],
      ['Average price', r.current.averageCents / 100, '$'],
      ['Break-even price', r.current.breakEvenCents / 100, '$'],
      ['Sale gain or loss', r.current.profitCents / 100, '$']
    ]
  }
  const saved = pinned ? values(pinned) : []
  return values(current).map(([label, value, unit], i) => {
    const before = saved[i]?.[1] ?? null
    const change = before === null || value === null ? null : value - before
    return { label, unit, before, value, change }
  })
}
