import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, complete, loadGame, matchEquation, newDay, storageKey } from '../src/game.js'
import { localDay } from '../src/data.js'
import {
  canReadLetter, catalog, deliver, fit, hatched, letterFor, mailLimit, mailStars, markLetterRead, owned, place, putAway, wallet,
} from '../src/market.js'

test('older saves get credit for prior orders without losing the in-progress game', () => {
  const old = newDay(null,localDay())
  delete old.market
  old.results = Array(17).fill({clean:true, skill:'pack'})
  old.items = [old.order.equation.answer]
  const before = globalThis.localStorage
  try {
    globalThis.localStorage = { getItem: key => key === storageKey ? JSON.stringify(old) : null }
    const restored = loadGame()
    assert.deepEqual(restored.items, old.items)
    assert.deepEqual(wallet(restored), { earned:17, available:17 })
    const solved = complete(matchEquation(restored))
    assert.equal(wallet(complete(solved)).earned, 18)
    assert.equal(wallet(advance(solved)).available,18)
  } finally {
    if (before) globalThis.localStorage = before
    else delete globalThis.localStorage
  }
})

test('stars buy each piece once, even if resized, put away or restored on another day', () => {
  const start = newDay()
  const cost = catalog.reduce((sum,item) => sum+item.price,0)
  const spot = fit(18,72,16)
  assert.equal(place(start,'dragon',spot),start)
  let game = {...start, results:Array(cost).fill({})}
  for (const item of catalog) {
    const before = wallet(game).available
    game = place(game,item.id,spot)
    assert.ok(owned(game.market,item))
    game = place(game,item.id,fit(55,40,20))
    game = putAway(game,item.id)
    assert.equal(game.market.layout[item.id],undefined)
    game = place(game,item.id,spot)
    assert.equal(wallet(game).available,before-item.price)
  }
  const restored = newDay(JSON.parse(JSON.stringify(game)), '2027-01-01')
  assert.deepEqual(restored.market.layout,game.market.layout)
  assert.deepEqual(wallet(restored), {earned:cost,available:0})
})

test('goals survive days and clear when purchased, with no deductions for moving items', () => {
  let game = newDay()
  game.market.wish = 'kitten'
  game.results = Array(12).fill({})
  game = newDay(game)
  assert.equal(game.market.wish,'kitten')
  game = place(game,'kitten',fit(-10,100,35))
  assert.deepEqual(game.market.layout.kitten,{x:12.5,y:75,size:25})
  assert.equal(game.market.wish,null)
  assert.equal(wallet(game).available,0)
})

test('the egg can hatch across days without altering daily orders or scores', () => {
  let game = newDay(null, '2026-11-28')
  for (let i = 0; i < 3; i++) {
    game = newDay(game, localDay(new Date(2026,10,28+i)))
    const letter = letterFor(game)
    assert.equal(deliver(game,letter.key,'incorrect'),game)
    game = deliver(game,letter.key,letter.answer)
    assert.equal(deliver(game,letter.key,letter.answer),game)
    assert.equal(game.market.today,1)
    assert.equal(hatched(game.market),i === 2)
    assert.equal(game.results.length,0)
    assert.equal(game.index,0)
  }
  assert.equal(wallet(game).earned,3*mailStars)
})

test('Star Mail has three unique choices, pays once per letter and stops at three each day', () => {
  for (const mode of ['Stretch','Practice','Expert']) {
    let game = {...newDay(),mode}
    for (let d=0;d<60;d++) {
      game = newDay(game,localDay(new Date(2026,11,1+d)))
      for (let i=0;i<mailLimit;i++) {
        const letter = letterFor(game)
        assert.equal(new Set(letter.choices).size,3)
        assert.ok(letter.choices.includes(letter.answer))
        const saved = deliver(game,letter.key,letter.answer)
        assert.equal(wallet(saved).available,wallet(game).available+mailStars)
        game = saved
      }
      assert.equal(letterFor(game),null)
      assert.equal(deliver(game,'stale','wrong'),game)
    }
  }
})

test('Star Mail letters can only be read aloud once per letter and reset on delivery or a new day', () => {
  let game = newDay(null, '2026-12-01')
  const first = letterFor(game)
  assert.equal(canReadLetter(game, first), true)

  game = markLetterRead(game, first.key)
  assert.equal(canReadLetter(game, first), false)
  assert.equal(markLetterRead(game, first.key), game)
  assert.equal(canReadLetter(JSON.parse(JSON.stringify(game)), first), false)

  // Delivering advances to the next letter and clears heardLetter.
  game = deliver(game, first.key, first.answer)
  assert.equal(game.market.heardLetter, undefined)
  const second = letterFor(game)
  assert.equal(canReadLetter(game, second), true)

  // Marking read on the second letter then rolling over to a new day clears heardLetter.
  game = markLetterRead(game, second.key)
  assert.equal(canReadLetter(game, second), false)
  const tomorrow = newDay(game, '2026-12-02')
  assert.equal(tomorrow.market.heardLetter, undefined)
  assert.equal(canReadLetter(tomorrow), true)
})
