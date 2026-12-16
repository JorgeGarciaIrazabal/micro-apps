import test from 'node:test'
import assert from 'node:assert/strict'
import { check, makeOrder, levelFor, skills, total, practiceSize, localDay } from '../src/data.js'
import { newDay, complete, advance } from '../src/game.js'
import { spelling, wordOrder, picture } from '../src/words.js'

const copies = (n, item) => Array(n).fill(item)

function solve(o) {
  switch (o.skill) {
    case 'pack': return o.target ? [...copies(o.target - 1, o.x), o.y] : [...copies(o.n, o.x), ...copies(o.m, o.y)]
    case 'share': return Array.from({length: o.target - o.reserve}, (_, i) => i % o.plates)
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

test('daily orders have reachable solutions at all four levels', () => {
  for (const wins of [0, 2, 3, 6]) {
    const history = Object.keys(skills).flatMap(skill => copies(wins || 2, {skill, clean:wins > 0}))
    for (let day = 1; day <= 31; day++) {
      for (let i = 0; i < total; i++) {
        const order = makeOrder(localDay(new Date(2026, 0, day)), i, history)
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
  for (let i=0; i<25; i++) {
    game = complete({...game, tries: i===15 ? 1 : 0, helped: i===19})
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
  assert.ok(test.some(row => row.skill === 'read'))
  assert.ok(test.some(row => row.skill === 'spell'))
  assert.deepEqual([...new Set(game.results.slice(0, practiceSize).map(row => row.skill))].sort(), Object.keys(skills).sort())
  assert.equal(test.filter(row => row.clean).length, 3)
  assert.equal(game.results.filter(row => row.reward).length, 2)
  const morning = newDay(game, '2026-03-01')
  assert.equal(morning.index, 0)
  assert.equal(morning.results.length, 25)
  assert.equal(morning.step, 'play')
  assert.equal(morning.tries, 0)
})

test('levels respond to recent independent solves in each skill', () => {
  const rows = copies(6, {skill:'pay',clean:true})
  assert.equal(levelFor(rows, 'pack'), 2)
  assert.equal(levelFor(rows, 'read'), 1)
  assert.equal(levelFor(rows, 'pay'), 4)
  assert.equal(levelFor([...rows, ...copies(2,{skill:'pay',clean:false})], 'pay'), 3)
  assert.equal(levelFor([...rows, ...copies(4,{skill:'pay',clean:false})], 'pay'), 2)
  assert.equal(levelFor([...rows, ...copies(5,{skill:'pay',clean:false})], 'pay'), 1)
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
  for (let level = 1; level <= 4; level++) {
    for (let visit = 0; visit < 8; visit++) {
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
  assert.equal(notes.size, 24)
})
