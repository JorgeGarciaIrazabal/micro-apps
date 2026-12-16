import test from 'node:test'
import assert from 'node:assert/strict'
import { check, makeOrder, levelFor, skills, total, practiceSize, localDay } from '../src/data.js'
import { newDay, complete, advance } from '../src/game.js'

const copies = (n, item) => Array(n).fill(item)

function solve(o) {
  switch (o.skill) {
    case 'pack': return o.target ? [...copies(o.target - 1, o.x), o.y] : [...copies(o.n, o.x), ...copies(o.m, o.y)]
    case 'share': return Array.from({length: o.target}, (_, i) => i % o.plates)
    case 'finish': return o.initial.length > o.target
      ? o.initial.slice(0, o.target) : [...o.initial, ...copies(o.target - o.initial.length, o.y)]
    case 'pattern': return o.unit.slice(0, 3)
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

test('daily orders have reachable solutions at all three levels', () => {
  for (const wins of [0, 3, 6]) {
    const history = Object.keys(skills).flatMap(skill => copies(wins, {skill, clean:true}))
    for (let day = 1; day <= 31; day++) {
      for (let i = 0; i < total; i++) {
        const order = makeOrder(localDay(new Date(2026, 0, day)), i, history)
        const solution = solve(order)
        assert.ok(check(order, order.initial))
        assert.equal(check(order, solution), '', order.prompt)
        assert.ok(check(order, solution.slice(1)))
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
  assert.deepEqual(test.map(row => row.skill).sort(), Object.keys(skills).sort())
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
  assert.equal(levelFor(rows, 'pack'), 1)
  assert.equal(levelFor(rows, 'pay'), 3)
  assert.equal(levelFor([...rows, ...copies(2,{skill:'pay',clean:false})], 'pay'), 2)
  assert.equal(levelFor([...rows, ...copies(4,{skill:'pay',clean:false})], 'pay'), 1)
})
