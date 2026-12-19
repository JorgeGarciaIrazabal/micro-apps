import { shuffled } from './words.js'

export function lineup(base, rand) {
  const size = base.level <= 2 ? 3 : base.level <= 4 ? 4 : 5
  const target = shuffled(['fox','bear','duck','bunny','panda','puppy'], rand).slice(0, size)
  const choices = shuffled(target, rand)
  if (choices.every((id,i) => id === target[i])) choices.push(choices.shift())
  const names = target.map(id => id[0].toUpperCase() + id.slice(1))
  const [a,b,c,d,e] = names
  // Each set of clues determines exactly one line.
  const clues = [
    [a + ' is first.', c + ' is last.'],
    [b + ' comes after ' + a + '.', c + ' comes after ' + b + '.'],
    [a + ' is first.', d + ' is last.', c + ' comes after ' + b + '.'],
    [d + ' comes after ' + c + '.', b + ' is just before ' + c + '.', a + ' comes before ' + b + '.'],
    [c + ' is in the middle.', d + ' is just after ' + c + '.', a + ' is first.', e + ' comes after ' + b + '.'],
    [b + ' is just before ' + c + '.', e + ' comes after ' + d + '.', a + ' comes before ' + b + '.', d + ' comes after ' + c + '.'],
  ][base.level - 1]
  return {...base, choices, target, instructions:shuffled(clues, rand).join(' '),
    prompt:'Who’s next? Put the picnic guests in line.',
    action:'Tap the guests in order. Tap a spot to take someone out.'}
}

// Make two tempting alternatives, each breaking a different rule.
export function deal(base, rand) {
  const hard = base.level >= 5
  const bundles = hard ? 2 + rand(2) : 1
  const fee = base.level === 6 ? 2 + rand(3) : 0
  const count = 2 + rand(3)
  const price = 3 + base.level + rand(4)
  const budget = price * bundles + fee + rand(bundles)
  const need = count * bundles - rand(bundles)
  const food = ['cookie','donut','croissant'][rand(3)]
  const winning = {count:count + rand(2), price:price - rand(2)}
  const offers = shuffled([
    winning,
    {count:count - 1, price:price - rand(4)},
    {count:count + rand(3), price:price + 1 + rand(2)},
  ], rand)
  const prompt = hard
    ? `Buy ${bundles} identical bags. I need at least ${need} ${food}s. Spend at most ${budget}¢${fee ? ' including a ' + fee + '¢ delivery fee' : ''}.`
    : `Pick one bag with at least ${need} ${food}s. I have ${budget} cents.`
  return {...base, food, offers, bundles, fee, budget, need,
    answer:offers.indexOf(winning), prompt,
    action:'Each tag is for one bag. Tap the deal that fits.'}
}
