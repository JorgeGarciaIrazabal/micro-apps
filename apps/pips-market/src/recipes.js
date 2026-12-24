import { equation } from './stories.js'
import { legacyTotal, roundSize, total } from './schedule.js'

// Each card gives amounts for one batch. The final ingredient is the topping.
export const recipes = [
  { id:'pancakes', name:'Apple pancakes', parts:['egg','milk','flour','apple'], units:[1,1,1,1], minutes:8 },
  { id:'muffins', name:'Honey pear muffins', parts:['egg','honey','flour','pear'], units:[1,1,2,1], minutes:18 },
  { id:'shortcake', name:'Berry shortcake', parts:['egg','milk','flour','strawberry'], units:[1,1,2,2], minutes:24 },
  { id:'cookies', name:'Chocolate cookies', parts:['butter','egg','flour','chocolate'], units:[1,1,2,1], minutes:14 },
  { id:'tart', name:'Berry chocolate tart', parts:['butter','flour','chocolate','strawberry'], units:[1,2,2,1], minutes:26 },
  { id:'pie', name:'Honey apple pie', parts:['butter','flour','honey','apple'], units:[1,2,1,2], minutes:30 },
]
export const labels = { flour:'Flour', milk:'Milk', egg:'Eggs', butter:'Butter', honey:'Honey', chocolate:'Chocolate', apple:'Apples', strawberry:'Berries', pear:'Pears' }
export const stages = ['Stall', 'Market', 'Kitchen', 'Picnic']
export const dailyStages = goal => goal === legacyTotal ? stages : ['Stall', 'Market', 'Kitchen & Picnic']
export const stageFor = (index, goal = total) => index >= goal ? [1,1,2,2,3][index % roundSize]
  : index === goal - 1 ? 3 : Math.floor(index / roundSize)
export const recipeFor = trip => recipes.find(r => r.id === trip.recipe)
export const servings = results => results.filter(row => row.dish).length
export const unlocked = results => Math.min(recipes.length, 2 + servings(results))

export function journey(results, index = 0, choice) {
  const recipe = choice ?? recipes[servings(results) ? unlocked(results) - 1 : 0].id
  return {recipe, cash:6 * Math.min(index,5)}
}

function list(trip, mode) {
  const recipe = recipeFor(trip)
  const batches = mode === 'Practice' ? 1 : mode === 'Expert' || recipes.indexOf(recipe) >= 3 ? 3 : 2
  const prices = [2, 2, 1, 1]
  // One unit is already in the cupboard for the more involved recipes.
  const pantry = batches > 1 && (recipe.units[2] === 2 || mode === 'Expert') ? 1 : 0
  const amounts = recipe.units.map((n,i) => n * batches - (i === 2 ? pantry : 0))
  return { recipe, batches, prices, pantry, amounts }
}

export function recipeOrder(index, base, trip, mode, level = 1, goal = total) {
  const step = index >= goal ? [5,9,10,14,19][index % roundSize]
    : goal === total && index === 13 ? 14
    : goal === total && index === 14 ? 19 : index
  const common = {friend:base.friend, initial:[], level:base.level}
  const {recipe, batches, prices, pantry, amounts} = trip.list ?? list(trip, mode)
  const bag = trip.bag ?? amounts
  const cost = bag.reduce((sum, n, i) => sum + prices[i] * n, 0)
  if (step === 5) {
    const prompt = `Buy enough for ${batches === 1 ? 'one batch' : batches + ' batches'} of ${recipe.name.toLowerCase()}.`
    return { ...common, skill:'shop', recipe, batches, prices, pantry, amounts, cash:trip.cash,
      prompt, action:'Tap to buy. Tap minus to put one back.' }
  }
  if (step === 9) {
    // Keep change within the space available on the coin tray.
    const paid = cost < 12 ? 15 : cost < 19 ? 20 : 30
    const coupon = mode === 'Practice' ? 2 : 1 + level % 3
    const target = paid - cost + coupon
    const denominations = level >= 3 ? [1, 2, 5, 10] : [1, 2, 5]
    return { ...common, skill:'pay', checkout:true, food:'basket', price:cost, paid, target, coupon, denominations,
      equation: mode === 'Practice' ? null : equation(paid, -cost, coupon, 'Take away the bill. The coupon gives you money back.', () => (cost + index) % 3, ['Paid', 'Bill', 'Coupon']),
      prompt:`My bag costs ${cost} cents. I save ${coupon} with a coupon and pay ${paid}. My change?`,
      action:'Count out the change from the shop.' }
  }
  if (step === 10) {
    const [a,b,c,d] = recipe.parts.map(id => labels[id].toLowerCase())
    const instructions = mode === 'Practice' ? `Add ${a}, then ${b}, then ${c}. Finish with ${d}.`
      : mode === 'Expert' || recipes.indexOf(recipe) >= 3
        ? `Put ${c} between the ${b} and the ${d}. Add the ${a} before the ${b}. Finish with ${d}.`
        : `Add ${d} last. Put ${b} right after ${a}. Add ${c} just before the ${d}.`
    const layouts = [[2,0,3,1], [1,3,2,0], [3,2,0,1], [0,3,1,2], [3,1,0,2], [2,1,3,0]]
    const layout = layouts[(recipes.indexOf(recipe) + Math.floor(index / 5)) % layouts.length]
    return { ...common, skill:'mix', recipe, bag, pantry, instructions, layout,
      prompt:`Let’s make ${recipe.name.toLowerCase()}! What goes in first?`,
      action:'Tap the ingredients in recipe order.' }
  }
  if (step === 14) {
    if (level >= 5 && mode !== 'Practice') {
      const hour = 1 + ((level + index) % 10)
      const startMin = [5, 10, 15, 20][(level + index) % 4]
      const duration = Math.min(recipe.minutes, 50 - startMin)
      const cooling = level >= 6 && startMin + duration + 5 <= 55 ? 5 : 0
      const target = startMin + duration + cooling
      const startClock = `${hour}:${String(startMin).padStart(2, '0')}`
      return {
        ...common,
        skill: 'timer',
        recipe,
        target,
        clock: { hour, startMin, duration, cooling },
        prompt: cooling
          ? `It is ${startClock} now. Bake for ${duration} minutes and cool for ${cooling}. Set the clock to when we eat!`
          : `It is ${startClock} now. Bake for ${duration} minutes. Set the clock to when it’s ready!`,
        clue: `Start at ${startClock} and count forward ${duration + cooling} minutes.`,
        action: 'Move the clock hands to the ready time.',
      }
    }
    const elapsed = 2 + (level - 1 + index + recipe.minutes) % 5
    if (mode !== 'Practice' && level >= 3 && level % 2) {
      const cooling = 2 + level % 4
      return { ...common, skill:'timer', recipe, target:recipe.minutes - elapsed + cooling,
        prompt:`Bake for ${recipe.minutes} minutes, then cool for ${cooling}. We’ve baked for ${elapsed}. How long until we eat?`,
        clue:'Find the remaining baking time first. Then add the cooling time.',
        action:'Set one timer for baking and cooling.' }
    }
    const extra = mode === 'Expert' || (mode === 'Stretch' && level > 1) ? 3 : 0
    return { ...common, skill:'timer', recipe, target:recipe.minutes - elapsed + extra,
      prompt:`Cook for ${recipe.minutes} minutes. ${elapsed} have passed.${extra ? ' Add 3 more for extra crunch.' : ''} How long is left?`,
      action:'Set the timer for the minutes still needed.' }
  }
  if (step === 19) {
    const each = Math.min(3, batches + 1)
    if (level > 1 && mode !== 'Practice') {
      const gap = level > 3 ? 2 : 1
      const middle = Math.min(2 + level % 3, gap === 2 ? 3 : 4)
      const counts = [middle + gap, middle, middle - 1]
      const reverse = level % 2 === 0
      return { ...common, skill:'share', dish:recipe.id, food:recipe.id, counts:reverse ? counts.reverse() : counts,
        plates:3, reserve:0, target:3 * middle + gap - 1,
        prompt:`Plate ${reverse ? 3 : 1} gets ${gap} more than plate 2. Plate ${reverse ? 1 : 3} gets 1 less than plate 2.`,
        clue:'Try a number for plate 2, then use both clues. Did you use every serving?',
        action:'Use every serving of your dish.' }
    }
    const counts = [each*2, each, each]
    return { ...common, skill:'share', dish:recipe.id, food:recipe.id, counts, plates:3, reserve:0, target:each*4,
      prompt:'Serve the picnic! Plates 2 and 3 match. Plate 1 gets twice as much.',
      action:'Use every serving of your dish.' }
  }
  return base
}

export function updateJourney(trip, order, index, items) {
  if (index < 5) return {...trip, cash:trip.cash + 6}
  if (order.skill === 'shop') {
    const {recipe, batches, prices, pantry, amounts} = order
    const bag = recipe.parts.map(id => items.filter(item => item === id).length)
    return {...trip, list:{recipe,batches,prices,pantry,amounts}, bag}
  }
  if (order.checkout) return {...trip, cash:trip.cash - order.price + order.coupon, paid:true}
  if (order.skill === 'mix') return {...trip, mixed:true}
  if (order.skill === 'timer') return {...trip, baked:true}
  return trip
}

export function cookingCheck(order, items) {
  if (order.skill === 'shop') {
    for (const [i, id] of order.recipe.parts.entries()) {
      const n = items.filter(item => item === id).length
      if (n !== order.amounts[i]) return `Check the ${labels[id].toLowerCase()}. You need ${n < order.amounts[i] ? 'more' : 'less'} in your bag.`
    }
  }
  if (order.skill === 'mix') {
    if (items.length < 4) return 'Add all four ingredients.'
    if (items.some((id,i) => id !== order.recipe.parts[i])) return 'Check the order. Tap a step to take it out.'
  }
  if (order.skill === 'timer' && items[0] !== order.target) {
    const current = items[0] ?? (order.clock ? order.clock.startMin : 0)
    return current < order.target
      ? (order.clock ? 'Move the minute hand a little further forward!' : 'A little longer! Check the minutes.')
      : (order.clock ? 'Too far ahead! Turn the minute hand back.' : 'Too long! Take off some minutes.')
  }
  return ''
}
