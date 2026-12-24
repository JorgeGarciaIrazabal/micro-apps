import clips from './narration.json' with { type: 'json' }

export function spokenPrompt(order) {
  if (order.passage) return order.passage + ' ' + order.prompt
  if (order.instructions) return order.prompt + ' ' + order.instructions
  return order.word ? `Spell the word ${order.word}. ${order.word}.` : order.prompt
}

let player
let loaded
let session = 0
let pending
let startTimer

function load(line) {
  // Keep a single media element so play() still runs in the tap handler on iOS.
  player ??= new window.Audio()
  if (loaded !== line || player.error) {
    // A preload failure must never trigger an old playback callback.
    player.onplaying = player.onerror = player.onended = null
    loaded = line
    player.preload = 'auto'
    player.src = (import.meta.env?.BASE_URL ?? '/') + 'voice/' + clips[line] + '.mp3'
  }
}

export function prepareVoice(text) {
  pending = null
  if (!text) return
  const [line] = narration(text)
  if (!Object.hasOwn(clips, line) || !window.Audio) {
    // Start voice discovery before the first generated prompt.
    window.speechSynthesis?.getVoices()
    return
  }
  if (window.navigator.connection?.saveData) return
  // Never replace a clip in mid-sentence, including automatic praise.
  if (player && !player.paused) pending = line
  else load(line)
}

export function stopReading() {
  session++
  clearTimeout(startTimer)
  pending = null
  if (player) {
    player.onplaying = player.onerror = player.onended = null
    player.pause()
  }
  window.speechSynthesis?.cancel()
}

// Match complete recordings first. Separate follow-up questions and hints
// at sentence boundaries so the story can still play in Pip's voice.
export function narration(text) {
  const pieces = []
  let rest = text.trim()
  while (rest) {
    const line = Object.hasOwn(clips, rest) ? rest :
      Object.keys(clips).find(key => rest.startsWith(key + ' '))
    if (!line) {
      pieces.push(rest)
      break
    }
    pieces.push(line)
    rest = rest.slice(line.length).trim()
  }
  return pieces
}

export function speak(text, onError, onStart) {
  stopReading()
  const id = session
  const queue = narration(text)
  function started() {
    if (id !== session) return
    clearTimeout(startTimer)
    onStart?.()
    onStart = null
  }

  function next() {
    if (id !== session) return
    clearTimeout(startTimer)
    if (!queue.length) {
      if (pending) load(pending)
      pending = null
      return
    }
    const line = queue.shift()
    let fallbackUsed = false
    function fallback() {
      if (id !== session || fallbackUsed) return
      fallbackUsed = true
      clearTimeout(startTimer)
      const synth = window.speechSynthesis
      if (!synth) return onError()
      const spoken = line
        .replaceAll('−', ' minus ')
        .replaceAll('+', ' plus ')
        .replaceAll('×', ' times ')
        .replaceAll('=', ' equals ')
        .replace(/\b1\/2\b/g, 'one half')
        .replace(/\b1\/3\b/g, 'one third')
        .replace(/\b2\/3\b/g, 'two thirds')
        .replace(/\b1\/4\b/g, 'one quarter')
        .replace(/\b3\/4\b/g, 'three quarters')
        .replace(/\b1\/6\b/g, 'one sixth')
        .replace(/\b5\/6\b/g, 'five sixths')
        .replace(/\b1\/8\b/g, 'one eighth')
        .replace(/\b3\/8\b/g, 'three eighths')
        .replace(/\b5\/8\b/g, 'five eighths')
        .replace(/\b7\/8\b/g, 'seven eighths')
      const voice = new window.SpeechSynthesisUtterance(spoken)
      voice.lang = 'en-US'
      const english = synth.getVoices().filter(v => /^en[-_]/i.test(v.lang))
      const local = english.filter(v => v.localService)
      const pool = local.length ? local : english
      const preferred = pool.find(v => /natural|premium|enhanced|google us english/i.test(v.name))
      if (pool.length) voice.voice = preferred ?? pool.find(v => v.default) ?? pool[0]
      voice.rate = 0.96
      voice.onstart = started
      voice.onend = next
      voice.onerror = e => {
        if (id === session && !['canceled', 'interrupted'].includes(e.error)) onError()
      }
      synth.speak(voice)
    }

    if (!Object.hasOwn(clips, line) || !window.Audio) return fallback()
    if (loaded === line && player?.error && window.speechSynthesis) {
      loaded = null
      return fallback()
    }
    load(line)
    if (player.currentTime) player.currentTime = 0
    player.onplaying = started
    player.onended = next
    player.onerror = fallback
    // A stalled connection can take much longer to report a media error.
    // Switch only when the device has an English voice that works offline.
    startTimer = setTimeout(() => {
      if (id !== session || !window.speechSynthesis?.getVoices().some(v => v.localService && /^en[-_]/i.test(v.lang))) return
      player.onplaying = player.onerror = player.onended = null
      player.pause()
      fallback()
    }, 2500)
    player.play().catch(fallback)
  }
  next()
}
