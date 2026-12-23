export interface Purchase { shares: number; price: number; fee?: number }
export interface Input { purchases: readonly Purchase[]; marketPrice: number; exitFee?: number }
export interface Entry {
  purchase: number
  shares: number
  price: number
  feeCents: number
  purchaseCents: number
  totalShares: number
  costCents: number
  feesCents: number
  averageCents: number
  breakEvenCents: number
  valueCents: number
  profitCents: number
}
export interface Result {
  rows: Entry[]
  current: Entry
  prior: Entry | null
  marketPrice: number
  exitFeeCents: number
}
export function calculate(input: Input): Result
export function toCsv(plan: Result): string
export function scenarioChanges(current: Result, pinned?: Result): Array<{
  label: string; unit: string; before: number | null; value: number | null; change: number | null
}>
