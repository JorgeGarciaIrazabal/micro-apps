import { countFruit, extraSkills, fruitKind, plural, sum, totalFruit } from './data.js'
import { reviewExtension } from './extensions.js'
import { spelling, wordHint } from './words.js'

const amount = (n, item) => n + ' ' + plural(item, n)
const line = items => items.join(' → ')

// Keep a small, readable review of the actual locked answer for Progress.
export function reviewMistake(o, items) {
  if (Object.hasOwn(extraSkills, o.skill)) return reviewExtension(o, items)
  const fruit = () => {
    const kinds = [...new Set(items.map(fruitKind))]
    return kinds.map(id => amount(countFruit(items, id), id)).join(', ') || 'Empty basket'
  }
  const review = (attempt, lesson, context = o.passage ?? o.instructions) => ({question:o.prompt, context, attempt, lesson})
  switch (o.skill) {
    case 'read':
      return review(items[0], o.clue + ' The answer is “' + o.answer + '”.')
    case 'spell':
      return review(spelling(o, items), wordHint(o, items) + ' Spell it with Pip: ' + [...o.word].join(' · ') + '.')
    case 'lineup': {
      const i = items.findIndex((id, pos) => id !== o.target[pos])
      return review(line(items), 'Look at spot ' + (i + 1) + '. The clues put ' + o.target[i] + ' there. Follow them in order: ' + line(o.target) + '.')
    }
    case 'pattern':
      return review(line(items), 'Say the repeating part: ' + line(o.unit) + '. The empty spots need ' + line(o.target) + '.',
        line([...o.prefix.map(id => id ?? '□'), ...Array(o.target.length - o.prefix.filter(id => !id).length).fill('□')]))
    case 'deal': {
      const bag = o.offers[o.answer]
      const chosen = o.offers[items[0]]
      return review(amount(chosen.count, o.food) + ' for ' + chosen.price + '¢ per bag',
        'Try the bag with ' + amount(bag.count, o.food) + ' for ' + bag.price + '¢. Buying ' + o.bundles + ' gives you ' + amount(bag.count * o.bundles, o.food) + ' for ' + (bag.price * o.bundles + o.fee) + '¢' + (o.fee ? ' including delivery' : '') + '.')
    }
    case 'share': {
      const counts = o.counts ?? Array(o.plates).fill(o.each)
      const plates = counts.map((_, i) => items.filter(plate => plate === i).length)
      return review('Plates: ' + plates.join(', '), 'Start with ' + o.target + ' treats. ' + (o.reserve ? 'Save ' + o.reserve + ' on the tray. ' : '') + 'Count out the plates in order: ' + counts.join(', ') + '.')
    }
    case 'pack': {
      const counts = o.target ? [amount(o.target - 1, o.x), amount(1, o.y)] : o.m === 0 && o.crates10 ? [amount(o.n, o.x)] : [amount(o.n, o.x), amount(o.m, o.y)]
      if (o.z) counts.push(amount(o.extra, o.z))
      return review(fruit(), 'One basket that fits is ' + counts.join(' and ') + '. Count each kind, then check the whole basket.')
    }
    case 'finish': {
      const startTotal = totalFruit(o.initial)
      const keep = Math.min(startTotal, o.target)
      const basket = o.x === o.y && o.target ? [amount(o.target, o.x)] : [keep && amount(keep, o.x), o.target > keep && amount(o.target - keep, o.y)].filter(Boolean)
      const math = o.equation ? o.equation.clue + ' ' + o.equation.answer.replace('?', o.target) : startTotal + (startTotal <= o.target ? ' + ' : ' − ') + Math.abs(o.target - startTotal) + ' = ' + o.target
      return review(fruit(), math + '. ' + (basket.length ? 'Pack ' + basket.join(' and ') + '.' : 'Leave the basket empty.'))
    }
    case 'pay': {
      let due = o.target
      const coins = []
      const denoms = [...(o.denominations ?? [1, 2, 5])].sort((a, b) => b - a)
      for (const value of denoms) {
        while (due >= value) { coins.push(value); due -= value }
      }
      const math = o.equation ? o.equation.clue + ' ' + o.equation.answer.replace('?', o.target) + '. ' : ''
      return review(sum(items) + '¢ in ' + amount(items.length, 'coin'), math + 'Count these coins together: ' + coins.join(' + ') + ' = ' + o.target + '¢.')
    }
  }
}
