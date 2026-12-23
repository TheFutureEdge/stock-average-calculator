import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calculate,toCsv} from './index.js'
import {renderCalculator} from './widget.js'

const input = {purchases: [{shares:10,price:100,fee:1},{shares:30,price:60,fee:1}],marketPrice:54}
test('unequal purchases change both average and exposure',()=>{
  const {prior,current}=calculate(input)
  assert.equal(prior.averageCents,10010)
  assert.equal(prior.profitCents,-46100)
  assert.equal(current.averageCents,7005)
  assert.equal(current.costCents,280200)
  assert.equal(current.totalShares,40)
  assert.equal(current.profitCents,-64200)
  assert.equal(current.feesCents,200)
})
test('round each purchase once and include exit cost only at sale',()=>{
  const {current,prior}=calculate({purchases:[{shares:0.5,price:1.01}],marketPrice:2,exitFee:0.1})
  assert.equal(current.costCents,51)
  assert.equal(current.breakEvenCents,122)
  assert.equal(current.profitCents,39)
  assert.equal(prior,null)
})
test('minimum whole-cent exit quote rounds up',()=>{
  const {current}=calculate({purchases:[{shares:3,price:10,fee:0.01}],marketPrice:0})
  assert.equal(current.averageCents,1000)
  assert.equal(current.breakEvenCents,1001)
  assert.equal(current.profitCents,-3001)
})
test('supports six share decimals and four price decimals',()=>{
  const p=calculate({purchases:[{shares:0.000001,price:5000.01},{shares:0.123456,price:123.4567}],marketPrice:124})
  assert.equal(p.prior.costCents,1)
  assert.equal(p.current.totalShares,0.123457)
  assert.equal(p.current.costCents,1525)
})
test('reject invalid shares, price, fees, empty rows and unsafe totals',()=>{
  for (const change of [{marketPrice:-1},{marketPrice:NaN},{exitFee:1.005},{purchases:[]},
    {purchases:Array(21).fill(input.purchases[0])},{purchases:Array(2)}, {purchases:[{shares:1e7,price:1e7}]},
    ...[{price:0},{shares:0},{shares:Infinity},{shares:'5'},{shares:0.0000001},{price:1.00001},
        {fee:-0.01},{fee:null},{shares:0.000001,price:1}].map(row=>({purchases:[{...input.purchases[0],...row}]}))])
    assert.throws(()=>calculate({...input,...change}),RangeError)
})
test('CSV includes assumptions, each purchase and net result',()=>{
  const csv=toCsv(calculate(input))
  assert.equal(csv.trim().split('\r\n').length,3)
  assert.match(csv,/2,30,60,1.00,1801.00,40,2802.00,70.05,70.05,54,0.00,2160.00,-642.00/)
})
test('fixed offline example exposes all results without JavaScript',()=>{
  const html=renderCalculator()
  for(const v of ['$70.05','-$642.00','-$181.00','$2,802.00'])assert.ok(html.includes(v))
  assert.doesNotMatch(html,/NaN|Infinity|undefined/)
})
test('2,048 generated positions maintain exact fees, weighted price and break-even',()=>{
  let n=27
  const roll=max=>(n=(Math.imul(n,1664525)+1013904223)>>>0)%max
  for(let i=0;i<2048;i++){
    const lots=Array.from({length:1+roll(20)},()=>({shares:1+roll(100),cents:1+roll(40000),fee:roll(1000)}))
    const exit=roll(1000),price=roll(50000)
    const result=calculate({purchases:lots.map(x=>({shares:x.shares,price:x.cents/100,fee:x.fee/100})),marketPrice:price/100,exitFee:exit/100})
    let cost=0,shares=0
    result.rows.forEach((r,j)=>{
      shares+=lots[j].shares
      cost+=lots[j].cents*lots[j].shares+lots[j].fee
      assert.equal(r.averageCents,Math.round(cost/shares))
      assert.equal(r.breakEvenCents,Math.ceil((cost+exit)/shares))
      assert.equal(r.profitCents,shares*price-cost-exit)
    })
  }
})
import { scenarioChanges } from './index.js'
test('compare raw model results with a pinned scenario without changing either', () => {
  const current = calculate(input)
  const original = JSON.stringify(current)
  assert.equal(scenarioChanges(current).length, 4)
  for (const r of scenarioChanges(current)) {
    assert.equal(r.change, null)
    assert.ok(r.value === null || Number.isFinite(r.value))
  }
  for (const r of scenarioChanges(current, current)) assert.equal(r.change, r.value === null ? null : 0)
  assert.equal(JSON.stringify(current), original)
})

test('CSV rounds sub-cent price columns but keeps fractional shares', () => {
  const plan = calculate({purchases:[{shares:1.23456,price:10.4567,fee:0}],marketPrice:12.3456,exitFee:0})
  const row = toCsv(plan).trim().split('\r\n')[1].split(',')
  assert.equal(row[1], '1.23456')
  assert.equal(row[2], '10.46')
  assert.equal(row[9], '12.35')
  assert.equal(plan.marketPrice, 12.3456)
})
