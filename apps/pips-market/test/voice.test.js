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

test('preparing, playing and replaying a recording share one download without interrupting speech', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const { prepareVoice, speak, stopReading } = await import('../src/voice.js')
  const sources = []
  const spoken = []
  let audio, starts = 0
  const local = { lang:'en-US', name:'English', localService:true }
  globalThis.window = {
    navigator:{connection:{saveData:true}},
    Audio:class {
      constructor() { audio = this; this.paused = true }
      set src(url) { sources.push(url) }
      play() { this.paused = false; return Promise.resolve() }
      pause() { this.paused = true }
    },
    SpeechSynthesisUtterance:class {},
    speechSynthesis:{
      getVoices:() => [{lang:'en-US',name:'English Natural',localService:false},local],
      cancel() {},
      speak(utterance) { spoken.push(utterance.voice) },
    },
  }
  try {
    const first = 'How many now?'
    const second = 'Which equation matches the story?'
    prepareVoice(first)
    assert.equal(sources.length,0)
    window.navigator.connection.saveData = false
    prepareVoice(first)
    assert.deepEqual(sources,['/voice/' + clips[first] + '.mp3'])
    assert.equal(audio.paused,true)
    speak(first, assert.fail, () => starts++)
    assert.equal(starts,0)
    audio.onplaying()
    assert.equal(starts,1)
    audio.currentTime = 1
    speak(first, assert.fail)
    assert.equal(audio.currentTime,0)
    prepareVoice(second)
    assert.equal(sources.length,1)
    audio.paused = true
    audio.onended()
    assert.equal(sources[1],'/voice/' + clips[second] + '.mp3')
    assert.equal(audio.onerror,null)
    speak(second, assert.fail)
    assert.equal(sources.length,2)
    const ended = audio.onended
    prepareVoice(first)
    stopReading()
    ended()
    assert.equal(sources.length,2)
    assert.ok(audio.paused)
    speak('An unrecorded sentence.', assert.fail)
    assert.deepEqual(spoken,[local])
    speak(second, assert.fail)
    t.mock.timers.tick(2500)
    assert.ok(audio.paused)
    assert.deepEqual(spoken,[local,local])
    speak(first, assert.fail)
    audio.onplaying()
    t.mock.timers.tick(3000)
    assert.equal(spoken.length,2)
  } finally {
    stopReading()
    delete globalThis.window
  }
})
