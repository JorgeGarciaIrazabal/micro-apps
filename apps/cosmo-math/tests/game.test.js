import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANETS, RUN_SIZE } from '../src/data.js'
import { helperLayout, makeChallenge, makeRun } from '../src/game.js'

test('all 6 worlds generate 6 valid tasks within range with distinct options', () => {
  assert.equal(PLANETS.length, 6)
  assert.equal(new Set(PLANETS.map((p) => p.id)).size, 6)
  for (const planet of PLANETS) {
    assert.ok(planet.pet?.emoji && planet.pet?.name?.en && planet.pet?.name?.es)
    for (let n = 0; n < 150; n += 1) {
      const run = makeRun(planet)
      assert.equal(run.length, RUN_SIZE)
      for (const c of run) {
        if (c.type === 'sequence') {
          assert.ok(c.terms.every((v) => v >= 0 && v <= planet.max))
          assert.equal(c.terms[c.hide], c.answer)
        } else if (['choice', 'word'].includes(c.type)) {
          assert.equal(c.answer, c.op === '+' ? c.a + c.b : c.a - c.b)
          assert.ok(c.answer >= 0 && c.answer <= planet.max)
        } else if (c.type === 'groups') {
          assert.equal(c.answer, c.groups * c.size)
          assert.ok(c.groups >= 2 && c.size >= 2)
        } else if (c.type === 'pair') {
          assert.equal(c.tiles.length, 6)
          assert.equal(c.tiles.reduce((s, v) => s + v, 0), c.target * 3)
        }
        if (c.options) {
          assert.equal(new Set(c.options).size, 4)
          assert.ok(c.options.includes(c.answer))
        }
      }
    }
  }
})

test('helper uses ten-frames up to 20 and exact number-line hops above 20', () => {
  const tfAdd = helperLayout({ type: 'choice', op: '+', a: 8, b: 5, answer: 13 })
  assert.equal(tfAdd.kind, 'tenframe')
  assert.equal(tfAdd.cells.length, 13)

  const tfSub = helperLayout({ type: 'choice', op: '−', a: 14, b: 6, answer: 8 })
  assert.equal(tfSub.kind, 'tenframe')
  assert.equal(tfSub.cells.filter((s) => s === 'keep').length, 8)
  assert.equal(tfSub.cells.filter((s) => s === 'gone').length, 6)

  // Missing above 20 uses number-line hops rather than dozens of single dots
  const lineMissing = helperLayout({ type: 'missing', a: 12, b: 45, total: 57, hide: 'b', answer: 45 })
  assert.equal(lineMissing.kind, 'numberline')
  assert.equal(lineMissing.start, 12)
  assert.equal(lineMissing.end, 57)
  assert.equal(lineMissing.hops.reduce((s, h) => s + h.delta, 0), 45)
  assert.equal(lineMissing.hops.at(-1).to, 57)

  const grp = helperLayout(makeChallenge('groups', PLANETS[3]))
  assert.equal(grp.kind, 'groups')
  assert.ok(grp.groups >= 2 && grp.size >= 2)
})
