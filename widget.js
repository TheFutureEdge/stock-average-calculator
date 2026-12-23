import { scenarioChanges, calculate, toCsv } from './index.js'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = cents => usd.format(cents / 100)
const examples = [
  ['Lower price', 54, 0, [[10,100,1],[30,60,1]]],
  ['Higher price', 56, 2, [[20,32,0],[5,45,0],[5,55,0]]],
  ['Fractional', 180, 1, [[0.25,198,0.5],[0.75,176,0.5],[1.5,165,0]]],
]
function example(i) {
  const [,marketPrice,exitFee,rows] = examples[i]
  return { marketPrice, exitFee, purchases: rows.map(([shares,price,fee]) => ({shares,price,fee})) }
}
function field(name, label, value, step) {
  return '<label>' + label + '<input name="' + name + '" aria-label="' + label + (name.match(/\d+$/) ? ' for purchase ' + name.match(/\d+$/)[0] : '') +
    '" type="number" inputmode="decimal" min="0" step="' + step + '" autocomplete="off" required value="' + value + '"></label>'
}
function purchaseFields({shares,price,fee}, i) {
  const n = i+1
  return '<div class="stock-row" data-lot><span aria-hidden="true">' + n + '</span>' +
    field('shares'+n,'Shares',shares,0.000001) + field('price'+n,'Price ($)',price,0.0001) +
    field('fee'+n,'Fee ($)',fee,0.01) + '</div>'
}
function controls(data) {
  return '<div class="stock-lots">' + data.purchases.map(purchaseFields).join('') + '</div>' +
    '<div class="wealth-actions"><button type="button" data-add>Add purchase</button><button type="button" data-remove>Remove last</button></div>' +
    field('marketPrice','Comparison price per share ($)',data.marketPrice,0.0001) + field('exitFee','Fee to sell the whole position ($)',data.exitFee,0.01)
}
function schedule({current,prior,rows,marketPrice,exitFeeCents}) {
  const metric = (label,value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'
  const scale = Math.max(current.costCents, current.valueCents, 1)
  const bar = (name,value) => '<li><div><span>' + name + '</span><b>' + money(value) +
    '</b></div><div class="stock-track"><i style="width:' + (value/scale*100).toFixed(4) + '%"></i></div></li>'
  const table = rows.map(r => '<tr><th scope="row">' + r.purchase + '</th>' + [r.totalShares,money(r.costCents),money(r.averageCents),
    money(r.breakEvenCents),money(r.profitCents)].map(v=>'<td>'+v+'</td>').join('') + '</tr>').join('')
  const delta = prior ? current.profitCents-prior.profitCents : 0
  const comparison = prior ? 'The last purchase adds ' + money(current.purchaseCents) + ' to your cost. The average moves from ' +
    money(prior.averageCents) + ' to ' + money(current.averageCents) + '. At the comparison price, the net result ' +
    (delta ? 'changes by ' + money(delta) : 'stays the same') + '.' : 'Add another purchase to compare how it changes your average and net result.'
  return '<div class="wealth-lead"><h3>Average cost per share</h3><strong>' + money(current.averageCents) +
    '</strong><p>' + money(current.costCents) + ' paid for ' + current.totalShares + ' shares, including ' + money(current.feesCents) + ' in purchase fees.</p><dl>' +
    metric('Break-even price',money(current.breakEvenCents)) + metric('Market value',money(current.valueCents)) + metric('Net gain or loss',money(current.profitCents)) +
    '</dl></div><div class="wealth-chart"><h3>What changed with the last purchase?</h3><p>' + comparison + '</p><ol>' +
    (prior ? bar('Paid before last buy',prior.costCents) : '') + bar('Total paid',current.costCents) + bar('Value at '+usd.format(marketPrice),current.valueCents) +
    '</ol></div><div class="wealth-scroll" tabindex="0" role="region" aria-label="Purchase details"><table><caption>After each purchase</caption>' +
    '<thead><tr><th scope="col">Buy</th><th scope="col">Shares</th><th scope="col">Total paid</th><th scope="col">Average</th><th scope="col">Break-even</th><th scope="col">Net result</th></tr></thead><tbody>' +
    table + '</tbody></table></div><p>Each row uses the same comparison price of ' + usd.format(marketPrice) + ' and one exit fee of ' + money(exitFeeCents) +
    '. Break-even rounds up to a whole cent. A lower average can still leave you with more dollars at risk.</p>'
}
export function renderCalculator() {
  return '<div class="stock-tool"><div class="wealth-controls"><h2>Enter your purchases</h2>' +
    '<p>Start with an example. Use one stock per calculation. Selecting an example replaces the inputs.</p>' +
    '<div class="wealth-scenarios">' + examples.map(([title],i) => '<button type="button" data-scenario="' + i + '">' + title + '</button>').join('') +
    '</div><div class="wealth-fields">' + controls(example(0)) + '</div>' +
    '<div class="wealth-actions"><button type="button" data-export>Download CSV</button><button type="button" data-reset>Reset</button></div>' +
    '<p>Calculated on this device. The CSV contains your share counts, prices and fees.</p></div>' +
    '<div class="wealth-output"><div class="wealth-status" role="status" aria-atomic="true"></div>' +
    '<div data-results>' + schedule(calculate(example(0))) + '</div></div></div>'
}

export function mountCalculator(root) {
  const compare = createComparison()
  const find = selector => root.querySelector(selector)
  const result = find('[data-results]')
  const status = find('[role=status]')
  const download = find('[data-export]')
  const count = () => root.querySelectorAll('[data-lot]').length
  const input = name => find('[name="' + name + '"]')
  function update() {
    find('[data-add]').disabled = count() >= 20
    find('[data-remove]').disabled = count() <= 1
    let plan
    try {
      const purchases = Array.from({ length: count() }, (_,i) => ({
        shares: input('shares' + (i + 1)).valueAsNumber,
        price: input('price' + (i + 1)).valueAsNumber,
        fee: input('fee' + (i + 1)).valueAsNumber,
      }))
      plan = calculate({ purchases, marketPrice: input('marketPrice').valueAsNumber, exitFee: input('exitFee').valueAsNumber })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      download.disabled = true
      const message = document.createElement('p')
      message.className = 'wealth-error'
      message.textContent = status.textContent = error.message
      result.replaceChildren(message)
      return
    }
    download.disabled = false
    // Render validated numbers only. Never insert raw field values.
    result.innerHTML = schedule(plan)
    compare(result, plan)
    status.textContent = 'Average cost ' + money(plan.current.averageCents) + '. Net result ' + money(plan.current.profitCents)
    return plan
  }
  function click(event) {
    const b = event.target.closest('button')
    if (!b || !root.contains(b) || b.disabled) return
    if (b === download) {
      const plan = update()
      if (!plan) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([toCsv(plan)], { type: 'text/csv;charset=utf-8' }))
      link.download = 'stock-average-calculator.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return
    }
    if (b.hasAttribute('data-add')) {
      find('.stock-lots').insertAdjacentHTML('beforeend', purchaseFields({shares: '', price: '', fee: 0}, count()))
      input('shares' + count()).focus()
    } else if (b.hasAttribute('data-remove')) {
      find('.stock-lots').lastElementChild.remove()
      if (count() === 1) find('[data-add]').focus()
    } else if (b.hasAttribute('data-reset') || b.hasAttribute('data-scenario')) {
      find('.wealth-fields').innerHTML = controls(example(Number(b.dataset.scenario ?? 0)))
    } else return
    update()
  }
  root.addEventListener('input', update)
  root.addEventListener('click', click)
  update()
  return () => {
    root.removeEventListener('input', update)
    root.removeEventListener('click', click)
  }
}

// Scoped to one mount. Only model results are retained, never raw fields or storage.
function createComparison() {
  let pinned
  const format = (value, unit) => {
    if (value === null) return 'Not reached'
    const n = Math.abs(value) < 0.005 ? 0 : value
    return unit === '$' ? n.toLocaleString('en-US', {style:'currency', currency:'USD'})
      : n.toLocaleString('en-US',{maximumFractionDigits:2}) + (unit === '%' ? '%' : ' ' + unit)
  }
  return function show(container, current, context = '') {
    const slot = document.createElement('section')
    slot.className = 'plan-compare'
    slot.setAttribute('aria-label','Compare scenarios')
    function draw() {
      const rows = scenarioChanges(current, pinned?.result)
      slot.replaceChildren()
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = pinned ? 'Clear comparison' : 'Pin these results'
      button.onclick = event => {
        event.stopPropagation()
        pinned = pinned ? undefined : { result:current, context }
        draw()
        slot.querySelector('button').focus({preventScroll:true})
      }
      slot.append(button)
      const note = document.createElement('p')
      note.textContent = pinned ? 'Change the inputs to compare against the pinned results in this tab.' : 'Add a purchase or change the exit price to see the effect on your cost and total risk.'
      slot.append(note)
      if (!pinned) return
      const grid = document.createElement('div')
      grid.className = 'plan-values'
      function cell(value, tag = 'span') {
        const el = document.createElement(tag)
        el.textContent = value
        grid.append(el)
      }
      cell('Measure','b')
      cell('Pinned' + (pinned.context ? ' · '+pinned.context : ''),'b')
      cell('Now' + (context ? ' · '+context : ''),'b')
      for (const row of rows) {
        cell(row.label)
        cell(format(row.before,row.unit))
        const delta = row.change
        const label = delta === null ? '' : (delta >= 0.005 ? '+' : '') + format(delta, row.unit === '%' ? 'pp' : row.unit)
        cell(format(row.value,row.unit),'b')
        if (label) {
          const change = document.createElement('small')
          change.textContent = label
          grid.lastChild.append(change)
        }
      }
      slot.append(grid)
      note.textContent = 'Changes below each current value are relative to pinned results.' +
        (rows.some(row=>row.unit === '%' || row.unit === 'pp') ? ' pp means percentage points.' : '')
    }
    draw()
    const first = container.firstElementChild
    if (first) first.after(slot)
    else container.append(slot)
  }
}
