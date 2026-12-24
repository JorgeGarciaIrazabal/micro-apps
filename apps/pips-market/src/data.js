import { lineup, deal } from './challenges.js'
import {
  checkExtension, extensionOrder, extraSkills, hintExtension, praiseExtension,
  skillUnlockLevel, unlockedExtraSkills, visualHintFor, weakSkillFor,
} from './extensions.js'
import { cookingCheck } from './recipes.js'
import { spelling, wordHint, wordOrder } from './words.js'
import { fruitStory, moneyStory } from './stories.js'
import { legacyTotal, roundSize, total } from './schedule.js'

export { extraSkills, roundSize, skillUnlockLevel, total, unlockedExtraSkills, visualHintFor, weakSkillFor }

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
  read: 'Reading clues',
  spell: 'Spelling',
  shop: 'Scaling recipes',
  mix: 'Following directions',
  timer: 'Elapsed time',
  lineup: 'Logical order',
  deal: 'Comparing deals',
}
export const allSkills = { ...skills, ...extraSkills }

export const fruitKind = item => (typeof item === 'string' ? item.split(':')[0] : item)
export const fruitQty = item => (typeof item === 'string' && item.endsWith(':10') ? 10 : 1)
export const countFruit = (items, type) => items.reduce((n, item) => n + (fruitKind(item) === type ? fruitQty(item) : 0), 0)
export const totalFruit = items => items.reduce((n, item) => n + fruitQty(item), 0)

function minCoinsFor(amount, denominations = [1, 2, 5]) {
  let due = amount
  let count = 0
  for (const coin of [...denominations].sort((a, b) => b - a)) {
    while (due >= coin) {
      count++
      due -= coin
    }
  }
  return count
}
// Keep saved positions, breaks and sticker milestones on the same five-order cycle.
const legacyRounds = [
  ['finish', 'spell', 'share', 'read', 'pay'],
  ['pack', 'pattern', 'read', 'lineup', 'finish'],
  ['pay', 'spell', 'pack', 'deal', 'pack'],
]
const rounds = [
  legacyRounds[0],
  ['pack', 'pack', 'pattern', 'lineup', 'finish'],
  ['pay', 'deal', 'read', 'pack', 'share'],
]
const math = ['pay', 'finish']
export const practiceSize = total - roundSize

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

export function levelFor(results, skill, mode = 'Stretch') {
  if (mode === 'Expert') return 6
  const recent = results.filter(r => r.skill === skill).slice(-6)
  const independent = recent.filter(r => r.clean).length
  if (mode === 'Stretch') {
    if (independent >= 3 && independent >= recent.length - 1) return 6
    const last = recent.slice(-3)
    return last.length === 3 && last.every(r => !r.clean && r.level >= 5) ? 4 : 5
  }
  if (independent >= 5) return 4
  if (independent >= 3) return 3
  if (skill === 'spell' || skill === 'read') return independent >= 2 ? 2 : 1
  return recent.length >= 2 && independent < 2 ? 1 : 2
}

export function makeOrder(day, index, results, mode = 'Stretch', goal = total, run = 0, storyLevel = 1, tests = null) {
  const seed = Number(day.replaceAll('-', '')) + run * 10007
  const round = Math.floor(index / roundSize)
  const visit = index % roundSize
  const offset = (seed + round) % math.length
  const schedule = goal === legacyTotal ? legacyRounds : rounds
  const sequence = schedule[round] ?? [math[offset], 'read', 'pack', 'spell', 'share']
  if (round === 0 && visit > 0) {
    const slot = 1 + (visit - 1 + seed) % (roundSize - 1)
    return skillOrder(sequence[slot], day, index, results, mode, { run, storyLevel })
  }
  // Rotate the open slots around the fixed shop and kitchen tasks.
  const slots = goal === legacyTotal ? [6, 8, 12, 13] : [6, 7, 8, 11, 12]
  const slot = slots.indexOf(index)
  if (slot >= 0 && storyLevel >= 2 && goal !== legacyTotal) {
    const rotatedFor = pos => {
      const r = slots[(pos + seed) % slots.length]
      return schedule[Math.floor(r / roundSize)][r % roundSize]
    }
    const plan = {
      6: rotatedFor(0),
      7: rotatedFor(1),
      8: rotatedFor(2),
      11: rotatedFor(3),
      12: rotatedFor(4),
    }
    let adaptiveSlot = 8
    let adaptiveSkill = null
    if (storyLevel === 2) {
      plan[7] = 'balance'
      adaptiveSkill = weakSkillFor(results, tests, storyLevel, ['shop', 'mix', 'timer', 'balance'])
      if (adaptiveSkill) plan[adaptiveSlot] = adaptiveSkill
    } else if (storyLevel === 3) {
      plan[7] = 'balance'
      plan[11] = 'fraction'
      adaptiveSkill = weakSkillFor(results, tests, storyLevel, ['shop', 'mix', 'timer', 'balance', 'fraction'])
      if (adaptiveSkill) plan[adaptiveSlot] = adaptiveSkill
    } else if (storyLevel === 4) {
      plan[6] = 'chart'
      plan[7] = 'balance'
      plan[11] = 'fraction'
      plan[12] = 'array'
      adaptiveSkill = weakSkillFor(results, tests, storyLevel, ['shop', 'mix', 'timer', 'chart', 'balance', 'fraction', 'array'])
      if (adaptiveSkill) plan[adaptiveSlot] = adaptiveSkill
    } else {
      const extras = ['hop', 'balance', 'fraction', 'array', 'chart']
      const rot = storyLevel === 5 ? 0 : (seed + storyLevel - 5) % extras.length
      const corePool = ['pattern', 'lineup', 'deal', 'pack']
      plan[6] = extras[rot]
      plan[7] = extras[(rot + 1) % extras.length]
      plan[11] = extras[(rot + 2) % extras.length]
      plan[12] = corePool[(seed + storyLevel) % corePool.length]
      adaptiveSkill = weakSkillFor(results, tests, storyLevel, ['shop', 'mix', 'timer', plan[6], plan[7], plan[11], plan[12]])
      plan[adaptiveSlot] = adaptiveSkill ?? extras[(rot + 3) % extras.length]
    }
    const chosen = plan[index]
    const order = skillOrder(chosen, day, index, results, mode, { run, storyLevel })
    return index === adaptiveSlot && adaptiveSkill ? { ...order, adaptive: true } : order
  }
  const rotated = slots[(slot + seed) % slots.length]
  const skill = slot < 0 ? sequence[visit] : schedule[Math.floor(rotated / roundSize)][rotated % roundSize]
  return skillOrder(skill, day, index, results, mode, { run, storyLevel })
}

export function skillOrder(skill, day, index, results, mode, { level = levelFor(results, skill, mode), lessonIndex = index, run = 0, storyLevel = 1 } = {}) {
  const seed = Number(day.replaceAll('-', '')) + run * 10007
  const round = Math.floor(lessonIndex / roundSize)
  const rand = randomFrom(seed + 7919 * index)
  const first = results.length === 0 && index === 0
  const a = first ? 0 : rand(3)
  const b = first ? 1 : (a + 1 + rand(2)) % 3
  const [x, y] = [fruits[a], fruits[b]]
  const base = { skill, level, friend: friends[(index + (index ? seed % 3 : 0)) % 4], initial: [] }
  if (Object.hasOwn(extraSkills, skill)) return extensionOrder(base, rand)
  if (skill === 'lineup') return lineup(base, rand)
  if (skill === 'deal') return deal(base, rand)
  if (skill === 'read' || skill === 'spell') {
    // Cycle through a level's words before repeating them, including across days.
    const visits = results.filter(row => row.skill === skill && row.level === level).length
    return wordOrder(base, visits, rand)
  }
  if (skill === 'pack') {
    const action = 'Tap or drag fruit into the basket.'
    if (storyLevel >= 3 && level >= 3 && (index + seed) % 2 === 0) {
      const n = 13 + rand(level >= 5 ? 14 : 16)
      const m = level >= 5 ? 2 + rand(5) : 0
      return {
        ...base,
        x,
        y,
        n,
        m,
        crates10: true,
        prompt: m
          ? `Pack ${n} ${plural(x)} and ${m} ${plural(y)}. Use boxes of 10 to pack fast!`
          : `Pack ${n} ${plural(x)} for the village feast! Use boxes of 10 and singles.`,
        action: 'Tap a ×10 box or single fruit to pack.',
      }
    }
    if (level >= 5) {
      const z = fruits[3 - a - b]
      const m = 2 + rand(2)
      const n = level === 6 ? 2 * m : m + 1 + rand(2)
      const extra = 1 + rand(Math.min(2, 10 - n - m))
      const clue = level === 6 ? `twice as many ${plural(x)} as ${plural(y)}`
        : `${n - m} more ${plural(x, n - m)} than ${plural(y)}`
      return { ...base, x, y, z, n, m, extra, action,
        prompt: `Pack ${n + m + extra} fruits. Include ${extra} ${plural(z, extra)} and ${clue}.` }
    }
    if (level === 4) {
      const m = 2 + rand(3)
      const n = m + 1 + rand(2)
      return { ...base, x, y, n, m, action,
        prompt: `Pack ${n + m} fruits. I need ${n - m} more ${plural(x, n - m)} than ${plural(y)}.` }
    }
    if (level === 3) {
      const target = 5 + rand(6)
      return { ...base, x, y, target, action,
        prompt: `Pack ${target} fruits. Use both, but more ${plural(x)} than ${plural(y)}!` }
    }
    const n = first ? 4 : 3 + rand(2)
    const m = first ? 2 : level === 2 ? n + (rand(2) ? 1 : -1) * (1 + rand(2)) : 1 + rand(3)
    const prompt = level === 1 ? `Can I have ${n} ${plural(x)} and ${m} ${plural(y, m)}, please?`
      : `Pack ${n} ${plural(x)}. Then pack ${Math.abs(m - n)} ${m > n ? 'more' : 'fewer'} ${plural(y, Math.abs(m - n))} than that!`
    return { ...base, x, y, n, m, prompt, action }
  }
  if (skill === 'finish') {
    if (storyLevel >= 3 && level >= 3 && level <= 4 && (seed + round) % 2 === 1) {
      const remove = (index + seed) % 2 === 0
      if (remove) {
        const tens = 2 + rand(2)
        const ones = 1 + rand(4)
        const start = tens * 10 + ones
        const take = ones + 2 + rand(5)
        const target = start - take
        const initial = [...Array(tens).fill(`${x}:10`), ...Array(ones).fill(x)]
        return {
          ...base,
          x,
          y: x,
          initial,
          target,
          crates10: true,
          prompt: `I had ${start} ${plural(x)} in boxes and singles. I sold ${take}. Leave what’s left!`,
          action: 'Unpack a ×10 box if needed, then tap fruit to take it out.',
        }
      }
      const ones = 2 + rand(6)
      const start = 10 + ones
      const target = start + 6 + rand(10)
      const initial = [`${x}:10`, ...Array(ones).fill(x)]
      return {
        ...base,
        x,
        y: x,
        initial,
        target,
        crates10: true,
        prompt: `We have ${start} ${plural(x)}. Pack more so there are ${target} in all!`,
        action: 'Add ×10 boxes or single fruit to reach the total.',
      }
    }
    if (level >= 5) return fruitStory(base, x, rand, level === 6, (seed + round) % 4)
    const remove = (seed + round) % 2 === 0
    if (level >= 3) {
      const start = remove ? 9 + rand(2) : 2 + rand(2)
      const first = 4 + rand(2)
      const second = level === 4 ? 2 + rand(3) : 2
      const target = remove ? start - first - second : first + second
      return { ...base, x, y: x, initial: Array(start).fill(x), target,
        prompt: remove ? `I had ${start} ${plural(x)}. I sold ${first}, then ${second} more. Take them out!`
          : `We need ${first} ${plural(x)} for jam and ${second} for pie. Add the rest!`,
        action: remove ? 'Tap the fruit you sold.' : 'Keep what’s there. Add the same kind of fruit.' }
    }
    const target = 4 + rand(2) + level
    const start = remove ? target + 1 + rand(10 - target) : 1 + rand(target - 2)
    const initial = Array.from({ length: start }, () => x)
    return { ...base, initial, target, x, y,
      prompt: remove ? `Oops, too many! Leave just ${target} ${plural(x)}.`
        : `Add ${plural(y)} to make ${target} fruits in all!`,
      action: remove ? 'Tap fruit in the basket to take it out.' : 'Count what’s there first. Then add fruit.' }
  }
  if (skill === 'share') {
    if (level >= 5) {
      const food = treats[a]
      const each = 2 + rand(2)
      const reserve = level === 5 && each === 3 ? 1 : 1 + rand(2)
      const extra = level === 6 ? each : 2
      const plates = level === 6 ? 2 : 3
      const target = plates * each + extra + reserve
      const counts = Array(plates).fill(each)
      counts[0] += extra
      const rule = level === 6 ? 'Plate 1 gets twice as many as plate 2.' : 'Plates 2 and 3 match. Plate 1 gets 2 more.'
      return { ...base, food, plates, counts, target, reserve,
        prompt: `Save ${reserve} on the tray. ${rule}`,
        action: 'Tap a plate to add one. Tap minus to take one back.' }
    }
    const plates = level === 1 ? 2 : level === 2 ? 3 : 2 + rand(2)
    const reserve = level === 4 ? 1 + rand(2) : 0
    const each = 2 + rand(level === 1 ? 2 : Math.floor((12 - reserve) / plates) - 1)
    const food = treats[a]
    return { ...base, plates, each, food, target: plates * each + reserve, reserve,
      prompt: reserve ? `Leave ${reserve} ${plural(food, reserve)} on the tray. Share the rest fairly!`
        : `Share ${plates * each} ${plural(food)} fairly. Same on every plate!`,
      action: 'Tap a plate to share. Tap minus to take one back.' }
  }
  if (skill === 'pattern') {
    const c = 3 - a - b
    if (level >= 5) {
      const unit = level === 5 ? [x, y, x, fruits[c]] : [x, y, fruits[c], rand(2) ? y : x, x]
      const prefix = [...unit, ...unit]
      const gap = rand(unit.length)
      const next = unit.length + (gap + 2) % unit.length
      const target = [prefix[gap], prefix[next], unit[0]]
      prefix[gap] = prefix[next] = null
      return { ...base, unit, prefix, target, prompt: `My pattern repeats every ${unit.length} fruits. Fix the missing pieces!`,
        action: 'Fill the gaps from left to right.' }
    }
    const unit = level === 1 ? [x, y] : level === 2 ? [x, x, y] : rand(2) ? [x, y, fruits[c]] : [x, y, y, x]
    const prefix = [...unit, ...unit]
    if (level === 4) {
      const gap = 1 + rand(unit.length - 1)
      const target = [prefix[gap], unit[0], unit[1]]
      prefix[gap] = null
      return { ...base, unit, prefix, target, prompt: 'Fix the gap, then finish my fruit skewer!',
        action: 'Fill the gaps from left to right.' }
    }
    return { ...base, unit, prefix, target: unit.slice(0, 3),
      prompt: 'Finish my fruit skewer. What comes next?',
      action: 'Tap fruit to finish the pattern.' }
  }
  const food = treats[b]
  const denominations = storyLevel >= 3 ? [1, 2, 5, 10] : [1, 2, 5]
  if (level >= 5) {
    const story = moneyStory(base, food, rand, level === 6 || round === 2)
    return storyLevel >= 3 ? { ...story, denominations } : story
  }
  if (level === 4) {
    const paid = storyLevel >= 3 ? 30 : 20
    const price = storyLevel >= 3 ? 11 + rand(14) : 6 + rand(9)
    return { ...base, food, price, paid: storyLevel >= 3 ? paid : undefined, target: paid - price, denominations,
      prompt: `I paid ${paid} cents for my ${food}. Give me my change!`,
      action: 'Check the price tag. Tap coins to give back the extra.' }
  }
  const target = storyLevel >= 3 && level === 3 ? 12 + rand(14) : 3 + rand(4) + (level - 1) * 4
  const coins = level === 3 ? minCoinsFor(target, denominations) : null
  return { ...base, food, target, coins, denominations,
    prompt: `My ${food} costs ${target} cents. ${coins ? 'Pay with ' + coins + ' coins!' : 'Can you pay exactly?'}`,
    action: 'Tap coins to pay. Each number tells its value.' }
}

const count = (items, type) => items.filter(item => item === type).length
export const sum = items => items.reduce((n, value) => n + value, 0)

// An empty message means that the whole order is correct.
export function check(order, items) {
  const { skill, x, y, n, m, target, each, plates, initial } = order
  if (Object.hasOwn(extraSkills, skill)) return checkExtension(order, items)
  if (skill === 'lineup') {
    if (items.length !== target.length) return 'Give every guest a spot.'
    return target.every((id,i) => items[i] === id) ? '' : 'Check each clue against your line.'
  }
  if (skill === 'deal') {
    const offer = order.offers[items[0]]
    if (!offer) return 'Choose a bag first.'
    if (offer.count * order.bundles < order.need) return 'Will those bags give you enough treats?'
    return offer.price * order.bundles + order.fee <= order.budget ? '' : 'That costs too much. Check the total price.'
  }
  if (['shop','mix','timer'].includes(skill)) return cookingCheck(order, items)
  if (skill === 'read') {
    if (!items.length) return 'Pick a picture first.'
    if (order.passage) return items[0] === order.answer ? '' : 'Check your answer against every clue in the note.'
    return items[0] === order.answer ? '' : 'Read the clue again. Which picture fits every part?'
  }
  if (skill === 'spell') {
    if (items.length !== order.word.length || items.includes(null)) return 'Fill every space on the sign.'
    const attempt = spelling(order, items)
    const wrong = [...order.word].findIndex((letter, i) => letter !== attempt[i])
    return wrong < 0 ? '' : `Check letter ${wrong + 1}. Tap a letter to put it back.`
  }
  if (skill === 'pack') {
    if (order.z) {
      if (countFruit(items, order.z) !== order.extra) return `Check the number of ${plural(order.z)} first.`
      if (totalFruit(items) !== n + m + order.extra) return 'Count the whole basket again.'
      if (countFruit(items, x) !== n) return `Compare the ${plural(x)} and ${plural(y)} again.`
      return ''
    }
    const allowed = m === 0 && order.crates10 ? [x] : [x, y]
    const extra = items.find(item => !allowed.includes(fruitKind(item)))
    if (extra) return `Tap the ${fruitKind(extra)} to put it back.`
    if (target) {
      if (totalFruit(items) !== target) return `Count again. There are ${totalFruit(items)} fruits. We need ${target}.`
      if (!items.some(item => fruitKind(item) === y)) return `Swap one ${x} for a ${y}.`
      if (countFruit(items, x) <= countFruit(items, y)) return `Try swapping a ${y} for a ${x}.`
      return ''
    }
    const goals = m === 0 && order.crates10 ? [[x, n]] : [[x, n], [y, m]]
    for (const [type, goal] of goals) {
      const amount = countFruit(items, type)
      if (amount !== goal) return amount < goal ? `We need more ${plural(type)}. Count again!`
        : `Too many ${plural(type)}! Tap one to put it back.`
    }
  }
  if (skill === 'finish') {
    const startTotal = totalFruit(initial)
    const nowTotal = totalFruit(items)
    if (startTotal > target || x === y) {
      if (items.some(i => fruitKind(i) !== x)) return `Only keep ${plural(x)} in the basket.`
    } else {
      if (countFruit(items, x) !== startTotal) return `Keep the first ${startTotal} ${plural(x, startTotal)}.`
      if (items.some(i => fruitKind(i) !== x && fruitKind(i) !== y)) return `Only add ${plural(y)} to the basket.`
    }
    if (nowTotal !== target) return `You have ${nowTotal}. ${nowTotal > target ? 'Take some out.' : 'Add a little more.'}`
  }
  if (skill === 'share') {
    const toShare = target - (order.reserve ?? 0)
    if (items.length < toShare) return 'There are treats left to share!'
    if (items.length > toShare) return 'Tap minus to leave some treats on the tray.'
    if (order.counts) return order.counts.every((goal, i) => count(items, i) === goal)
      ? '' : 'Check the clues for each plate again.'
    for (let i = 0; i < plates; i++) {
      if (count(items, i) > each) return `Plate ${i + 1} has too many. Tap minus to take one back.`
    }
  }
  if (skill === 'pattern') {
    if (items.length < target.length) return 'Fill all the empty spots.'
    const mismatch = target.findIndex((type, i) => type !== items[i])
    if (mismatch >= 0) return `Check the ${['first', 'second', 'third'][mismatch]} fruit you added. Does the pattern repeat?`
  }
  if (skill === 'pay' && sum(items) !== target) {
    if (order.paid && !order.price) return 'Check the change. Count the value of each coin.'
    if (order.price) {
      const paidAmt = order.paid ?? 20
      return order.equation ? 'Check the change. Count the value of each coin.' : `Price plus change is ${order.price + sum(items)} cents. Aim for ${paidAmt}.`
    }
    return `You paid ${sum(items)}. ${sum(items) > target ? 'Take a coin back.' : 'Add a little more.'}`
  }
  if (skill === 'pay' && order.coins && items.length !== order.coins) {
    return order.denominations?.includes(10)
      ? 'Right price! Can you use fewer coins? Try a 10 or a 5.'
      : 'Right price! Can you use fewer coins? Try a 5.'
  }
  return ''
}

export function hint(order, items) {
  const { skill, x, y, n, m, target, unit } = order
  if (Object.hasOwn(extraSkills, skill)) return hintExtension(order, items)
  if (skill === 'lineup') return 'Start with the ' + order.target[0] + '. Who could be next?'
  if (skill === 'deal') return 'Check the number of treats first. Then add the prices of all the bags.' + (order.fee ? ' Include delivery once.' : '')
  if (skill === 'timer') return order.clue ?? 'Subtract the minutes that passed. Then add any extra time.'
  if (skill === 'mix') return 'Find the last two ingredients first. What has to come before them?'
  if (skill === 'shop') return order.batches === 1 ? 'Match the amounts on the card.' : 'Count each row once per batch. Take off what you have at home.'
  if (order.dish) return order.clue ?? 'Think of four equal groups. Put two of them on plate 1.'
  if (skill === 'spell') return wordHint(order, items)
  if (skill === 'read') return order.clue
  if (order.counts) return order.level === 6 ? 'Make three equal groups. Give two groups to plate 1.'
    : 'Give plate 1 two treats first. Now share the rest, keeping the tray’s share.'
  if (order.z) return order.level === 6 ? `Set aside the ${plural(order.z)}. Make groups of two ${plural(x)} and one ${y}.`
    : `Pack the ${plural(order.z)} and the extra ${plural(x)}. Pair up the rest.`
  if (order.equation) return 'Work out the first two numbers. Then use the last sign.'
  if (order.reserve) return `Share ${order.target - order.reserve} treats. Go around the plates one at a time.`
  if (skill === 'share') return 'Give each plate one treat, then go around again.'
  if (skill === 'pattern') return 'Keep saying “' + unit.join(', ') + '” as you go.'
  if (order.price) return `Count up from ${order.price} to ${order.paid ?? 20}. Each step is a cent of change.`
  if (skill === 'pay') return order.coins
    ? (order.denominations?.includes(10) ? 'Start with 10s, then 5s. How much more do you need?' : 'Start with two 5s. How much more do you need?')
    : `You have ${sum(items)}. Try counting in ${order.denominations?.includes(10) ? 'tens, fives, twos,' : 'twos,'} then ones to get to ${target}.`
  if (skill === 'finish') return order.crates10
    ? `You have ${totalFruit(items)} ${plural(x)}. Count in tens and ones to reach ${target}.`
    : `Count from ${items.length} to ${target}. Tap once for each step.`
  if (order.crates10) return m
    ? `Use ${Math.floor(n / 10)} ×10 box${Math.floor(n / 10) === 1 ? '' : 'es'} and ${n % 10} single ${plural(x)}, plus ${m} ${plural(y)}.`
    : `Use ${Math.floor(n / 10)} ×10 box${Math.floor(n / 10) === 1 ? '' : 'es'} and ${n % 10} single ${plural(x)}.`
  if (order.level === 4) return `Set aside ${n - m} ${plural(x, n - m)}. Split the rest into pairs.`
  if (target) return `Start with one ${y}. Can you fill the rest with ${plural(x)}?`
  return `You have ${countFruit(items, x)} of ${n} ${plural(x)} and ${countFruit(items, y)} of ${m} ${plural(y, m)}.`
}

export function praise(order, items) {
  if (Object.hasOwn(extraSkills, order.skill)) return praiseExtension(order, items)
  if (order.skill === 'lineup') return 'Everyone is in the right spot. Let’s go!'
  if (order.skill === 'deal') {
    const bag = order.offers[order.answer]
    return `That’s ${bag.count * order.bundles} treats for ${bag.price * order.bundles + order.fee} cents. Good shopping!`
  }
  if (order.skill === 'shop') return 'Our bag is packed! We have everything we need.'
  if (order.skill === 'mix') return 'All mixed! Let’s get cooking!'
  if (order.skill === 'timer') return 'Ding! Time for ' + order.recipe.name.toLowerCase() + '!'
  if (order.dish) return 'The picnic is served! You cooked for all of us!'
  if (order.equation) return order.equation.answer.replace('?', order.target) + '. You got it!'
  if (order.counts) return `Just right! You saved ${order.reserve} on the tray.`
  switch (order.skill) {
    case 'pack': return `Thank you! That’s ${totalFruit(items)} fruits in all!`
    case 'finish': return `Just right! ${order.target} fruits for my picnic!`
    case 'share': return `Fair and square! ${order.each} on each plate!`
    case 'pattern': return 'You found the pattern! Yum!'
    case 'pay': return order.checkout ? 'The bag is paid for! Let’s cook!' : order.price ? `${order.price} and ${order.target} make ${order.paid ?? 20}. Perfect change!` : `Exactly ${order.target} cents! Thank you!`
    case 'spell': return `You spelled “${order.word}”! My sign is ready!`
    case 'read': return `You found the ${order.answer}! Great reading!`
  }
}
