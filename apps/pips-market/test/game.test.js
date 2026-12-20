import { adventure, chapters } from '../src/adventure.js'
import { examSize, readyToLock, resultTone, score, startTest, submitTest } from '../src/exam.js'
import { recipes, unlocked } from '../src/recipes.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { check, skillOrder, makeOrder, levelFor, skills, total, practiceSize, localDay } from '../src/data.js'
import { newDay, resetProgress, startOrder, complete, advance, matchEquation, choosingEquation, changeMode, loadGame } from '../src/game.js'
import { newMarket } from '../src/market.js'
import { spelling, wordOrder, picture } from '../src/words.js'
import { dailyTotal, legacyTotal, roundSize } from '../src/schedule.js'

const copies = (n, item) => Array(n).fill(item)

function solve(o) {
  switch (o.skill) {
    case 'shop': return o.recipe.parts.flatMap((id, i) => copies(o.amounts[i], id))
    case 'mix': return o.recipe.parts
    case 'timer': return [o.target]
    case 'lineup': return o.target
    case 'deal': return [o.answer]
    case 'pack': return o.z ? [...copies(o.n, o.x), ...copies(o.m, o.y), ...copies(o.extra, o.z)] : o.target ? [...copies(o.target - 1, o.x), o.y] : [...copies(o.n, o.x), ...copies(o.m, o.y)]
    case 'share': return o.counts ? o.counts.flatMap((n, i) => copies(n, i)) : Array.from({length: o.target - o.reserve}, (_, i) => i % o.plates)
    case 'finish': return o.initial.length > o.target
      ? o.initial.slice(0, o.target) : [...o.initial, ...copies(o.target - o.initial.length, o.y)]
    case 'pattern': {
      const pattern = [...o.unit, ...o.unit, ...o.unit.slice(0,3)]
      return pattern.filter((_, i) => !o.prefix[i]).slice(0, o.target.length)
    }
    case 'read': return [o.choices.find(word => word === o.answer)]
    case 'spell': {
      const tiles = [...o.letters]
      return [...o.word].map(letter => {
        const pos = tiles.indexOf(letter)
        assert.ok(pos >= 0)
        tiles[pos] = null
        return pos
      })
    }
    case 'pay': {
      const coins = []
      let due = o.target
      for (const coin of [5, 2, 1]) {
        while (due >= coin) {
          coins.push(coin)
          due -= coin
        }
      }
      return coins
    }
  }
}

function finishOrder(game, overrides = {}) {
  if (choosingEquation(game)) game = matchEquation({...game, items:[game.order.equation.answer]})
  const items = solve(game.order)
  assert.equal(check(game.order, items), '', game.order.prompt)
  return complete({...game, items, ...overrides})
}

function finishDaily(game, count = dailyTotal(game)) {
  for (let i = 0; i < count; i++) {
    game = advance(finishOrder(game))
    if (game.step === 'break') game = advance(game)
  }
  return game
}

test('daily orders have reachable solutions at all six levels', () => {
  for (const [mode,wins] of [['Practice',0], ['Practice',2], ['Practice',3], ['Practice',6], ['Stretch',0], ['Expert',6]]) {
    const history = Object.keys(skills).flatMap(skill => copies(wins || 2, {skill, clean:wins > 0}))
    for (let day = 1; day <= 31; day++) {
      for (let i = 0; i < total; i++) {
        const order = makeOrder(localDay(new Date(2026, 0, day)), i, history, mode)
        if (order.equation) {
          const {choices, answer} = order.equation
          assert.equal(new Set(choices).size, 3)
          assert.ok(choices.includes(answer))
          for (const choice of choices) {
            const [a, sign, b, op, c] = choice.split(' ')
            const value = +a + (sign === '+' ? +b : -b) + (op === '+' ? +c : -c)
            assert.equal(value === order.target, choice === answer, order.prompt)
            assert.ok(value >= 0)
          }
        }
        const solution = solve(order)
        assert.ok(check(order, order.initial))
        assert.equal(check(order, solution), '', order.prompt)
        assert.ok(check(order, solution.length ? solution.slice(1) : [order.x]), order.prompt)
        if (order.skill === 'read') {
          assert.equal(new Set(order.choices).size, 3)
          assert.ok(check(order, [order.choices.find(word => word !== order.answer)]))
        }
        if (order.skill === 'spell') {
          assert.equal(spelling(order, solution), order.word)
          assert.equal(new Set(solution).size, order.word.length)
          assert.ok(check(order, solution.slice().reverse()))
        }
        if (['pack','finish'].includes(order.skill)) assert.ok(solution.length <= 10 && order.initial.length <= 10)
        if (order.skill === 'share') assert.ok(order.target <= 12)
      }
    }
  }
})

test('different valid strategies work and wrong totals or imbalances are caught', () => {
  const pack = {skill:'pack', x:'apple', y:'pear', target:6}
  assert.equal(check(pack, [...copies(4,'apple'),...copies(2,'pear')]), '')
  assert.equal(check(pack, [...copies(5,'apple'),'pear']), '')
  assert.ok(check(pack, [...copies(3,'apple'),...copies(3,'pear')]))
  assert.ok(check(pack, copies(6,'apple')))
  assert.ok(check({skill:'share', target:4, plates:2, each:2}, [0,0,0,1]))
  assert.equal(check({skill:'pay', target:6}, [1,5]), '')
  assert.equal(check({skill:'pay', target:6}, [2,2,2]), '')
  assert.ok(check({skill:'pay', target:6, coins:2}, [2,2,2]))
})

test('one daily challenge, distinct help records, bonus play and a fresh local day', () => {
  let game = newDay(null, '2026-02-28')
  assert.equal(total, 15)
  for (let i=0; i<total + roundSize; i++) {
    game = finishOrder(game, {tries: i===practiceSize ? 1 : 0, helped: i===total-1})
    assert.equal(game.results.length, i+1)
    game = advance(game)
    if ((i+1)%5===0) {
      assert.equal(game.step, i < practiceSize ? 'break' : 'reward')
      game = advance(game)
    }
  }
  const test = game.results.filter(row => row.test)
  assert.equal(test.length, 5)
  assert.equal(new Set(test.map(row => row.skill)).size, 5)
  assert.ok(test.some(row => row.skill === 'mix'))
  assert.ok(test.some(row => row.skill === 'timer'))
  assert.ok(test.at(-1).dish)
  assert.deepEqual([...new Set(game.results.slice(0, total).map(row => row.skill))].sort(), Object.keys(skills).sort())
  assert.equal(test.filter(row => row.clean).length, 3)
  assert.equal(game.results.filter(row => row.reward).length, 2)
  const morning = newDay(game, '2026-03-01')
  assert.equal(morning.index, 0)
  assert.equal(morning.results.length, total + roundSize)
  assert.equal(morning.step, 'play')
  assert.equal(morning.tries, 0)
})

test('levels respond to recent independent solves in each skill', () => {
  const rows = copies(6, {skill:'pay',clean:true})
  assert.equal(levelFor(rows, 'pack'), 5)
  assert.equal(levelFor(rows, 'read'), 5)
  assert.equal(levelFor(rows, 'pay'), 6)
  assert.equal(levelFor([...rows, ...copies(2,{skill:'pay',clean:false})], 'pay'), 5)
  assert.equal(levelFor([...rows, ...copies(4,{skill:'pay',clean:false})], 'pay', 'Practice'), 2)
  assert.equal(levelFor([...rows, ...copies(5,{skill:'pay',clean:false})], 'pay', 'Practice'), 1)
})

test('returning players can finish an old sharing order and keep their stickers', () => {
  const previous = newDay(null, '2026-04-01')
  previous.results = [{day:'2026-03-31', reward:true, skill:'pay', clean:true}]
  previous.pin = 0
  previous.index = 1
  previous.order = {skill:'share', level:1, plates:2, each:2, target:4}
  assert.equal(check(previous.order, [0, 1, 0, 1]), '')
  const tomorrow = newDay(advance(complete(previous)), '2026-04-02')
  assert.equal(tomorrow.pin, 0)
  assert.equal(tomorrow.results.filter(row => row.reward).length, 1)
  assert.equal(tomorrow.results.length, 2)
})

test('word rounds support repeated letters, corrections and independent picture choices', () => {
  const rand = limit => Math.floor(limit / 2)
  const words = new Set()
  const notes = new Set()
  for (let level = 1; level <= 6; level++) {
    for (let visit = 0; visit < 12; visit++) {
      const sign = wordOrder({skill:'spell', level}, visit, rand)
      words.add(sign.word)
      const solution = solve(sign)
      assert.equal(check(sign, solution), '')
      assert.ok(check(sign, solution.with(1, null)))
      assert.equal(spelling(sign, solution.with(1, null)).slice(2), sign.word.slice(2))
      assert.ok(!sign.letters.join('').startsWith(sign.word))
      const clue = wordOrder({skill:'read', level}, visit, rand)
      notes.add(clue.prompt)
      assert.equal(new Set(clue.choices.map(picture)).size, 3)
      assert.equal(check(clue, [clue.answer]), '')
    }
  }
  assert.ok(words.size >= 15)
  assert.equal(notes.size, 48)
})

test('matching the equation is required, saved separately and never awards a second star', () => {
  const start = newDay(null, '2026-12-15')
  const {answer, choices} = start.order.equation
  const wrong = {...start, items:[choices.find(c => c !== answer)]}
  assert.equal(matchEquation(wrong), wrong)
  assert.equal(complete(wrong), wrong)
  const matched = matchEquation({...start, items:[answer]})
  assert.deepEqual(matched.items, [])
  assert.equal(matched.results.length, 0)
  const resumed = JSON.parse(JSON.stringify(matched))
  assert.ok(!choosingEquation(resumed))
  const done = complete({...resumed, tries:1, items:solve(resumed.order)})
  assert.equal(done.results.length, 1)
  assert.equal(done.results[0].equationClean, true)
  assert.equal(done.results[0].clean, false)
  assert.equal(matchEquation({...start, helped:true, items:[answer]}).equationClean, false)
})

test('difficulty sticks between days, preserves active orders and gives a mixed challenge', () => {
  const start = newDay(null, '2026-12-15')
  const active = changeMode({...start, tries:1}, 'Expert')
  assert.equal(active.order, start.order)
  const tomorrow = newDay(active, '2026-12-16')
  assert.equal(tomorrow.mode, 'Expert')
  assert.equal(tomorrow.order.level, 6)
  assert.equal(changeMode(tomorrow, 'Practice').order.level, 2)
  for (let d = 1; d <= 31; d++) {
    const day = localDay(new Date(2026, 0, d))
    const orders = Array.from({length:total}, (_, i) => makeOrder(day,i,[]))
    assert.ok(orders.every(o => o.level === 5))
    assert.ok(orders.filter(o => o.equation).length >= 4)
    assert.equal(orders.filter(o => o.passage).length, 2)
  }
})

test('all six recipe trips are affordable, survive a reload and unlock the next dish', () => {
  for (const mode of ['Practice','Stretch','Expert']) {
    let game = changeMode(newDay(null, '2026-12-15'), mode)
    for (const recipe of recipes) {
      assert.ok(unlocked(game.results) > recipes.indexOf(recipe))
      game = advance({...game, step:'reward', index:total - 1 + roundSize * recipes.indexOf(recipe)}, recipe.id)
      assert.equal(game.trip.cash, 30)
      const shop = game.order
      assert.equal(shop.skill, 'shop')
      assert.equal(shop.recipe.id, recipe.id)
      const ingredients = shop.recipe.parts.flatMap((id, i) =>
        copies(shop.recipe.units[i] * shop.batches - (i === 2 ? shop.pantry : 0), id))
      assert.ok(check(shop, ingredients.slice(1)))
      assert.equal(check(shop, ingredients), '')
      const cost = ingredients.reduce((n, id) => n + shop.prices[recipe.parts.indexOf(id)], 0)
      assert.ok(cost <= game.trip.cash)
      game = advance(complete({...game,items:ingredients}))
      game = JSON.parse(JSON.stringify(game))
      const bill = game.order
      assert.equal(bill.price, cost)
      assert.equal(bill.target, bill.paid - cost + bill.coupon)
      assert.ok(bill.target <= 14 && bill.target > 0)
      if (bill.equation) game = matchEquation({...game,items:[bill.equation.answer]})
      const coins = solve(bill)
      assert.equal(check(bill, coins),'')
      game = advance(complete({...game,items:coins}))
      assert.equal(game.trip.cash, 30 - cost + bill.coupon)
      const mix = game.order
      assert.equal(mix.skill, 'mix')
      assert.deepEqual(mix.bag, shop.amounts)
      assert.equal(new Set(mix.layout).size, 4)
      assert.ok(check(mix, recipe.parts.slice().reverse()))
      assert.equal(check(mix, recipe.parts), '')
      game = advance(complete({...game,items:recipe.parts}))
      const timer = game.order
      assert.equal(timer.skill, 'timer')
      assert.ok(check(timer,[timer.target+1]))
      assert.ok(timer.target <= 60 && timer.target > 0)
      assert.equal(check(timer,[timer.target]),'')
      game = advance(complete({...game,items:[timer.target]}))
      assert.equal(game.trip.baked,true)
      assert.equal(game.order.dish,recipe.id)
      const plates = solve(game.order)
      assert.equal(check(game.order,plates),'')
      game = advance(complete({...game,items:plates}))
      assert.equal(game.step,'reward')
      assert.equal(game.results.at(-1).dish,recipe.id)
      assert.equal(game.results.at(-1).reward,true)
    }
    assert.equal(unlocked(newDay(game).results), 6)
  }
})

test('daily test unlocks after the picnic and locks every answer across pauses and reloads', () => {
  const day = localDay()
  let game = newDay(null, day)
  assert.equal(startTest(game), game)
  game = finishDaily(game, total - 1)
  assert.equal(startTest(game), game)
  game = advance(finishOrder(game))
  const before = JSON.parse(JSON.stringify(game.results))
  game = startTest(game)
  assert.equal(game.exam.orders.length, examSize)
  assert.equal(submitTest(game, 0), game)
  const wrong = game.exam.orders[0].skill === 'pay' ? [1] : ['apple']
  game = submitTest({...game, exam:{...game.exam, items:wrong}}, 0)
  assert.equal(game.exam.answers[0].correct, false)
  assert.equal(game.exam.answers[0].review.question, game.exam.orders[0].prompt)
  assert.ok(game.exam.answers[0].review.lesson)
  assert.equal(submitTest(game, 0), game)
  const paused = JSON.parse(JSON.stringify({...game, testing:false, mode:'Expert'}))
  assert.equal(submitTest(paused, 1), paused)
  game = startTest(paused)
  assert.equal(game.exam.mode, 'Stretch')
  for (let i=1; i<examSize; i++) {
    const items = solve(game.exam.orders[i])
    game = submitTest({...game, exam:{...game.exam, items}}, i)
  }
  assert.equal(game.testing, false)
  assert.equal(game.exam, null)
  assert.equal(score(game.tests[day].answers), examSize - 1)
  assert.deepEqual(game.results, before)
  assert.equal(startTest(game), game)
  assert.equal(submitTest(game,4), game)
  const tomorrow = newDay(game, '2099-01-01')
  assert.deepEqual(tomorrow.tests, game.tests)
  assert.equal(startTest(tomorrow), tomorrow)
})

test('each test uses six practiced skills and levels even after a difficulty change, and accepts complete answers', () => {
  for (const mode of ['Practice','Stretch','Expert']) {
    for (let d=1;d<=31;d++) {
      const day = localDay(new Date(2026,0,d))
      let daily = changeMode(newDay(null, day), mode)
      daily = finishDaily(daily)
      assert.deepEqual([...new Set(daily.results.map(r => r.skill))].sort(), Object.keys(skills).sort())
      // A parent can change the next day's difficulty before starting the test.
      let game = startTest({...daily, mode: mode === 'Expert' ? 'Practice' : 'Expert'})
      const orders = game.exam.orders
      assert.equal(new Set(orders.map(o => o.skill)).size, examSize)
      for (const [i,o] of orders.entries()) {
        assert.ok(daily.results.some(r => r.day === day && r.skill === o.skill && r.level === o.level), o.prompt)
        assert.equal(readyToLock(o,o.initial),false)
        const items = solve(o)
        assert.ok(readyToLock(o,items), o.prompt)
        game = submitTest({...game,exam:{...game.exam,items}},i,day)
      }
      assert.equal(score(game.tests[day].answers),examSize)
    }
  }
})

test('existing market trips keep their route and the next day has three rounds', () => {
  const day = localDay()
  const legacy = newDay(null, day)
  delete legacy.dailyTotal
  let game = finishDaily(legacy, roundSize + 1)
  const storage = globalThis.localStorage
  globalThis.localStorage = {getItem: () => JSON.stringify(game)}
  try {
    game = loadGame()
    assert.equal(dailyTotal(game), legacyTotal)
    for (let i = game.index; i < legacyTotal; i++) {
      game = advance(finishOrder(game))
      if (game.step === 'break') game = advance(game)
    }
    assert.equal(game.step, 'reward')
    assert.equal(game.results.length, legacyTotal)
    assert.ok(game.results.at(-1).dish)
    assert.equal(startTest(game).exam.orders.length, examSize)
    const next = newDay(game, '2099-01-01')
    assert.equal(dailyTotal(next), total)
    assert.equal(next.results.length, legacyTotal)
    const early = newDay(null, day)
    delete early.dailyTotal
    game = early
    assert.equal(dailyTotal(loadGame()), total)
  } finally {
    globalThis.localStorage = storage
  }
})

test('deals have one affordable solution and the winning price varies', () => {
  const ranks = new Set()
  for (let day=1;day<=31;day++) {
    for (const mode of ['Practice','Stretch','Expert']) {
      const o = skillOrder('deal',localDay(new Date(2026,0,day)),12,[],mode)
      const valid = o.offers.filter(b => b.count * o.bundles >= o.need && b.price * o.bundles + o.fee <= o.budget)
      assert.deepEqual(valid,[o.offers[o.answer]])
      o.offers.forEach((offer,i) => assert.equal(!check(o,[i]),i === o.answer))
      ranks.add(o.offers.filter(b => b.price < valid[0].price).length)
    }
  }
  assert.ok(ranks.size > 1)
})

test('one story level per completed day, with new picnic rules and reachable solutions', () => {
  const game = newDay(null,'2026-06-01')
  assert.equal(adventure(game).level,1)
  assert.equal(adventure({...game,index:9,step:'break'}).stage,2)
  assert.equal(adventure({...game,index:13,step:'solved'}).stage,3)
  assert.equal(adventure({...game,index:14,step:'reward'}).stage,4)
  for (let i=1; i<=chapters.length; i++) {
    const day = localDay(new Date(2026,3,i))
    game.results.push(...copies(2,{reward:true,day,skill:'share'}))
    const story = adventure(game)
    assert.equal(story.level, i+1)
    assert.equal(story.chapter, i%chapters.length)
    assert.equal(story.next, chapters[(i+1)%chapters.length])
    assert.equal(story.beats.length, 5)
    assert.ok(story.beats.every(beat => beat.trim()))
    const picnic = startOrder(game,total - 1).order
    assert.equal(picnic.target,picnic.counts.reduce((a,b) => a+b))
    assert.ok(picnic.target <= 12)
    assert.equal(check(picnic,solve(picnic)),'')
    const timer = startOrder(game,total - 2).order
    assert.ok(timer.target > 0 && timer.target <= 60)
  }
})

test('six-question results use the requested mistake thresholds', () => {
  assert.equal(examSize, 6)
  const tones = ['green','green','neutral','neutral','red','red','red']
  for (const [missed, tone] of tones.entries()) {
    assert.equal(resultTone(Array.from({length:6}, (_,i) => ({correct:i >= missed}))), tone)
  }
})

test('a saved five-question test finishes at its original length', () => {
  const day = localDay()
  let game = startTest(finishDaily(newDay(null, day)))
  game.exam.orders = game.exam.orders.slice(0,5)
  for (let i = 0; i < 5; i++) {
    game = submitTest({...game, exam:{...game.exam, items:solve(game.exam.orders[i])}}, i, day)
  }
  assert.equal(game.testing, false)
  assert.equal(game.tests[day].answers.length, 5)
  assert.equal(score(game.tests[day].answers), 5)
})

test('clearing progress erases history, tests, story level, and rewards while keeping preferences', () => {
  const day = '2026-06-02'
  let game = changeMode(newDay(null, '2026-06-01'), 'Expert')
  game = finishDaily(game)
  game = startTest(game)
  for (let i = 0; i < examSize; i++) {
    game = submitTest({...game, exam:{...game.exam, items:solve(game.exam.orders[i])}}, i, '2026-06-01')
  }
  game = newDay({...game, sound:false, read:true, pin:2, market:{...game.market, today:2, letters:3, paid:{lantern:3}, layout:{lantern:0}, night:true}}, day)
  game = advance(finishOrder(game))
  game = {...game, rested:true, exam:{mode:'Expert', orders:[], answers:[], items:[]}, testing:false}
  assert.equal(adventure(game).level, 2)

  const fresh = resetProgress(game, day)
  assert.equal(fresh.day, day)
  assert.equal(fresh.index, 0)
  assert.equal(fresh.step, 'play')
  assert.deepEqual(fresh.results, [])
  assert.deepEqual(fresh.tests, {})
  assert.deepEqual(fresh.market, newMarket())
  assert.equal(fresh.pin, null)
  assert.equal(fresh.exam, undefined)
  assert.equal(fresh.testing, undefined)
  assert.equal(fresh.rested, undefined)
  assert.equal(adventure(fresh).level, 1)
  assert.equal(fresh.mode, 'Expert')
  assert.equal(fresh.sound, false)
  assert.equal(fresh.read, true)
})
