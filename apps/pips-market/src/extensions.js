import { shuffled } from './words.js'

export const extraSkills = {
  balance: 'Balance scale',
  fraction: 'Pie fractions',
  array: 'Baking arrays',
  chart: 'Market tally',
  hop: 'Skip counting',
}

export const skillUnlockLevel = {
  balance: 2,
  fraction: 3,
  array: 4,
  chart: 4,
  hop: 5,
}

export function unlockedExtraSkills(storyLevel = 1) {
  return Object.keys(extraSkills).filter(id => skillUnlockLevel[id] <= storyLevel)
}

function pluralWord(item, count = 2) {
  return count === 1 ? item : item === 'strawberry' ? 'strawberries' : item + 's'
}

const cap = s => s[0].toUpperCase() + s.slice(1)

const gcd = (a, b) => (b ? gcd(b, a % b) : a)
function fmtFrac(n, d) {
  const g = gcd(n, d)
  return `${n / g}/${d / g}`
}

export function weakSkillFor(results = [], tests = null, storyLevel = 1, excluded = []) {
  if (storyLevel < 2) return null
  const coreEligible = ['pack', 'share', 'finish', 'pattern', 'pay', 'read', 'spell', 'lineup', 'deal']
  const eligible = [...coreEligible, ...unlockedExtraSkills(storyLevel)].filter(id => !excluded.includes(id))

  const missedOnLatest = new Set()
  if (tests && typeof tests === 'object') {
    const keys = Object.keys(tests).sort()
    const latest = keys.length ? tests[keys[keys.length - 1]] : null
    if (latest?.answers) {
      for (const ans of latest.answers) {
        if (!ans.correct) missedOnLatest.add(ans.skill)
      }
    }
  }

  let best = null
  for (const id of eligible) {
    const rows = results.filter(r => r.skill === id).slice(-10)
    const clean = rows.filter(r => r.clean).length
    const cleanRate = rows.length ? clean / rows.length : 1
    const missed = missedOnLatest.has(id)
    if (!missed && (rows.length === 0 || cleanRate >= 0.7)) continue
    const score = (missed ? -0.5 : 0) + cleanRate
    let lastMissIndex = -1
    for (let i = results.length - 1; i >= 0; i--) {
      if (results[i].skill === id && !results[i].clean) {
        lastMissIndex = i
        break
      }
    }
    if (
      !best ||
      score < best.score - 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 && lastMissIndex > best.lastMissIndex)
    ) {
      best = { id, score, lastMissIndex }
    }
  }
  return best ? best.id : null
}

function balanceOrder(base, rand) {
  const { level } = base
  if (level <= 2) {
    const unit = ['apple', 'pear', 'strawberry'][rand(3)]
    const leftCount = 4 + level + rand(3)
    const startRight = 1 + rand(leftCount - 2)
    return {
      ...base,
      unit,
      leftItems: Array(leftCount).fill(unit),
      initial: Array(startRight).fill(unit),
      target: leftCount,
      unitWeight: 1,
      prompt: `Make both sides of the scale balance! Add ${pluralWord(unit)} to the right pan.`,
      action: 'Tap to add fruit until the scale is level.',
    }
  }
  if (level <= 4) {
    const unit = ['apple', 'strawberry'][rand(2)]
    const heavy = ['pie', 'tart', 'cookie'][rand(3)]
    const heavyWeight = level === 3 ? 2 : 3
    const heavyCount = 2 + rand(2)
    const leftExtra = level === 4 ? 1 + rand(2) : 0
    const target = heavyCount * heavyWeight + leftExtra
    const startRight = 1 + rand(Math.min(2, target - 2))
    return {
      ...base,
      unit,
      heavy,
      heavyWeight,
      heavyCount,
      leftExtra,
      leftItems: [...Array(heavyCount).fill(heavy), ...Array(leftExtra).fill(unit)],
      initial: Array(startRight).fill(unit),
      target,
      prompt: `1 ${heavy} weighs as much as ${heavyWeight} ${pluralWord(unit)}. Balance the scale!`,
      action: `Add ${pluralWord(unit)} to level the pans.`,
    }
  }
  const unit = ['apple', 'pear', 'strawberry'][rand(3)]
  const mysteryCount = level === 6 ? 2 : 1
  const mysteryWeight = 2 + rand(level === 6 ? 4 : 5)
  const leftExtra = 1 + rand(3)
  const rightTotal = mysteryCount * mysteryWeight + leftExtra
  return {
    ...base,
    unit,
    mystery: true,
    mysteryCount,
    leftExtra,
    rightTotal,
    initial: [],
    target: mysteryWeight,
    prompt: level === 6
      ? `Two matching mystery boxes plus ${leftExtra} ${pluralWord(unit, leftExtra)} balance ${rightTotal} ${pluralWord(unit)}. What weighs the same as ONE box?`
      : `A mystery box plus ${leftExtra} ${pluralWord(unit, leftExtra)} balances ${rightTotal} ${pluralWord(unit)}. What is inside the box?`,
    action: `Pack ${pluralWord(unit)} into the mystery tray to balance the scale.`,
  }
}

const equivalentFractions = [
  { denom: 6, askNum: 1, askDen: 2, target: 3 },
  { denom: 8, askNum: 1, askDen: 2, target: 4 },
  { denom: 8, askNum: 1, askDen: 4, target: 2 },
  { denom: 8, askNum: 3, askDen: 4, target: 6 },
  { denom: 6, askNum: 1, askDen: 3, target: 2 },
  { denom: 6, askNum: 2, askDen: 3, target: 4 },
]

const sumFractions = [
  { denom: 8, a: 2, b: 2 },
  { denom: 8, a: 2, b: 4 },
  { denom: 8, a: 1, b: 2 },
  { denom: 8, a: 1, b: 4 },
  { denom: 8, a: 3, b: 2 },
  { denom: 8, a: 3, b: 4 },
  { denom: 6, a: 2, b: 3 },
  { denom: 6, a: 1, b: 3 },
  { denom: 6, a: 1, b: 2 },
  { denom: 6, a: 2, b: 2 },
]

function fractionOrder(base, rand) {
  const { level } = base
  const dishArt = ['pie', 'tart', 'shortcake'][rand(3)]
  const dishName = { pie: 'apple pie', tart: 'berry tart', shortcake: 'shortcake' }[dishArt]
  const action = 'Tap pie slices to put them on the plate.'

  if (level <= 2) {
    const denom = level === 1 ? 2 : [2, 4][rand(2)]
    const numer = denom === 2 ? 1 : [1, 3][rand(2)]
    return {
      ...base,
      dishArt,
      dishName,
      denom,
      target: numer,
      displayFrac: `${numer}/${denom}`,
      prompt: `Serve ${numer}/${denom} of the ${dishName}!`,
      action,
    }
  }
  if (level <= 4) {
    const denom = level === 3 ? [3, 4, 6][rand(3)] : [4, 6, 8][rand(3)]
    if (level === 4 && rand(2) === 0) {
      const keep = 1 + rand(Math.min(2, denom - 2))
      const target = denom - keep
      return {
        ...base,
        dishArt,
        dishName,
        denom,
        keep,
        target,
        displayFrac: `${target}/${denom}`,
        prompt: `Leave ${keep}/${denom} of the ${dishName} in the tin. Serve the rest!`,
        action,
      }
    }
    const numer = 1 + rand(denom - 1)
    return {
      ...base,
      dishArt,
      dishName,
      denom,
      target: numer,
      displayFrac: `${numer}/${denom}`,
      prompt: `Serve ${numer}/${denom} of the ${dishName}!`,
      action,
    }
  }
  if (level === 5) {
    const pick = equivalentFractions[rand(equivalentFractions.length)]
    return {
      ...base,
      dishArt,
      dishName,
      denom: pick.denom,
      target: pick.target,
      equivalent: `${pick.askNum}/${pick.askDen}`,
      displayFrac: `${pick.askNum}/${pick.askDen}`,
      prompt: `This ${dishName} has ${pick.denom} slices. Serve ${pick.askNum}/${pick.askDen} of the whole ${dishName}!`,
      action,
    }
  }
  const pick = sumFractions[rand(sumFractions.length)]
  const fmtA = fmtFrac(pick.a, pick.denom)
  const fmtB = fmtFrac(pick.b, pick.denom)
  return {
    ...base,
    dishArt,
    dishName,
    denom: pick.denom,
    target: pick.a + pick.b,
    parts: [fmtA, fmtB],
    displayFrac: `${pick.a + pick.b}/${pick.denom}`,
    prompt: `Fox wants ${fmtA} and Bear wants ${fmtB} of the ${dishName}. Serve enough slices for both!`,
    action,
  }
}

function arrayOrder(base, rand) {
  const { level } = base
  const food = ['cookie', 'donut', 'croissant'][rand(3)]
  if (level <= 4) {
    const gridRows = level <= 2 ? 4 : 5
    const gridCols = level <= 2 ? 4 : 5
    const rows = level <= 2 ? 2 + rand(2) : 2 + rand(3)
    const cols = level <= 2 ? 2 + rand(2) : 3 + rand(3)
    return {
      ...base,
      food,
      mode: 'multiply',
      rows,
      cols,
      gridRows,
      gridCols,
      target: rows * cols,
      prompt: `Bake ${rows} rows with ${cols} ${pluralWord(food)} in each row!`,
      action: 'Tap spots or a row button to fill the baking sheet.',
    }
  }
  if (level === 5) {
    const rows = [2, 3, 4][rand(3)]
    const cols = 2 + rand(4)
    const total = rows * cols
    return {
      ...base,
      food,
      mode: 'divide',
      exactRows: rows,
      cols,
      gridRows: Math.max(4, rows + 1),
      gridCols: Math.max(5, cols + 1),
      target: total,
      prompt: `Arrange ${total} ${pluralWord(food)} into ${rows} equal rows on the baking sheet!`,
      action: `Make ${rows} rows with the same number in each.`,
    }
  }
  const totals = [12, 15, 16, 18, 20]
  const total = totals[rand(totals.length)]
  return {
    ...base,
    food,
    mode: 'factor',
    gridRows: 5,
    gridCols: 6,
    target: total,
    prompt: `Arrange all ${total} ${pluralWord(food)} into equal rows! Use at least 2 rows and at least 2 in each row.`,
    action: 'Build any neat rectangle with equal rows.',
  }
}

function uniqueNumericChoices(answer, distractors, rand) {
  const set = new Set([answer])
  for (const d of distractors) {
    if (d > 0 && d !== answer) set.add(d)
    if (set.size === 3) break
  }
  let bump = 1
  while (set.size < 3) {
    if (answer + bump > 0) set.add(answer + bump)
    if (set.size < 3 && answer - bump > 0) set.add(answer - bump)
    bump++
  }
  return shuffled([...set].map(String), rand)
}

function chartOrder(base, rand) {
  const { level } = base
  const group = rand(2) === 0 ? ['apple', 'pear', 'strawberry'] : ['cookie', 'donut', 'croissant']
  const scale = level >= 5 ? 2 : 1
  const iconPool = shuffled([2, 3, 4, 5, 6], rand).slice(0, 3)
  const bars = group.map((id, i) => ({
    id,
    label: cap(pluralWord(id)),
    icons: iconPool[i],
    value: iconPool[i] * scale,
  }))
  const sorted = [...bars].sort((a, b) => b.value - a.value)
  const highest = sorted[0]
  const middle = sorted[1]
  const lowest = sorted[2]
  const action = 'Read the tally chart and tap the matching answer.'

  if (level <= 2) {
    const qType = rand(3)
    if (qType === 0) {
      return {
        ...base,
        bars,
        scale,
        answer: highest.label,
        choices: shuffled(bars.map(b => b.label), rand),
        highlight: [highest.id],
        prompt: 'Which item sold the most today?',
        action,
      }
    }
    if (qType === 1) {
      return {
        ...base,
        bars,
        scale,
        answer: lowest.label,
        choices: shuffled(bars.map(b => b.label), rand),
        highlight: [lowest.id],
        prompt: 'Which item sold the fewest today?',
        action,
      }
    }
    const targetBar = bars[rand(3)]
    return {
      ...base,
      bars,
      scale,
      answer: String(targetBar.value),
      choices: uniqueNumericChoices(targetBar.value, [targetBar.value + 1, targetBar.value - 1, highest.value], rand),
      highlight: [targetBar.id],
      prompt: `How many ${targetBar.label.toLowerCase()} sold today?`,
      action,
    }
  }
  if (level <= 4) {
    if (rand(2) === 0) {
      const diff = highest.value - lowest.value
      return {
        ...base,
        bars,
        scale,
        answer: String(diff),
        choices: uniqueNumericChoices(diff, [diff + 1, diff + 2, highest.value], rand),
        highlight: [highest.id, lowest.id],
        prompt: `How many more ${highest.label.toLowerCase()} than ${lowest.label.toLowerCase()} sold today?`,
        action,
      }
    }
    const pair = [bars[0], bars[1]]
    const total = pair[0].value + pair[1].value
    return {
      ...base,
      bars,
      scale,
      answer: String(total),
      choices: uniqueNumericChoices(total, [total + 1, total - 1, total + 2], rand),
      highlight: [pair[0].id, pair[1].id],
      prompt: `How many ${pair[0].label.toLowerCase()} and ${pair[1].label.toLowerCase()} sold altogether?`,
      action,
    }
  }
  if (level === 5 || rand(2) === 0) {
    const diff = highest.value - lowest.value
    const iconDiff = highest.icons - lowest.icons
    return {
      ...base,
      bars,
      scale,
      answer: String(diff),
      choices: uniqueNumericChoices(diff, [iconDiff, diff + 2, Math.max(1, diff - 2)], rand),
      highlight: [highest.id, lowest.id],
      prompt: `Each picture stands for 2. How many more ${highest.label.toLowerCase()} than ${lowest.label.toLowerCase()} sold?`,
      action,
    }
  }
  const sumIcons = bars.reduce((s, b) => s + b.icons, 0)
  const total = sumIcons * scale
  return {
    ...base,
    bars,
    scale,
    answer: String(total),
    choices: uniqueNumericChoices(total, [sumIcons, total + 2, total - 2], rand),
    highlight: bars.map(b => b.id),
    prompt: `Each picture stands for 2. How many items sold in all?`,
    action,
  }
}

function hopOrder(base, rand) {
  const { level } = base
  let step
  let start
  let gaps

  if (level === 1) {
    step = [2, 5][rand(2)]
    start = step
    gaps = [2 + rand(3)]
  } else if (level === 2) {
    step = [2, 5, 10][rand(3)]
    start = step * (1 + rand(2))
    gaps = [2 + rand(4)]
  } else if (level === 3) {
    step = [3, 4, 5][rand(3)]
    start = step * (1 + rand(3))
    gaps = [2, 4 + rand(2)]
  } else if (level === 4) {
    step = [3, 4, 6, 10][rand(4)]
    start = 2 + rand(9)
    gaps = [2, 5]
  } else if (level === 5) {
    const mag = [3, 4, 5, 6][rand(4)]
    step = -mag
    start = mag * (6 + rand(3)) + 1 + rand(4)
    gaps = [2, 4]
  } else {
    const mag = [6, 7, 8, 9][rand(4)]
    step = rand(2) === 0 ? mag : -mag
    start = step > 0 ? mag + rand(6) : mag * (6 + rand(3)) + 1 + rand(4)
    gaps = rand(2) === 0 ? [1, 4] : [2, 5]
  }

  const sequence = Array.from({ length: 6 }, (_, i) => start + i * step)
  const stalls = sequence.map((val, i) => (gaps.includes(i) ? null : val))
  const target = gaps.map(i => sequence[i])
  const optSet = new Set(target)
  const mag = Math.abs(step)
  const candidates = [
    target[0] + step,
    target[0] - step,
    target[0] + 1,
    target[0] - 1,
    target[target.length - 1] + 2,
    target[target.length - 1] - 2,
    target[0] + mag + 1,
    target[0] + mag + 2,
  ]
  for (const c of candidates) {
    if (c > 0 && !optSet.has(c)) optSet.add(c)
    if (optSet.size >= target.length + 3) break
  }
  let bump = 1
  while (optSet.size < target.length + 3) {
    const val = target[0] + bump
    if (val > 0 && !optSet.has(val)) optSet.add(val)
    bump++
  }
  const options = shuffled([...optSet], rand)

  return {
    ...base,
    step,
    sequence,
    stalls,
    target,
    options,
    prompt: step > 0
      ? `Biscuit hops forward by ${step}s! Fill the missing stall ${target.length > 1 ? 'numbers' : 'number'}.`
      : `Biscuit rides back by ${mag}s! Fill the missing stall numbers.`,
    action: 'Tap the missing stall numbers from left to right.',
  }
}

export function extensionOrder(base, rand) {
  switch (base.skill) {
    case 'balance': return balanceOrder(base, rand)
    case 'fraction': return fractionOrder(base, rand)
    case 'array': return arrayOrder(base, rand)
    case 'chart': return chartOrder(base, rand)
    case 'hop': return hopOrder(base, rand)
    default: return base
  }
}

export function balanceRightWeight(order, items) {
  if (order.mystery) return order.rightTotal
  return items.reduce((s, id) => s + (id === order.heavy ? order.heavyWeight : 1), 0)
}

export function balanceLeftWeight(order, items) {
  if (order.mystery) return order.mysteryCount * items.length + order.leftExtra
  return order.target
}

function arrayRowCounts(order, items) {
  const seen = new Set()
  const rows = new Map()
  for (const key of items) {
    if (typeof key !== 'string' || seen.has(key)) continue
    const [rStr, cStr] = key.split('-')
    const r = Number(rStr)
    const c = Number(cStr)
    if (!Number.isInteger(r) || !Number.isInteger(c)) continue
    if (r < 0 || r >= order.gridRows || c < 0 || c >= order.gridCols) continue
    seen.add(key)
    rows.set(r, (rows.get(r) ?? 0) + 1)
  }
  return { count: seen.size, rowCounts: [...rows.values()].filter(n => n > 0) }
}

export function checkExtension(order, items) {
  switch (order.skill) {
    case 'balance': {
      if (order.mystery) {
        if (items.length === 0) return `Add ${pluralWord(order.unit)} into the mystery tray first.`
        if (items.length < order.target) return 'The mystery side is still too light. Add more!'
        if (items.length > order.target) return 'Too heavy! Tap one to take it out.'
        return ''
      }
      const weight = balanceRightWeight(order, items)
      if (weight === order.target) return ''
      return weight < order.target
        ? 'The right pan is too light. Add a little more!'
        : 'The right pan is too heavy. Tap one to take it out.'
    }
    case 'fraction': {
      const unique = [...new Set(items)].filter(i => Number.isInteger(i) && i >= 0 && i < order.denom)
      if (unique.length === order.target) return ''
      if (unique.length === 0) return 'Tap slices of the pie to serve them.'
      return unique.length < order.target
        ? `You served ${unique.length}/${order.denom}. Try a little more!`
        : `You served ${unique.length}/${order.denom}. Tap a slice to put it back.`
    }
    case 'array': {
      const { count, rowCounts } = arrayRowCounts(order, items)
      if (count === 0) return `Tap the baking sheet to place ${pluralWord(order.food)}.`
      if (order.mode === 'multiply') {
        if (rowCounts.length !== order.rows) {
          return `You filled ${rowCounts.length} ${rowCounts.length === 1 ? 'row' : 'rows'}. We need ${order.rows} rows!`
        }
        if (rowCounts.some(c => c !== order.cols)) {
          return `Make sure every row has exactly ${order.cols} ${pluralWord(order.food)}.`
        }
        return ''
      }
      if (order.mode === 'divide') {
        if (count !== order.target) {
          return `You placed ${count} ${pluralWord(order.food, count)}. We need all ${order.target}!`
        }
        if (rowCounts.length !== order.exactRows) {
          return `Arrange them into ${order.exactRows} equal rows.`
        }
        if (rowCounts.some(c => c !== rowCounts[0])) {
          return 'Every row must have the same number of treats!'
        }
        return ''
      }
      if (count !== order.target) {
        return `You placed ${count} ${pluralWord(order.food, count)}. Use all ${order.target}!`
      }
      if (rowCounts.length < 2) return 'Use at least 2 equal rows!'
      if (rowCounts.some(c => c !== rowCounts[0]) || rowCounts[0] < 2) {
        return 'Make every row equal, with at least 2 treats in each row!'
      }
      return ''
    }
    case 'chart': {
      if (!items.length) return 'Pick an answer from the chart.'
      return items[0] === order.answer ? '' : 'Check the bars and numbers on the tally chart again.'
    }
    case 'hop': {
      if (items.length < order.target.length) return 'Fill every missing stall sign.'
      const wrong = order.target.findIndex((val, i) => items[i] !== val)
      if (wrong < 0) return ''
      return `Check the ${wrong === 0 ? 'first' : 'second'} missing stall. Count by ${Math.abs(order.step)}s!`
    }
    default:
      return ''
  }
}

export function hintExtension(order, items) {
  switch (order.skill) {
    case 'balance': {
      if (order.mystery) {
        const diff = order.rightTotal - order.leftExtra
        return order.mysteryCount === 2
          ? `Take ${order.leftExtra} away from ${order.rightTotal} to get ${diff}. Split ${diff} equally for the two boxes!`
          : `Take ${order.leftExtra} away from ${order.rightTotal}. What is left goes inside the mystery box!`
      }
      if (order.heavy) {
        return `Each ${order.heavy} counts as ${order.heavyWeight}. Count the left pan in ${order.heavyWeight}s${order.leftExtra ? `, then add ${order.leftExtra}` : ''}.`
      }
      const right = balanceRightWeight(order, items)
      return `Left pan has ${order.target}. Right pan has ${right}. Add ${Math.max(0, order.target - right)} more!`
    }
    case 'fraction': {
      if (order.parts) {
        return `Turn ${order.parts[0]} and ${order.parts[1]} into slices out of ${order.denom}, then add the slices together.`
      }
      if (order.equivalent) {
        return `Split all ${order.denom} slices into ${order.equivalent.split('/')[1]} equal groups. Count ${order.equivalent.split('/')[0]} of those groups!`
      }
      if (order.keep) {
        return `There are ${order.denom} slices in all. Leave ${order.keep} untouched and serve the other ${order.target}.`
      }
      return `The whole ${order.dishName} has ${order.denom} equal slices. Tap ${order.target} of them!`
    }
    case 'array': {
      if (order.mode === 'multiply') {
        return `Fill ${order.rows} rows, putting ${order.cols} ${pluralWord(order.food)} in each row (${order.rows} × ${order.cols} = ${order.target}).`
      }
      if (order.mode === 'divide') {
        return `Share ${order.target} equally into ${order.exactRows} rows: ${order.target} ÷ ${order.exactRows} = ${order.cols} in each row.`
      }
      return `Try making equal rows that multiply to ${order.target}, like ${order.target % 4 === 0 ? `4 rows of ${order.target / 4}` : `3 rows of ${order.target / 3}`}.`
    }
    case 'chart': {
      if (order.scale > 1) {
        return `Remember each picture equals ${order.scale}. Count the pictures in each bar and multiply by ${order.scale}!`
      }
      return 'Count the pictures in each highlighted column, then compare carefully.'
    }
    case 'hop': {
      const dir = order.step > 0 ? 'add' : 'subtract'
      const gapIdx = order.stalls.findIndex(v => v === null)
      const prev = gapIdx > 0 ? order.sequence[gapIdx - 1] : order.sequence[gapIdx + 1] - order.step
      return `Start at ${prev} and ${dir} ${Math.abs(order.step)} to find the first missing stall!`
    }
    default:
      return ''
  }
}

export function visualHintFor(order, items) {
  switch (order.skill) {
    case 'balance':
      return order.mystery
        ? 'Weight numbers are now shown on both pans. Watch the beam level out!'
        : 'Check the weight numbers on both pans to make them match.'
    case 'fraction':
      return `Slice labels are shown! Each slice is 1/${order.denom} of the ${order.dishName}.`
    case 'array':
      return 'Row and column numbers are lit up on the baking sheet!'
    case 'chart':
      return 'Look at the totals above the highlighted bars on the tally chart!'
    case 'hop':
      return `Each hop arrow is labeled ${order.step > 0 ? '+' + order.step : '−' + Math.abs(order.step)}!`
    case 'pack':
      return order.crates10
        ? 'Each ×10 box holds 10 fruits. Count tens first, then ones!'
        : 'Look at the 5-frame spots in the basket to count cleanly.'
    case 'finish':
      return order.equation
        ? 'Check the bar picture! It shows how each change connects.'
        : order.crates10
          ? 'Count the ×10 boxes and singles in the basket first.'
          : 'Use the 5-frame spots in the basket to count from what is there.'
    case 'pay':
      return order.equation
        ? 'Check the bar picture and look at the glowing coin!'
        : 'Start with the glowing coin to build the amount faster.'
    case 'timer':
      return order.clock
        ? 'Watch the shaded wedge on the clock starting from the start time!'
        : 'Count the minutes on the dial in steps of 5, then 1.'
    case 'share':
      return 'Go around the plates one treat at a time and check each pile.'
    case 'pattern':
      return 'Say the fruit pattern out loud from left to right.'
    case 'lineup':
      return 'Place the first and last guests you know, then fit the rest!'
    case 'deal':
      return 'Check the treat count first, then compare total prices.'
    case 'shop':
      return 'Check one row of the shopping list at a time.'
    case 'mix':
      return 'Look for which ingredient goes last or first in the note.'
    case 'read':
      return order.clue ?? 'Check every clue in the sentence carefully.'
    case 'spell':
      return 'Say the word slowly and listen for the first sound!'
    default:
      return ''
  }
}

export function praiseExtension(order, items) {
  switch (order.skill) {
    case 'balance':
      return order.mystery
        ? `Balanced! Each mystery box holds ${order.target} ${pluralWord(order.unit, order.target)}!`
        : `Perfect balance! Both pans weigh ${order.target}!`
    case 'fraction':
      return `Delicious! That’s ${order.target}/${order.denom}${order.equivalent ? ` (${order.equivalent})` : ''} of the ${order.dishName}!`
    case 'array': {
      const { rowCounts } = arrayRowCounts(order, items)
      const r = rowCounts.length
      const c = rowCounts[0] ?? 0
      return `Warm and golden! ${r} × ${c} = ${order.target} ${pluralWord(order.food)}!`
    }
    case 'chart':
      return `Spot on! The tally chart shows ${order.answer}!`
    case 'hop':
      return `Ring-ring! Biscuit made every stop: ${order.target.join(' and ')}!`
    default:
      return 'Great work!'
  }
}

export function reviewExtension(o, items) {
  switch (o.skill) {
    case 'balance': {
      if (o.mystery) {
        return {
          question: o.prompt,
          attempt: `${items.length} ${pluralWord(o.unit, items.length)} per box`,
          lesson: `${o.mysteryCount > 1 ? `Two boxes + ${o.leftExtra} = ${o.rightTotal}, so two boxes = ${o.rightTotal - o.leftExtra} and one box = ${o.target}` : `One box + ${o.leftExtra} = ${o.rightTotal}, so the box holds ${o.target}`}.`,
        }
      }
      const weight = balanceRightWeight(o, items)
      return {
        question: o.prompt,
        attempt: `Right pan weighed ${weight}`,
        lesson: `The left pan weighs ${o.target}, so the right pan needs ${o.target} ${pluralWord(o.unit)}.`,
      }
    }
    case 'fraction':
      return {
        question: o.prompt,
        attempt: `${items.length}/${o.denom} of the ${o.dishName}`,
        lesson: `The ${o.dishName} has ${o.denom} equal slices. Serve ${o.target}/${o.denom}${o.equivalent ? ` (equal to ${o.equivalent})` : ''}.`,
      }
    case 'array': {
      const { count, rowCounts } = arrayRowCounts(o, items)
      return {
        question: o.prompt,
        attempt: `${count} ${pluralWord(o.food, count)} in ${rowCounts.length} rows`,
        lesson: o.mode === 'multiply'
          ? `Make ${o.rows} equal rows of ${o.cols}: ${o.rows} × ${o.cols} = ${o.target}.`
          : o.mode === 'divide'
            ? `Split ${o.target} into ${o.exactRows} equal rows of ${o.cols}.`
            : `Arrange all ${o.target} into equal rows (for example, ${o.target % 4 === 0 ? `4 rows of ${o.target / 4}` : `3 rows of ${o.target / 3}`}).`,
      }
    }
    case 'chart':
      return {
        question: o.prompt,
        context: o.bars.map(b => `${b.label}: ${b.value}`).join(' · '),
        attempt: String(items[0] ?? 'No choice'),
        lesson: `Reading the tally chart${o.scale > 1 ? ` (each picture = ${o.scale})` : ''} gives ${o.answer}.`,
      }
    case 'hop':
      return {
        question: o.prompt,
        context: o.stalls.map(v => (v == null ? '?' : v)).join(' → '),
        attempt: items.join(', ') || 'Empty',
        lesson: `Counting by ${o.step > 0 ? '+' + o.step : o.step} fills the missing spots with ${o.target.join(' and ')}.`,
      }
    default:
      return { question: o.prompt, attempt: String(items), lesson: '' }
  }
}
