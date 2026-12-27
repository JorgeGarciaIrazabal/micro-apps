import { adventure, chapters, progressLevel } from '../src/adventure.js'
import { canReadExam, canReadRetry, closeRetry, currentTest, examSize, fixedCount, markExamRead, markRetryRead, nextMissedIndex, readyToLock, resultTone, score, solveRetry, startRetry, startTest, submitTest, testKey, testReady, testsForDay } from '../src/exam.js'
import { recipes, unlocked } from '../src/recipes.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { check, skillOrder, makeOrder, levelFor, skills, total, practiceSize, localDay } from '../src/data.js'
import { newDay, replayLevel, resetProgress, startOrder, complete, advance, matchEquation, choosingEquation, changeMode, loadGame, canReadOrder, markOrderRead } from '../src/game.js'
import { newMarket, wallet } from '../src/market.js'
import { spelling, wordOrder, picture } from '../src/words.js'
import { dailyTotal, legacyTotal, roundSize, runResults } from '../src/schedule.js'

const copies = (n, item) => Array(n).fill(item)

function solve(o) {
  switch (o.skill) {
    case 'balance': return copies(o.target, o.unit)
    case 'fraction': return Array.from({ length: o.target }, (_, i) => i)
    case 'array': {
      const rCount = o.mode === 'multiply' ? o.rows : o.mode === 'divide' ? o.exactRows : (o.target % 4 === 0 ? 4 : 3)
      const cCount = o.mode === 'multiply' ? o.cols : o.target / rCount
      const cells = []
      for (let r = 0; r < rCount; r++) for (let c = 0; c < cCount; c++) cells.push(`${r}-${c}`)
      return cells
    }
    case 'chart': return [o.answer]
    case 'hop': return o.target
    case 'shop': return o.recipe.parts.flatMap((id, i) => copies(o.amounts[i], id))
    case 'mix': return o.recipe.parts
    case 'timer': return [o.target]
    case 'lineup': return o.target
    case 'deal': return [o.answer]
    case 'pack': {
      const packOf = (type, qty) => o.crates10
        ? [...copies(Math.floor(qty / 10), `${type}:10`), ...copies(qty % 10, type)]
        : copies(qty, type)
      if (o.z) return [...copies(o.n, o.x), ...copies(o.m, o.y), ...copies(o.extra, o.z)]
      if (o.target) return [...copies(o.target - 1, o.x), o.y]
      return [...packOf(o.x, o.n), ...(o.m ? packOf(o.y, o.m) : [])]
    }
    case 'share': return o.counts ? o.counts.flatMap((n, i) => copies(n, i)) : Array.from({length: o.target - o.reserve}, (_, i) => i % o.plates)
    case 'finish': {
      if (o.crates10) return [...copies(Math.floor(o.target / 10), `${o.x}:10`), ...copies(o.target % 10, o.x)]
      return o.initial.length > o.target
        ? o.initial.slice(0, o.target) : [...o.initial, ...copies(o.target - o.initial.length, o.y)]
    }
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
      const denoms = [...(o.denominations ?? [1, 2, 5])].sort((a, b) => b - a)
      for (const coin of denoms) {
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

test('daily test can start anytime and locks every answer across pauses and reloads', () => {
  const day = localDay()
  let game = newDay(null, day)
  assert.equal(testReady(game), true)
  const early = startTest(game)
  assert.equal(early.testing, true)
  assert.equal(early.exam.orders.length, examSize)
  game = finishDaily(game)
  const before = JSON.parse(JSON.stringify(game.results))
  game = startTest(game)
  assert.equal(game.exam.orders.length, examSize)
  assert.equal(submitTest(game, 0), game)
  const wrong = game.exam.orders[0].skill === 'pay' ? [1] : ['apple']
  game = submitTest({...game, exam:{...game.exam, items:wrong}}, 0)
  assert.equal(game.exam.answers[0].correct, false)
  assert.equal(game.exam.answers[0].review.question, game.exam.orders[0].prompt)
  assert.ok(game.exam.answers[0].review.lesson)
  assert.deepEqual(game.exam.answers[0].order, game.exam.orders[0])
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
  assert.equal(testReady(tomorrow), true)
  assert.equal(startTest(tomorrow).exam.orders.length, examSize)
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

function finishExam(game, day = game.day) {
  game = startTest(game)
  assert.equal(game.testing, true)
  assert.equal(game.exam.orders.length, examSize)
  for (let i = 0; i < examSize; i++) {
    game = submitTest({...game, exam:{...game.exam, items:solve(game.exam.orders[i])}}, i, day)
  }
  assert.equal(game.testing, false)
  assert.equal(game.exam, null)
  return game
}

test('redoing Level 1 after finishing Day 1 preserves all progress and repeats 3 sets of 5 + test anytime', () => {
  const day = '2026-06-01'
  let game = newDay(null, day)
  const firstPrompt = game.order.prompt
  game = {...game, pin: 1, market: {...game.market, letters: 3, today: 2, paid: {watering: 3}, layout: {watering: {x:20, y:70, size:15}}, night: true}}
  game = finishDaily(game)
  const firstTestOrders = startTest(game).exam.orders.map(o => o.prompt)
  game = finishExam(game, day)
  assert.equal(game.results.length, total)
  assert.equal(wallet(game).earned, total + 9)
  assert.equal(unlocked(game.results), 3)

  // First redo of Level 1 on the same day.
  let redo = replayLevel({...game, rested: true}, 1)
  assert.equal(redo.day, day)
  assert.equal(redo.run, 1)
  assert.equal(redo.replayLevel, 1)
  assert.equal(redo.index, 0)
  assert.equal(redo.step, 'play')
  assert.equal(dailyTotal(redo), total)
  assert.equal(redo.trip.cash, 0)
  assert.equal(redo.rested, undefined)
  assert.equal(redo.exam, undefined)
  assert.equal(redo.testing, undefined)
  assert.equal(redo.pin, 1)
  assert.deepEqual(redo.market, game.market)
  assert.equal(redo.results.length, total)
  assert.equal(runResults(redo).length, 0)
  assert.equal(testReady(redo), true)
  assert.equal(currentTest(redo), null)
  assert.equal(adventure(redo).level, 1)
  assert.notEqual(redo.order.prompt, firstPrompt)

  // Complete 14 orders: reward still waits for all 15 orders of this run.
  redo = finishDaily(redo, total - 1)
  assert.equal(runResults(redo).length, total - 1)
  assert.equal(redo.step, 'play')
  assert.equal(testReady(redo), true)

  // Complete 15th order -> reward + unlocked fresh 6-question test.
  redo = advance(finishOrder(redo))
  assert.equal(redo.step, 'reward')
  assert.equal(runResults(redo).length, total)
  assert.equal(redo.results.length, 2 * total)
  assert.equal(redo.results.filter(r => r.reward).length, 2)
  assert.equal(wallet(redo).earned, 2 * total + 9)
  assert.equal(unlocked(redo.results), 4)
  assert.equal(testReady(redo), true)

  const secondTestOrders = startTest(redo).exam.orders.map(o => o.prompt)
  assert.notDeepEqual(secondTestOrders, firstTestOrders)
  redo = finishExam(redo, day)
  assert.equal(currentTest(redo).level, 1)
  assert.equal(score(currentTest(redo).answers), examSize)
  // Cannot retake the same run's test without starting another redo.
  assert.equal(startTest(redo), redo)
  // Original Day 1 test is intact alongside the redo test.
  assert.equal(testsForDay(redo.tests, day).length, 2)
  assert.equal(testsForDay(redo.tests, day)[0].key, day)
  assert.equal(testsForDay(redo.tests, day)[1].key, day + '#1')

  // Second redo (run 2) works identically.
  let third = replayLevel(redo, 1)
  assert.equal(third.run, 2)
  assert.equal(runResults(third).length, 0)
  assert.equal(currentTest(third), null)
  third = finishDaily(third)
  third = finishExam(third, day)
  assert.equal(testsForDay(third.tests, day).length, 3)
  assert.equal(testsForDay(third.tests, day)[2].key, day + '#2')
})

test('redoing Level 1 mid-run keeps completed stars, clears paused test, and still unlocks Level 2 tomorrow', () => {
  const day = '2026-06-01'
  let game = newDay(null, day)
  game = finishDaily(game, 4)
  game = {...game, rested: true, exam: {mode: 'Stretch', orders: [], answers: [], items: []}, testing: false}
  assert.equal(game.results.length, 4)

  let redo = replayLevel(game, 1)
  assert.equal(redo.results.length, 4)
  assert.equal(runResults(redo).length, 0)
  assert.equal(redo.exam, undefined)
  assert.equal(redo.rested, undefined)
  assert.equal(testReady(redo), true)

  // Even after 11 orders (total 15 for the day), this run needs all 15 of its own orders for the reward.
  redo = finishDaily(redo, 11)
  assert.equal(redo.results.length, 15)
  assert.equal(runResults(redo).length, 11)
  assert.equal(redo.step, 'play')

  redo = finishDaily(redo, 4)
  assert.equal(redo.step, 'reward')
  assert.equal(testReady(redo), true)
  redo = finishExam(redo, day)
  assert.equal(testsForDay(redo.tests, day).length, 1)

  // Because Day 1 was at progressLevel 1, finishing the Level 1 redo unlocks Level 2 tomorrow.
  const tomorrow = newDay(redo, '2026-06-02')
  assert.equal(progressLevel(tomorrow), 2)
  assert.equal(adventure(tomorrow).level, 2)
})

test('redoing Level 1 on Day 2+ uses Level 1 rules, preserves story progress, and allows returning to today’s level', () => {
  let day1 = finishDaily(newDay(null, '2026-06-01'))
  let day2 = newDay(day1, '2026-06-02')
  assert.equal(progressLevel(day2), 2)
  assert.equal(adventure(day2).level, 2)

  // Redo Level 1 before completing Level 2.
  let redo = replayLevel(day2, 1)
  const story = adventure(redo)
  assert.equal(story.level, 1)
  assert.equal(story.replay, true)
  assert.equal(story.unlockedLevel, 2)
  assert.equal(progressLevel(redo), 2)

  // Order 14 (picnic) uses Level 1 picnic rules rather than Level 2 rules.
  const picnic = startOrder(redo, total - 1).order
  assert.equal(picnic.prompt, 'Serve the picnic! Plates 2 and 3 match. Plate 1 gets twice as much.')

  redo = finishDaily(redo)
  assert.equal(redo.results.at(-1).reward, true)
  assert.equal(redo.results.at(-1).replay, true)
  redo = finishExam(redo, '2026-06-02')
  assert.equal(currentTest(redo).level, 1)

  // Next day does NOT skip unfinished Level 2.
  const day3WithoutLevel2 = newDay(redo, '2026-06-03')
  assert.equal(progressLevel(day3WithoutLevel2), 2)
  assert.equal(day3WithoutLevel2.replayLevel, undefined)
  assert.equal(day3WithoutLevel2.run, undefined)

  // Returning to today's Level 2 on the same day works and unlocks Level 3 tomorrow when finished.
  let backToLevel2 = replayLevel(redo, null)
  assert.equal(backToLevel2.replayLevel, undefined)
  assert.equal(adventure(backToLevel2).level, 2)
  assert.equal(adventure(backToLevel2).replay, false)
  backToLevel2 = finishDaily(backToLevel2)
  assert.equal(backToLevel2.results.at(-1).replay, undefined)
  const day3AfterLevel2 = newDay(backToLevel2, '2026-06-03')
  assert.equal(progressLevel(day3AfterLevel2), 3)
})

test('loadGame preserves an in-progress Level 1 redo on the same day and newDay clears it next day', () => {
  const day = localDay()
  let game = replayLevel(finishDaily(newDay(null, day)), 1)
  game = finishDaily(game, 6)
  game = {...game, exam: {mode: 'Stretch', level: 1, orders: [], answers: [], items: []}}
  const storage = globalThis.localStorage
  globalThis.localStorage = {getItem: () => JSON.stringify(game)}
  try {
    const loaded = loadGame()
    assert.equal(loaded.run, 1)
    assert.equal(loaded.replayLevel, 1)
    assert.equal(loaded.index, 6)
    assert.equal(loaded.exam.level, 1)
    assert.equal(adventure(loaded).level, 1)
  } finally {
    globalThis.localStorage = storage
  }
  const next = newDay(game, '2099-01-01')
  assert.equal(next.run, undefined)
  assert.equal(next.replayLevel, undefined)
})

test('multiple Level 1 runs across all modes cover all 12 skills with valid orders and 6-question tests', () => {
  const day = '2026-06-10'
  for (const mode of ['Practice', 'Stretch', 'Expert']) {
    let game = changeMode(newDay(null, day), mode)
    for (let run = 1; run <= 2; run++) {
      game = replayLevel(game, 1)
      assert.equal(game.run, run)
      game = finishDaily(game)
      const current = runResults(game)
      assert.equal(current.length, total)
      assert.deepEqual([...new Set(current.map(r => r.skill))].sort(), Object.keys(skills).sort())
      game = finishExam(game, day)
      assert.equal(score(currentTest(game).answers), examSize)
    }
  }
})

test('instructions can only be read aloud once per order, persist across equations/reloads, and allow Spelling replays', () => {
  const day = '2026-06-15'
  let game = newDay(null, day)
  assert.equal(game.order.skill, 'finish')
  assert.ok(choosingEquation(game))
  assert.equal(canReadOrder(game), true)

  // Reading once locks it for this order, including across matching the equation and JSON reload.
  game = markOrderRead(game)
  assert.equal(canReadOrder(game), false)
  assert.equal(markOrderRead(game), game)
  const matched = matchEquation({ ...game, items: [game.order.equation.answer] })
  assert.equal(canReadOrder(matched), false)
  assert.equal(canReadOrder(JSON.parse(JSON.stringify(matched))), false)

  // Completing the order resets heard for the solved praise/story bubble (also limited to once).
  const solved = complete({ ...matched, items: solve(matched.order) })
  assert.equal(canReadOrder(solved), true)
  const solvedRead = markOrderRead(solved)
  assert.equal(canReadOrder(solvedRead), false)

  // Advancing to the next order resets heard.
  const nextOrder = advance(solvedRead)
  assert.equal(canReadOrder(nextOrder), true)

  // Spelling orders allow replaying the word during play, but solved celebration is still once.
  let spellGame = newDay(null, day)
  for (let i = 0; i < roundSize && spellGame.order.skill !== 'spell'; i++) {
    spellGame = advance(finishOrder(spellGame))
  }
  assert.equal(spellGame.order.skill, 'spell')
  assert.equal(canReadOrder(spellGame), true)
  const afterSpellRead = markOrderRead(spellGame)
  assert.equal(afterSpellRead, spellGame)
  assert.equal(canReadOrder(afterSpellRead), true)
  const solvedSpell = complete({ ...afterSpellRead, items: solve(afterSpellRead.order) })
  assert.equal(canReadOrder(solvedSpell), true)
  assert.equal(canReadOrder(markOrderRead(solvedSpell)), false)

  // Entering a break screen or starting a Level 1 redo resets heard.
  let endOfRound = finishDaily(newDay(null, day), roundSize - 1)
  endOfRound = markOrderRead(finishOrder(endOfRound))
  assert.equal(canReadOrder(endOfRound), false)
  const onBreak = advance(endOfRound)
  assert.equal(onBreak.step, 'break')
  assert.equal(canReadOrder(onBreak), true)
  assert.equal(canReadOrder(replayLevel(markOrderRead(onBreak), 1)), true)
})

test('exam questions allow one read-aloud per non-spelling question, never on read, and unlimited on spell', () => {
  const day = '2026-06-15'
  let game = startTest(finishDaily(newDay(null, day)))
  let sawNonSpell = false
  let sawSpell = false
  let sawRead = false

  for (let i = 0; i < examSize; i++) {
    const order = game.exam.orders[i]
    if (order.skill === 'read') {
      sawRead = true
      assert.equal(canReadExam(game), false)
      assert.equal(markExamRead(game), game)
    } else if (order.skill === 'spell') {
      sawSpell = true
      assert.equal(canReadExam(game), true)
      assert.equal(markExamRead(game), game)
      assert.equal(canReadExam(game), true)
    } else {
      sawNonSpell = true
      assert.equal(canReadExam(game), true)
      game = markExamRead(game)
      assert.equal(canReadExam(game), false)
      // Persists across pause and reload.
      const resumed = startTest(JSON.parse(JSON.stringify({ ...game, testing: false })))
      assert.equal(canReadExam(resumed), false)
    }
    game = submitTest({ ...game, exam: { ...game.exam, items: solve(order) } }, i, day)
  }
  assert.ok(sawNonSpell && sawSpell && sawRead)
})

function wrongItemsFor(o) {
  switch (o.skill) {
    case 'balance': return copies(o.target + 1, o.unit)
    case 'fraction': return o.target === 1 ? [0, 1] : [0]
    case 'array': return ['0-0']
    case 'chart': return [o.choices.find(c => c !== o.answer)]
    case 'hop': return o.target.map(v => v + 1)
    case 'pay': return [1]
    case 'read': return [o.choices.find(c => c !== o.answer)]
    case 'deal': return [o.offers.findIndex((_, i) => i !== o.answer)]
    case 'lineup': return o.target.slice().reverse()
    case 'pattern': return o.target.map(f => (f === 'apple' ? 'pear' : 'apple'))
    case 'spell': return solve(o).slice().reverse()
    case 'share': return copies(o.target - (o.reserve ?? 0), 0)
    default: return ['apple']
  }
}

test('test can be taken without going through the 3 rounds at 0 orders, mid-run, and on Level 1 redo', () => {
  // 0 orders across Levels 1-5 and all three difficulty modes.
  for (const lvl of [1, 2, 3, 4, 5]) {
    const prevResults = Array.from({ length: lvl - 1 }, (_, i) => ({
      day: localDay(new Date(2026, 0, i + 1)),
      skill: 'share',
      reward: true,
      clean: true,
    }))
    for (const mode of ['Practice', 'Stretch', 'Expert']) {
      const day = `2026-08-0${lvl}`
      let game = newDay({ results: prevResults, mode, tests: {} }, day)
      assert.equal(runResults(game).length, 0)
      assert.equal(testReady(game), true)
      game = startTest(game)
      assert.equal(game.testing, true)
      assert.equal(game.exam.orders.length, examSize)
      assert.equal(new Set(game.exam.orders.map(o => o.skill)).size, examSize)
      for (let i = 0; i < examSize; i++) {
        const o = game.exam.orders[i]
        assert.equal(readyToLock(o, o.initial), false)
        const sol = solve(o)
        assert.equal(check(o, sol), '', o.prompt)
        assert.equal(readyToLock(o, sol), true)
        game = submitTest({ ...game, exam: { ...game.exam, items: sol } }, i, day)
      }
      assert.equal(game.testing, false)
      assert.equal(game.index, 0)
      assert.equal(runResults(game).length, 0)
      assert.equal(score(currentTest(game).answers), examSize)
    }
  }

  // Mid-run (4 orders done): practiced levels are kept, remaining slots filled, and the 3 rounds can still finish cleanly.
  const midDay = '2026-08-15'
  let mid = finishDaily(newDay(null, midDay), 4)
  assert.equal(runResults(mid).length, 4)
  mid = finishExam(mid, midDay)
  assert.equal(score(currentTest(mid).answers), examSize)
  assert.equal(runResults(mid).length, 4)
  mid = finishDaily(mid, total - 4)
  assert.equal(mid.step, 'reward')
  assert.equal(runResults(mid).length, total)

  // Level 1 redo at 0 orders on Day 2+: starts a Level 1 test immediately with no extra skills.
  const day2 = newDay(finishDaily(newDay(null, '2026-08-20')), '2026-08-21')
  let redo = replayLevel(day2, 1)
  assert.equal(runResults(redo).length, 0)
  redo = startTest(redo)
  assert.equal(redo.exam.level, 1)
  assert.equal(redo.exam.orders.length, examSize)
  assert.ok(redo.exam.orders.every(o => Object.hasOwn(skills, o.skill)))
})

test('wrong test questions can be redone with guided practice while keeping original score and marking Fixed', () => {
  const day = '2026-08-25'
  let game = startTest(newDay(null, day))
  const missedIndices = [0, 3]
  for (let i = 0; i < examSize; i++) {
    const order = game.exam.orders[i]
    const items = missedIndices.includes(i) ? wrongItemsFor(order) : solve(order)
    game = submitTest({ ...game, exam: { ...game.exam, items } }, i, day)
  }

  const key = testKey(game)
  const saved = currentTest(game)
  assert.equal(score(saved.answers), examSize - 2)
  assert.equal(fixedCount(saved.answers), 0)
  assert.equal(resultTone(saved.answers), 'neutral')
  for (let i = 0; i < examSize; i++) {
    if (missedIndices.includes(i)) {
      assert.equal(saved.answers[i].correct, false)
      assert.ok(saved.answers[i].order)
      assert.ok(saved.answers[i].review?.lesson)
    } else {
      assert.equal(saved.answers[i].correct, true)
      assert.equal(saved.answers[i].order, undefined)
    }
  }

  // Invalid / correct / legacy (no order) retries are ignored.
  assert.equal(startRetry(game, key, 1), game)
  assert.equal(startRetry(game, key, 99), game)
  const legacy = {
    ...game,
    tests: {
      ...game.tests,
      '2026-08-01': { mode: 'Stretch', answers: [{ skill: 'pay', level: 5, correct: false, review: { question: 'Old' } }] },
    },
  }
  assert.equal(startRetry(legacy, '2026-08-01', 0), legacy)

  // Start retry on the first missed question.
  assert.equal(nextMissedIndex(saved), 0)
  game = startRetry(game, key, 0)
  assert.equal(game.retry.key, key)
  assert.equal(game.retry.index, 0)
  assert.deepEqual(game.retry.items, saved.answers[0].order.initial)
  assert.equal(game.retry.solved, false)
  assert.equal(game.retry.heard, false)

  // Read-aloud limit on retry matches order rules (0 on read, unlimited on spell, 1 on others).
  const retryOrder = game.retry.order
  if (retryOrder.skill === 'read') {
    assert.equal(canReadRetry(game), false)
    assert.equal(markRetryRead(game), game)
  } else if (retryOrder.skill === 'spell') {
    assert.equal(canReadRetry(game), true)
    assert.equal(markRetryRead(game), game)
    assert.equal(canReadRetry(game), true)
  } else {
    assert.equal(canReadRetry(game), true)
    game = markRetryRead(game)
    assert.equal(canReadRetry(game), false)
  }

  // Wrong attempt does not solve the retry.
  const wrongAttempt = { ...game, retry: { ...game.retry, items: wrongItemsFor(retryOrder) } }
  assert.equal(solveRetry(wrongAttempt), wrongAttempt)

  // Solving marks fixed: true while keeping correct: false and original score/tone intact.
  game = solveRetry({ ...game, retry: { ...game.retry, items: solve(retryOrder) } })
  assert.equal(game.retry.solved, true)
  assert.equal(game.retry.heard, false)
  assert.equal(canReadRetry(game), true)
  const afterFirstFix = currentTest(game)
  assert.equal(afterFirstFix.answers[0].correct, false)
  assert.equal(afterFirstFix.answers[0].fixed, true)
  assert.equal(score(afterFirstFix.answers), examSize - 2)
  assert.equal(resultTone(afterFirstFix.answers), 'neutral')
  assert.equal(fixedCount(afterFirstFix.answers), 1)
  assert.equal(nextMissedIndex(afterFirstFix, 0), 3)

  // Closing retry clears game.retry and fixed persists across JSON reload.
  game = JSON.parse(JSON.stringify(closeRetry(game)))
  assert.equal(game.retry, null)
  assert.equal(currentTest(game).answers[0].fixed, true)

  // Next day: redoing the remaining missed question on yesterday's test works and clears on newDay/replayLevel/resetProgress.
  let nextDayGame = newDay(game, '2026-08-26')
  assert.equal(nextDayGame.retry, undefined)
  nextDayGame = startRetry(nextDayGame, day, 3)
  assert.equal(nextDayGame.retry.key, day)
  assert.equal(replayLevel(nextDayGame, 1).retry, undefined)
  assert.equal(resetProgress(nextDayGame, '2026-08-26').retry, undefined)

  const secondOrder = nextDayGame.retry.order
  nextDayGame = solveRetry({ ...nextDayGame, retry: { ...nextDayGame.retry, items: solve(secondOrder) } })
  assert.equal(fixedCount(nextDayGame.tests[day].answers), 2)
  assert.equal(score(nextDayGame.tests[day].answers), examSize - 2)
  assert.equal(nextMissedIndex(nextDayGame.tests[day]), -1)
  assert.equal(currentTest(nextDayGame), null)
})
