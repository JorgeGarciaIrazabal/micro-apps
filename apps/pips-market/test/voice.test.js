import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { narration, spokenPrompt } from '../src/voice.js'
import clips from '../src/narration.json' with { type: 'json' }
import { wordOrder } from '../src/words.js'

test('each narration entry has a local recording', () => {
  for (const file of Object.values(clips)) {
    assert.ok(statSync(new URL('../public/voice/' + file + '.mp3', import.meta.url)).size > 1000)
  }
})

test('all reading and spelling levels have complete recordings', () => {
  for (const skill of ['spell', 'read']) {
    for (let level = 1; level <= 6; level++) {
      for (let visit = 0; visit < 30; visit++) {
        const order = wordOrder({ skill, level }, visit, () => 0)
        const line = spokenPrompt(order)
        assert.ok(clips[line], line)
        assert.ok(clips[order.action])
      }
    }
  }
})

test('keep follow-up questions and unrecorded hints intact', () => {
  const parts = ['How many now?', 'Which equation matches the story?', 'Count the apples again.']
  assert.deepEqual(narration(parts.join(' ')), parts)
  assert.deepEqual(narration('  I have 37 coins.  '), ['I have 37 coins.'])
})
