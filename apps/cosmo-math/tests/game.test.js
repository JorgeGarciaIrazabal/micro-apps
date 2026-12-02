import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANETS, RUN_SIZE, STEPS } from '../src/data.js'
import { makeRun } from '../src/game.js'

function checkOptions(opts, answer) {
  assert.equal(opts.length, 4)
  assert.equal(new Set(opts).size, 4)
  assert.ok(opts.includes(answer))
}

test('all 8 trick worlds × 3 CPA steps (24 missions) generate mathematically exact tricks', () => {
  assert.equal(PLANETS.length, 8)
  assert.equal(STEPS.length, 3)
  assert.equal(new Set(PLANETS.map((p) => p.id)).size, 8)

  for (const planet of PLANETS) {
    assert.ok(planet.trickName?.en && planet.trickName?.es)
    assert.ok(planet.demo?.en?.frames?.length === 3 && planet.demo?.es?.frames?.length === 3)
    assert.ok(planet.pet?.emoji && planet.pet?.name?.en && planet.pet?.name?.es)

    for (const step of STEPS) {
      for (let trial = 0; trial < 40; trial += 1) {
        const run = makeRun(planet, step.num)
        assert.equal(run.length, RUN_SIZE)

        for (const c of run) {
          assert.equal(c.mode, step.mode)
          checkOptions(c.options, c.answer)
          checkOptions(c.step1.options, c.step1.answer)
          checkOptions(c.step2.options, c.step2.answer)

          if (c.trick === 'bridge10') {
            assert.equal(c.a + c.need, 10)
            assert.equal(c.need + c.rest, c.b)
            assert.equal(10 + c.rest, c.answer)
            assert.equal(c.a + c.b, c.answer)
            assert.equal(c.step1.answer, c.need)
            assert.equal(c.step2.answer, c.answer)
          } else if (c.trick === 'drop10') {
            assert.equal(c.a - c.ones, 10)
            assert.equal(c.ones + c.rest, c.b)
            assert.equal(10 - c.rest, c.answer)
            assert.equal(c.a - c.b, c.answer)
          } else if (c.trick === 'doubles') {
            assert.equal(c.base * 2, c.dbl)
            assert.equal(c.dbl + c.extra, c.answer)
            assert.equal(c.a + c.b, c.answer)
          } else if (c.trick === 'peel') {
            if (c.op === '−') {
              assert.ok(c.aOnes >= c.bOnes, 'peel sub should not require regrouping')
              assert.equal(c.a - c.bOnes, c.afterOnes)
              assert.equal(c.afterOnes - c.bTens * 10, c.answer)
              assert.equal(c.a - c.b, c.answer)
            } else {
              assert.ok(c.aOnes + c.bOnes <= 9, 'peel add should not require regrouping')
              assert.equal(c.a + c.bOnes, c.afterOnes)
              assert.equal(c.afterOnes + c.bTens * 10, c.answer)
              assert.equal(c.a + c.b, c.answer)
            }
          } else if (c.trick === 'crack10') {
            assert.ok(c.aOnes < c.bOnes, 'crack10 must require cracking a ten-rod')
            assert.equal(c.crackedTens * 10 + c.crackedOnes, c.a)
            assert.equal(c.step1.answer, c.crackedOnes - c.bOnes)
            assert.equal(c.afterOnes - c.bTens * 10, c.answer)
            assert.equal(c.a - c.b, c.answer)
          } else if (c.trick === 'friendly') {
            assert.equal(c.friendlyB % 10, 0)
            assert.equal(c.b + c.bump, c.friendlyB)
            const expected = c.op === '−' ? c.a - c.b : c.a + c.b
            assert.equal(c.answer, expected)
            assert.equal(c.step2.answer, expected)
          } else if (c.trick === 'arrays') {
            assert.equal(c.rows * c.cols, c.answer)
            assert.equal(c.anchor + c.rest, c.rows)
            assert.equal(c.part1 + c.part2, c.answer)
          } else if (c.trick === 'share') {
            assert.equal(c.ships * c.each, c.total)
            assert.equal(c.answer, c.each)
          }
        }
      }
    }
  }
})
