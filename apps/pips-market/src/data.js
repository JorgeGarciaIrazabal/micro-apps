export const fruits = ['apple', 'pear', 'strawberry']
export const treats = ['cookie', 'donut', 'croissant']
export const friends = ['fox', 'bunny', 'bear', 'duck']
export const stickers = [
  'Queen Berry', 'Bumble', 'Cherry Swirl', 'Sunny', 'Toadstool Cottage',
  'Little Peep', 'Rainbow', 'Carrot Express', 'Chef Cinnamon',
]

export const skills = {
  pack: 'Counting & comparing',
  share: 'Sharing fairly',
  finish: 'Adding & taking away',
  pattern: 'Patterns',
  pay: 'Money',
}
export const roundSize = Object.keys(skills).length
export const practiceSize = 3 * roundSize
export const total = practiceSize + roundSize

export const breaks = [
  'Find 6 little things. Can you share them fairly between two people? What if one more person joins?',
  'Make a pattern with claps and taps. Can your grown-up guess what comes next? Now swap!',
  'Hide some of 5 little things under a cup. Show the rest. Can your grown-up guess how many are hiding? Swap turns!',
  'Find 3 things that fit in your hand. Put them in size order. Can you find one that fits between two of them?',
  'Build two towers of the same height. Take 2 blocks from one. How can you make them match again?',
  'Set a pretend table for 3. Everyone needs a cup and a spoon. How many things do you need? Check together!',
]

export function plural(item, count = 2) {
  return count === 1 ? item : item === 'strawberry' ? 'strawberries' : item + 's'
}

export function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}

// A day's shuffle stays stable through page reloads.
function randomFrom(seed) {
  let value = Math.imul(seed, 2654435761) >>> 0
  return limit => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return Math.floor((value / 4294967296) * limit)
  }
}

export function levelFor(results, skill) {
  const recent = results.filter(r => r.skill === skill).slice(-6)
  const independent = recent.filter(r => r.clean).length
  return independent >= 5 ? 3 : independent >= 3 ? 2 : 1
}

export function makeOrder(day, index, results) {
  const seed = Number(day.replaceAll('-', ''))
  const round = Math.floor(index / roundSize)
  const visit = index % roundSize
  const rand = randomFrom(seed + 7919 * index)
  const sequence = Object.keys(skills)
  // Mix the order within later rounds, keeping all five skills in each one.
  const offset = round === 0 ? 0 : (seed + round) % roundSize
  const skill = sequence[(visit + offset) % roundSize]
  const level = levelFor(results, skill)
  const first = results.length === 0 && index === 0
  const a = first ? 0 : rand(3)
  const b = first ? 1 : (a + 1 + rand(2)) % 3
  const [x, y] = [fruits[a], fruits[b]]
  const base = { skill, level, friend: friends[(index + (index ? seed % 3 : 0)) % 4], initial: [] }
  if (skill === 'pack') {
    const action = 'Tap or drag fruit into the basket.'
    if (level === 3) {
      const target = 5 + rand(6)
      return { ...base, x, y, target, action,
        prompt: `Pack ${target} fruits. Use both, but more ${plural(x)} than ${plural(y)}!` }
    }
    const n = first ? 3 : 2 + rand(3)
    const m = first ? 2 : level === 2 ? n + (rand(2) ? 1 : -1) : 1 + rand(3)
    const prompt = level === 1 ? `Can I have ${n} ${plural(x)} and ${m} ${plural(y, m)}, please?`
      : `Pack ${n} ${plural(x)}. Then pack 1 ${m > n ? 'more' : 'fewer'} ${y} than that!`
    return { ...base, x, y, n, m, prompt, action }
  }
  if (skill === 'finish') {
    const remove = (seed + round) % 2 === 0
    const target = level === 3 && !remove ? 10 : 4 + rand(2) + level
    const start = remove ? target + 1 + rand(10 - target) : 1 + rand(target - 2)
    const initial = Array.from({ length: start }, () => x)
    return { ...base, initial, target, x, y,
      prompt: remove ? `Oops, too many! Leave just ${target} ${plural(x)}.`
        : `Add ${plural(y)} to make ${target} fruits in all!`,
      action: remove ? 'Tap fruit in the basket to take it out.' : 'Count what’s there first. Then add fruit.' }
  }
  if (skill === 'share') {
    const plates = level === 1 ? 2 : level === 2 ? 3 : 2 + rand(2)
    const each = 2 + rand(level === 3 && plates === 2 ? 5 : Math.min(level + 1, 3))
    const food = treats[a]
    return { ...base, plates, each, food, target: plates * each,
      prompt: `Share ${plates * each} ${plural(food)} fairly. Same on every plate!`,
      action: 'Tap a plate to share. Tap minus to take one back.' }
  }
  if (skill === 'pattern') {
    const c = 3 - a - b
    const unit = level === 1 ? [x, y] : level === 2 ? [x, x, y] : rand(2) ? [x, y, fruits[c]] : [x, y, y, x]
    const prefix = [...unit, ...unit]
    return { ...base, unit, prefix, target: unit.slice(0, 3),
      prompt: 'Finish my fruit skewer. What comes next?',
      action: 'Tap fruit to finish the pattern.' }
  }
  const target = 3 + rand(4) + (level - 1) * 4
  const food = treats[b]
  const coins = level === 3 ? Math.floor(target / 5) + Math.ceil((target % 5) / 2) : null
  return { ...base, food, target, coins,
    prompt: `My ${food} costs ${target} cents. ${coins ? 'Pay with ' + coins + ' coins!' : 'Can you pay exactly?'}`,
    action: 'Tap coins to pay. Each number tells its value.' }
}

const count = (items, type) => items.filter(item => item === type).length
export const sum = items => items.reduce((n, value) => n + value, 0)

// An empty message means that the whole order is correct.
export function check(order, items) {
  const { skill, x, y, n, m, target, each, plates, initial } = order
  if (skill === 'pack') {
    const extra = items.find(item => item !== x && item !== y)
    if (extra) return `Tap the ${extra} to put it back.`
    if (target) {
      if (items.length !== target) return `Count again. There are ${items.length} fruits. We need ${target}.`
      if (!items.includes(y)) return `Swap one ${x} for a ${y}.`
      if (count(items, x) <= count(items, y)) return `Try swapping a ${y} for a ${x}.`
      return ''
    }
    for (const [type, goal] of [[x, n], [y, m]]) {
      const amount = count(items, type)
      if (amount !== goal) return amount < goal ? `We need more ${plural(type)}. Count again!`
        : `Too many ${plural(type)}! Tap one to put it back.`
    }
  }
  if (skill === 'finish') {
    if (initial.length > target) {
      if (items.some(i => i !== x)) return `Only keep ${plural(x)} in the basket.`
    } else {
      if (count(items, x) !== initial.length) return `Keep the first ${initial.length} ${plural(x, initial.length)}.`
      if (items.some(i => i !== x && i !== y)) return `Only add ${plural(y)} to the basket.`
    }
    if (items.length !== target) return `You have ${items.length}. ${items.length > target ? 'Take some out.' : 'Add a little more.'}`
  }
  if (skill === 'share') {
    if (items.length < target) return 'There are treats left to share!'
    for (let i = 0; i < plates; i++) {
      if (count(items, i) > each) return `Plate ${i + 1} has too many. Tap a treat to take it back.`
    }
  }
  if (skill === 'pattern') {
    if (items.length < target.length) return 'Fill all the empty spots.'
    const mismatch = target.findIndex((type, i) => type !== items[i])
    if (mismatch >= 0) return `Check the ${['first', 'second', 'third'][mismatch]} fruit you added. Does the pattern repeat?`
  }
  if (skill === 'pay' && sum(items) !== target) {
    return `You paid ${sum(items)}. ${sum(items) > target ? 'Take a coin back.' : 'Add a little more.'}`
  }
  if (skill === 'pay' && order.coins && items.length !== order.coins) {
    return 'Right price! Can you use fewer coins? Try a 5.'
  }
  return ''
}

export function hint(order, items) {
  const { skill, x, y, n, m, target, unit } = order
  if (skill === 'share') return 'Give each plate one treat, then go around again.'
  if (skill === 'pattern') return 'Keep saying “' + unit.join(', ') + '” as you go.'
  if (skill === 'pay') return order.coins ? 'Start with two 5s. How much more do you need?' :
    `You have ${sum(items)}. Try counting in twos, then ones to get to ${target}.`
  if (skill === 'finish') return `Count from ${items.length} to ${target}. Tap once for each step.`
  if (target) return `Start with one ${y}. Can you fill the rest with ${plural(x)}?`
  return `You have ${count(items, x)} of ${n} ${plural(x)} and ${count(items, y)} of ${m} ${plural(y, m)}.`
}

export function praise(order, items) {
  switch (order.skill) {
    case 'pack': return `Thank you! That’s ${items.length} fruits in all!`
    case 'finish': return `Just right! ${order.target} fruits for my picnic!`
    case 'share': return `Fair and square! ${order.each} on each plate!`
    case 'pattern': return 'You found the pattern! Yum!'
    case 'pay': return `Exactly ${order.target} cents! Thank you!`
  }
}
