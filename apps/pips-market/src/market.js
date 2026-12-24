import { progressLevel } from './adventure.js'

export const sections = ['Decor', 'Friends', 'Magic']
export const catalog = [
  { id:'sunflowers', name:'Sunflowers', group:0, price:0 },
  { id:'watering', name:'Daisy can', group:0, price:3 },
  { id:'mailbox', name:'Love letters', group:0, price:6 },
  { id:'balloons', name:'Party balloons', group:0, price:9 },
  { id:'bike', name:'Flower bike', group:0, price:14 },
  { id:'well', name:'Wishing well', group:0, price:20 },
  { id:'nest', name:'Star egg', group:1, price:0 },
  { id:'kitten', name:'Marmalade', group:1, price:12 },
  { id:'puppy', name:'Biscuit', group:1, price:16 },
  { id:'panda', name:'Bamboo', group:1, price:22 },
  { id:'cottage', name:'Fairy house', group:2, price:28 },
  { id:'unicorn', name:'Sugarplum', group:2, price:35 },
  { id:'fountain', name:'Crystal spring', group:2, price:42 },
  { id:'carousel', name:'Carousel', group:2, price:50 },
  { id:'mooncat', name:'Luna', group:2, price:60 },
  { id:'dragon', name:'King Ember', group:2, price:80 },
]
export const trophies = [
  { id: 'trophy-lantern', name: 'Star Lantern', art: 'star', group: 2, price: 0, unlockLevel: 6, chapterTitle: 'Star parade', spell: ['✦', '#ffd84d', [523, 659, 784, 1047, 1319]] },
  { id: 'trophy-honey', name: 'Golden Honey', art: 'honey', group: 2, price: 0, unlockLevel: 12, chapterTitle: 'The smallest seat', spell: ['✿', '#ffcb57', [587, 740, 880, 1175]] },
  { id: 'trophy-gift', name: 'Sky Show Box', art: 'gift', group: 2, price: 0, unlockLevel: 18, chapterTitle: 'The grand finale', spell: ['★', '#ff9ae3', [523, 784, 988, 1047, 1319]] },
]

export const companions = {
  nest:    { skill: 'read',     tier2At: 3, title: 'Story Scout',    quote: 'Pipkin chirps for good reading!',     spell: ['♫', '#8ee6ff', [659, 784, 1047]] },
  kitten:  { skill: 'pattern',  tier2At: 5, title: 'Pattern Wiz',    quote: 'Marmalade purrs at clever patterns!', spell: ['✦', '#ffc478', [587, 740, 880]] },
  puppy:   { skill: 'hop',      tier2At: 5, title: 'Delivery Champ', quote: 'Biscuit loves skip-counting routes!', spell: ['★', '#ffe477', [523, 659, 784]] },
  panda:   { skill: 'balance',  tier2At: 5, title: 'Scale Master',   quote: 'Bamboo keeps every scale level!',     spell: ['✿', '#9bf0b3', [523, 659, 880]] },
  unicorn: { skill: 'fraction', tier2At: 5, title: 'Slice Artist',   quote: 'Sugarplum cuts sparkling slices!',    spell: ['♥', '#ff89d5', [784, 988, 1175]] },
  mooncat: { skill: 'chart',    tier2At: 5, title: 'Star Counter',   quote: 'Luna reads every market chart!',      spell: ['☾', '#f5d8ff', [523, 784, 1047]] },
  dragon:  { skill: 'array',    tier2At: 5, title: 'Head Baker',     quote: 'King Ember bakes neat golden rows!',  spell: ['✦', '#ffb342', [262, 392, 523, 659, 784]] },
}

export const mailLimit = 3
export const mailStars = 3
export const hatched = market => market.letters >= 3
export const isTrophy = id => trophies.some(t => t.id === id)
export const decorById = id => catalog.find(entry => entry.id === id) ?? trophies.find(entry => entry.id === id)
export const unlockedTrophies = game => trophies.filter(t => progressLevel(game) > t.unlockLevel)
export const artFor = (id, market) => {
  if (id === 'nest' && hatched(market)) return 'bluebird'
  return trophies.find(t => t.id === id)?.art ?? id
}
export const nameFor = (item, market) => item.id === 'nest' && hatched(market) ? 'Pipkin' : item.name

export function companionProgress(game, id) {
  const comp = companions[id]
  if (!comp) return null
  const item = catalog.find(entry => entry.id === id)
  if (!item) return null
  const isOwned = id === 'nest' ? hatched(game.market) : owned(game.market, item)
  const count = (game.results ?? []).filter(r => r.skill === comp.skill && r.clean).length
  return {
    id,
    name: nameFor(item, game.market),
    owned: isOwned,
    rank: !isOwned ? 0 : count >= comp.tier2At ? 2 : 1,
    count,
    target: comp.tier2At,
    ...comp,
  }
}

export function activeBuddyFor(game, skill) {
  for (const id of Object.keys(companions)) {
    if (companions[id].skill !== skill) continue
    const progress = companionProgress(game, id)
    if (progress?.rank === 2) return progress
  }
  return null
}

export function newMarket() {
  return {
    paid:{}, letters:0, today:0, wish:null, night:false,
    layout:{ sunflowers:{x:19,y:68,size:15}, nest:{x:80,y:73,size:14} },
  }
}

// Old orders count too. Keep purchase prices so later price changes never change a balance.
export function wallet(game) {
  const earned = game.results.length + game.market.letters * mailStars
  const spent = Object.values(game.market.paid).reduce((sum, cost) => sum + cost, 0)
  return { earned, available:earned-spent }
}

export function owned(market, item) {
  return item.price === 0 || Object.hasOwn(market.paid, item.id)
}

export function fit(x, y, size) {
  const clamp = (v, margin) => Math.min(100-margin, Math.max(margin,v))
  size = Math.max(10, Math.min(25, size))
  return { x:clamp(x, size/2), y:clamp(y, size), size }
}

export function openSpot(market, item) {
  const spots = [[21,75],[80,72],[62,83],[37,83],[11,51],[89,46],[50,45],[50,81],[14,26],[84,20]]
  const used = Object.values(market.layout)
  const [x,y] = spots.find(([x,y]) => used.every(p => Math.hypot(x-p.x,(y-p.y)/2) > 13)) ?? spots[2]
  return fit(x,y,item.group === 2 ? 21 : 15)
}

export function place(game, id, position) {
  const {market} = game
  const item = decorById(id)
  if (!item) return game
  const trophy = isTrophy(id)
  if (trophy) {
    if (progressLevel(game) <= item.unlockLevel) return game
  } else if (!owned(market,item) && wallet(game).available < item.price) {
    return game
  }
  const paid = trophy || owned(market,item) ? market.paid : {...market.paid, [id]:item.price}
  // Keep the most recently moved item last so it can accompany the next order.
  const layout = {...market.layout}
  delete layout[id]
  layout[id] = fit(position.x, position.y, position.size)
  return {...game, market:{...market, paid, layout, wish:market.wish === id ? null : market.wish}}
}

export function putAway(game, id) {
  const layout = {...game.market.layout}
  delete layout[id]
  return {...game,market:{...game.market,layout}}
}

const riddles = [
  ['A yellow bag arrived before a blue one. The red bag arrived last. Which bag came second?', 'Blue', 'Yellow', 'Red', 'Put yellow first and red last.'],
  ['The kitten hides under the bench when it rains. Today she is there with wet paws. What is the best thing to bring her?', 'A dry towel', 'More water', 'A sun hat', 'What will help dry her paws?'],
  ['Every stall has a bell. Only some have flags. What can I find at every stall?', 'A bell', 'A flag', 'Both', 'Which word comes after “every stall has”?'],
  ['Pip put a letter in his hat. He moved it into a basket and gave the basket to Bee. Who has the letter?', 'Bee', 'Pip', 'No one', 'Follow the basket.'],
  ['Fox is taller than Duck. Bear is taller than Fox. Who can reach the highest shelf?', 'Bear', 'Fox', 'Duck', 'Start with Duck and go up.'],
  ['I want a snack with no nuts and no milk. Which order should I pick?', 'Pear and juice', 'Nuts and juice', 'Pear and milk', 'Check both parts of each order.'],
  ['Sam, Jo and Bea each have a different badge. Sam has a star. Jo has a leaf. Who has the heart?', 'Bea', 'Sam', 'Jo', 'The friends are Sam, Jo and Bea. Cross off two names.'],
  ['I packed a pie after the jam but before the bread. What went in the bag last?', 'Bread', 'Jam', 'Pie', 'Pie was in the middle.'],
  ['Pip needs to catch the bus at noon. His watch says it is five minutes to noon. What should he do first?', 'Go to the bus', 'Bake a pie', 'Take a nap', 'The bus leaves very soon.'],
  ['Only the big box and the round box are blue. The gift is in a blue box with corners. Which box is it?', 'Big box', 'Round box', 'Small red box', 'A round box has no corners.'],
]

function numberPuzzle(text, answer, other, hint) {
  const choices = [...new Set([answer, ...other, answer+1, answer+2])].slice(0,3).map(String)
  return {text, answer:String(answer), choices, hint}
}

export function letterFor(game) {
  const {market, day, mode} = game
  if (market.today >= mailLimit) return null
  const serial = market.letters
  const seed = Number(day.replaceAll('-', '')) + serial * 16
  const theme = Math.floor(serial / 3) % 4
  const easy = mode === 'Practice'
  const expert = mode === 'Expert'
  let puzzle
  if (market.today === 1) {
    const [text,answer,b,c,hint] = riddles[Math.floor(serial/3) % riddles.length]
    puzzle = {text, answer, choices:[answer,b,c], hint}
  } else if (market.today === 0) {
    const bags = easy ? 2 : 3 + seed % 2
    const each = 2 + seed % (expert ? 5 : 3)
    const extra = easy ? 1 : 2 + Math.floor(seed/4) % 3
    const answer = bags * each + (expert ? -extra : extra)
    const collection = [
      ['bags', 'stars'], ['boxes', 'shells'], ['jars', 'buttons'], ['baskets', 'apples'],
    ][theme]
    const [containers, things] = collection
    const action = expert ? `I gave away ${extra}.` : `I found ${extra} more.`
    puzzle = numberPuzzle(`I filled ${bags} ${containers} with ${each} ${things} in each one. ${action} How many ${things} do I have now?`,
      answer, [bags * each, answer + (seed%2 ? -1 : 1)], `Count in ${each}s, once per group. Then ${expert ? 'take away' : 'add'} ${extra}.`)
  } else {
    const price = (easy ? 3 : 6) + Math.floor(seed / 2) % (easy ? 3 : 6)
    const paid = easy ? 10 : expert ? 40 : 30
    const count = easy ? 1 : expert ? 3 : 2
    const answer = paid - count * price
    if (theme === 0 || theme === 2) {
      const toy = theme === 0 ? 'kite' : 'balloon'
      puzzle = numberPuzzle(`Each ${toy} costs ${price} cents. I buy ${count === 1 ? 'one ' + toy : count + ' ' + toy + 's'} and pay ${paid} cents. How much change do I get?`,
        answer, [price*count, paid-price], 'Find the total cost first. Count up to the amount paid.')
    } else {
      const saved = easy ? 2 : 4 + seed % 5
      const needed = paid - price - saved
      puzzle = numberPuzzle(`I want a toy that costs ${paid} stars. I had ${price} stars and earned ${saved} more. How many more do I need?`,
        needed, [paid-price, price+saved], 'Add the stars I have. Count up to the price.')
    }
  }
  for (let i = 0; i < (seed + Math.floor(seed/7)) % 3; i++) puzzle.choices.push(puzzle.choices.shift())
  return {...puzzle, key:day+'-'+serial, number:market.today+1}
}

export function canReadLetter(game, letter = letterFor(game)) {
  return Boolean(letter && game.market.heardLetter !== letter.key)
}

export function markLetterRead(game, key) {
  const letter = letterFor(game)
  if (!letter || letter.key !== key || game.market.heardLetter === key) return game
  return { ...game, market: { ...game.market, heardLetter: key } }
}

export function deliver(game, key, answer) {
  const letter = letterFor(game)
  if (!letter || letter.key !== key || answer !== letter.answer) return game
  const { heardLetter: _, ...market } = game.market
  return {...game, market:{...market, letters:market.letters+1, today:market.today+1}}
}
