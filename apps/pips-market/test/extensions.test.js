import test from 'node:test'
import assert from 'node:assert/strict'
import {
  allSkills, check, extraSkills, hint, localDay, makeOrder, praise,
  skillOrder, skills, skillUnlockLevel, total, visualHintFor, weakSkillFor,
} from '../src/data.js'
import { advance, complete, choosingEquation, matchEquation, newDay, startOrder } from '../src/game.js'
import { canReadExam, currentTest, examSize, markExamRead, readyToLock, score, startTest, submitTest } from '../src/exam.js'
import { reviewMistake } from '../src/review.js'
import { memoryBreakFor, memoryKindFor } from '../src/memoryDecks.js'
import { activeBuddyFor, catalog, companionProgress, fit, place, putAway, trophies, unlockedTrophies, wallet } from '../src/market.js'
import { dailyTotal } from '../src/schedule.js'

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
    case 'share': return o.counts ? o.counts.flatMap((n, i) => copies(n, i)) : Array.from({ length: o.target - o.reserve }, (_, i) => i % o.plates)
    case 'finish': {
      if (o.crates10) return [...copies(Math.floor(o.target / 10), `${o.x}:10`), ...copies(o.target % 10, o.x)]
      return o.initial.length > o.target
        ? o.initial.slice(0, o.target) : [...o.initial, ...copies(o.target - o.initial.length, o.y)]
    }
    case 'pattern': {
      const pattern = [...o.unit, ...o.unit, ...o.unit.slice(0, 3)]
      return pattern.filter((_, i) => !o.prefix[i]).slice(0, o.target.length)
    }
    case 'read': return [o.choices.find(word => word === o.answer)]
    case 'spell': {
      const tiles = [...o.letters]
      return [...o.word].map(letter => {
        const pos = tiles.indexOf(letter)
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

function wrongFor(o) {
  switch (o.skill) {
    case 'balance': return copies(o.target + 1, o.unit)
    case 'fraction': return [0].length === o.target ? [0, 1] : [0]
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

function gameAtLevel(targetLevel, day = '2026-07-01', mode = 'Stretch') {
  const prevResults = []
  for (let i = 1; i < targetLevel; i++) {
    const pastDay = localDay(new Date(2026, 0, i))
    prevResults.push({ day: pastDay, skill: 'share', reward: true, clean: true })
  }
  return newDay({ results: prevResults, mode, tests: {} }, day)
}

function finishDaily(game) {
  const count = dailyTotal(game)
  for (let i = 0; i < count; i++) {
    if (choosingEquation(game)) {
      game = matchEquation({ ...game, items: [game.order.equation.answer] })
    }
    const items = solve(game.order)
    assert.equal(check(game.order, items), '', `Level ${game.order.level} ${game.order.skill}: ${game.order.prompt}`)
    game = advance(complete({ ...game, items }))
    if (game.step === 'break') game = advance(game)
  }
  return game
}

test('Level 1 stays strictly unchanged with no extra skills, 10-crates, 10c coins, or analog clocks', () => {
  const day = '2026-07-01'
  for (const mode of ['Practice', 'Stretch', 'Expert']) {
    let game = gameAtLevel(1, day, mode)
    const seen = new Set()
    for (let i = 0; i < total; i++) {
      const o = game.order
      seen.add(o.skill)
      assert.ok(!Object.hasOwn(extraSkills, o.skill), `Unexpected extra skill at Level 1: ${o.skill}`)
      assert.ok(!o.crates10, 'No 10-crates at Level 1')
      assert.ok(!o.denominations?.includes(10), 'No 10c coin at Level 1')
      assert.ok(!o.clock, 'No analog clock at Level 1')
      if (choosingEquation(game)) game = matchEquation({ ...game, items: [o.equation.answer] })
      game = advance(complete({ ...game, items: solve(o) }))
      if (game.step === 'break') game = advance(game)
    }
    assert.deepEqual([...seen].sort(), Object.keys(skills).sort())
  }
  assert.equal(memoryKindFor(1, day, 0), 'twins')
  assert.equal(weakSkillFor([{ skill: 'pay', clean: false }], null, 1), null)
})

test('new skills unlock gradually across Levels 2, 3, 4, and 5+', () => {
  const day = '2026-07-05'
  const skillsAt = lvl => {
    const set = new Set()
    for (let i = 0; i < total; i++) set.add(makeOrder(day, i, [], 'Stretch', total, 0, lvl).skill)
    return set
  }

  const l2 = skillsAt(2)
  assert.ok(l2.has('balance'))
  assert.ok(!l2.has('fraction') && !l2.has('array') && !l2.has('chart') && !l2.has('hop'))

  const l3 = skillsAt(3)
  assert.ok(l3.has('balance') && l3.has('fraction'))
  assert.ok(!l3.has('array') && !l3.has('chart') && !l3.has('hop'))

  const l4 = skillsAt(4)
  assert.ok(l4.has('balance') && l4.has('fraction') && l4.has('array') && l4.has('chart'))
  assert.ok(!l4.has('hop'))

  const l5 = skillsAt(5)
  assert.ok(l5.has('hop'))
  assert.ok([...l5].filter(s => Object.hasOwn(extraSkills, s)).length >= 3)
})

test('all five new skills have valid solutions, rejections, hints, praise, and mistake reviews across all 6 skill levels', () => {
  for (const skill of Object.keys(extraSkills)) {
    for (let level = 1; level <= 6; level++) {
      for (let day = 1; day <= 31; day++) {
        const date = localDay(new Date(2026, 2, day))
        const o = skillOrder(skill, date, 7, [], 'Stretch', { level, storyLevel: skillUnlockLevel[skill] })
        const sol = solve(o)
        assert.ok(check(o, o.initial), `${skill} L${level} initial must not pass: ${o.prompt}`)
        assert.equal(check(o, sol), '', `${skill} L${level} solution failed: ${o.prompt}`)
        const wrong = wrongFor(o)
        assert.ok(check(o, wrong), `${skill} L${level} wrong answer unexpectedly passed: ${o.prompt}`)
        assert.ok(hint(o, o.initial).length > 5)
        assert.ok(visualHintFor(o, o.initial).length > 5)
        assert.ok(praise(o, sol).length > 5)
        const rev = reviewMistake(o, wrong)
        assert.ok(rev && rev.question === o.prompt && rev.lesson.length > 5, `${skill} L${level} review missing`)
        if (skill === 'chart') {
          assert.equal(new Set(o.choices).size, 3)
          assert.ok(o.choices.includes(o.answer))
        }
        if (skill === 'hop') {
          assert.equal(new Set(o.options).size, o.options.length)
          assert.ok(o.target.every(t => o.options.includes(t) && t > 0))
        }
      }
    }
  }
})

test('Level 3+ base-10 crates accept both bundled and unbundled totals, and 10c coins work cleanly', () => {
  let sawCrates10 = false
  let sawTenCoin = false
  for (let day = 1; day <= 20; day++) {
    const date = localDay(new Date(2026, 4, day))
    const pack = skillOrder('pack', date, 6, [], 'Practice', { level: 3, storyLevel: 3 })
    if (pack.crates10) {
      sawCrates10 = true
      const bundled = solve(pack)
      assert.equal(check(pack, bundled), '')
      const unbundled = copies(pack.n, pack.x)
      assert.equal(check(pack, unbundled), '')
      assert.ok(check(pack, copies(pack.n - 1, pack.x)))
    }
    const pay = skillOrder('pay', date, 4, [], 'Practice', { level: 3, storyLevel: 3 })
    if (pay.denominations?.includes(10)) {
      sawTenCoin = true
      const sol = solve(pay)
      assert.equal(check(pay, sol), '')
      assert.ok(sol.length === pay.coins)
    }
  }
  assert.ok(sawCrates10, 'Expected base-10 crates to appear at Level 3+')
  assert.ok(sawTenCoin, 'Expected 10c coin to appear at Level 3+')
})

test('Level 5+ Analog Village Clock stays within 1..60 minutes and equations carry barModel metadata', () => {
  for (let lvl = 5; lvl <= 10; lvl++) {
    const game = gameAtLevel(lvl, '2026-08-01', 'Stretch')
    const timer = startOrder(game, total - 2).order
    assert.equal(timer.skill, 'timer')
    assert.ok(timer.clock, `Expected analog clock at Level ${lvl}`)
    assert.equal(timer.target, timer.clock.startMin + timer.clock.duration + timer.clock.cooling)
    assert.ok(timer.target > 0 && timer.target <= 60)
    assert.equal(check(timer, [timer.target]), '')
    assert.ok(check(timer, [timer.clock.startMin]))

    const first = startOrder(game, 0).order
    assert.ok(first.equation?.barModel, 'Expected barModel on equation order')
    assert.equal(first.equation.barModel.steps.length, 2)
  }
})

test('adaptive weak-spot routing targets weak history and recent Daily Test misses from Level 2+', () => {
  const strongHistory = Object.keys(allSkills).flatMap(skill => copies(4, { skill, clean: true }))
  assert.equal(weakSkillFor(strongHistory, null, 2), null)

  const weakHistory = [
    ...strongHistory,
    { skill: 'pattern', clean: false },
    { skill: 'pattern', clean: false },
    { skill: 'pattern', clean: false },
  ]
  assert.equal(weakSkillFor(weakHistory, null, 2), 'pattern')

  const tests = {
    '2026-07-01': {
      mode: 'Stretch',
      answers: [
        { skill: 'deal', level: 5, correct: false },
        { skill: 'read', level: 5, correct: true },
      ],
    },
  }
  assert.equal(weakSkillFor(weakHistory, tests, 2), 'deal')

  const adaptiveOrder = makeOrder('2026-07-02', 8, weakHistory, 'Stretch', total, 0, 2, tests)
  assert.equal(adaptiveOrder.skill, 'deal')
  assert.equal(adaptiveOrder.adaptive, true)
})

test('Memory break decks rotate cleanly from Level 1 twins to Level 2+ math-fact games with valid pairs', () => {
  const kinds = ['twins', 'make10', 'coins', 'facts']
  for (const kind of kinds) {
    for (const mode of ['Practice', 'Stretch', 'Expert']) {
      const deck = memoryBreakFor(4, mode, '2026-07-10', 0, kind)
      assert.equal(deck.kind, kind)
      assert.equal(deck.cards.length, deck.pairs * 2)
      const byPair = new Map()
      for (const c of deck.cards) {
        byPair.set(c.pairId, [...(byPair.get(c.pairId) ?? []), c])
      }
      assert.equal(byPair.size, deck.pairs)
      for (const pair of byPair.values()) {
        assert.equal(pair.length, 2)
        if (kind === 'make10') assert.equal(pair[0].value + pair[1].value, 10)
        if (kind === 'coins') {
          const priceCard = pair.find(c => c.type === 'price')
          const coinCard = pair.find(c => c.type === 'coins')
          assert.equal(coinCard.coins.reduce((a, b) => a + b, 0), priceCard.value)
        }
        if (kind === 'facts') {
          const exprCard = pair.find(c => c.type === 'expr')
          const prodCard = pair.find(c => c.type === 'product')
          assert.equal(exprCard.rows * exprCard.cols, prodCard.value)
        }
      }
    }
  }
  // Verify gradual unlock of kinds by level.
  assert.equal(memoryKindFor(1, '2026-07-10', 0), 'twins')
  const l2Kinds = new Set([0, 1, 2, 3].map(r => memoryKindFor(2, '2026-07-10', r)))
  assert.ok(l2Kinds.has('make10') && !l2Kinds.has('coins') && !l2Kinds.has('facts'))
  const l3Kinds = new Set([0, 1, 2, 3, 4].map(r => memoryKindFor(3, '2026-07-10', r)))
  assert.ok(l3Kinds.has('coins') && !l3Kinds.has('facts'))
  const l4Kinds = new Set([0, 1, 2, 3, 4].map(r => memoryKindFor(4, '2026-07-10', r)))
  assert.ok(l4Kinds.has('facts'))
})

test('full 15-order runs and 6-question Daily Tests succeed across Levels 2, 3, 4, 5, 6, 12, and 18', () => {
  for (const lvl of [2, 3, 4, 5, 6, 12, 18]) {
    for (const mode of ['Practice', 'Stretch', 'Expert']) {
      const day = `2026-09-${String(lvl).padStart(2, '0')}`
      let game = gameAtLevel(lvl, day, mode)
      game = finishDaily(game)
      game = startTest(game)
      assert.equal(game.testing, true, `Exam failed to start at Level ${lvl} ${mode}`)
      assert.equal(game.exam.orders.length, examSize)
      assert.equal(new Set(game.exam.orders.map(o => o.skill)).size, examSize)

      for (let i = 0; i < examSize; i++) {
        const order = game.exam.orders[i]
        assert.equal(readyToLock(order, order.initial), false, `readyToLock initial true for ${order.skill}`)
        if (order.skill !== 'read' && order.skill !== 'spell') {
          assert.equal(canReadExam(game), true)
          game = markExamRead(game)
          assert.equal(canReadExam(game), false)
        }
        const items = i === 0 ? wrongFor(order) : solve(order)
        assert.equal(readyToLock(order, items), true, `readyToLock false for ${order.skill}`)
        game = submitTest({ ...game, exam: { ...game.exam, items } }, i, day)
      }
      const saved = currentTest(game)
      assert.ok(saved)
      assert.equal(score(saved.answers), examSize - 1)
      assert.ok(saved.answers[0].review?.lesson)
    }
  }
})

test('companions evolve to Tier 2 via clean practice and chapter golden trophies unlock without altering catalog or wallet', () => {
  const catalogBefore = catalog.reduce((s, item) => s + item.price, 0)
  let game = gameAtLevel(7, '2026-10-01')
  // Level 7 means Level 6 (Star parade) is completed -> trophy-lantern unlocked!
  assert.deepEqual(unlockedTrophies(game).map(t => t.id), ['trophy-lantern'])
  const walletBefore = wallet(game)

  // Locked trophy (Level 12) cannot be placed yet.
  assert.equal(place(game, 'trophy-honey', fit(50, 50, 18)), game)

  // Unlocked trophy can be placed and put away for free without changing wallet.
  game = place(game, 'trophy-lantern', fit(50, 50, 18))
  assert.ok(game.market.layout['trophy-lantern'])
  assert.deepEqual(wallet(game), walletBefore)
  game = putAway(game, 'trophy-lantern')
  assert.equal(game.market.layout['trophy-lantern'], undefined)

  // All 3 trophies unlock after Level 18 is finished (progressLevel 19).
  assert.equal(unlockedTrophies(gameAtLevel(19)).length, trophies.length)
  assert.equal(catalog.reduce((s, item) => s + item.price, 0), catalogBefore)

  // Companion evolution: Bamboo (panda) evolves to Tier 2 after 5 clean balance orders.
  game = {
    ...game,
    market: { ...game.market, paid: { ...game.market.paid, panda: 22 } },
    results: [...game.results, ...copies(4, { skill: 'balance', clean: true })],
  }
  assert.equal(companionProgress(game, 'panda').rank, 1)
  assert.equal(activeBuddyFor(game, 'balance'), null)

  game = { ...game, results: [...game.results, { skill: 'balance', clean: true }] }
  assert.equal(companionProgress(game, 'panda').rank, 2)
  assert.equal(activeBuddyFor(game, 'balance')?.title, 'Scale Master')
})
