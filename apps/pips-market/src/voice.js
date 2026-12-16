import clips from './narration.json' with { type: 'json' }

export function spokenPrompt(order) {
  if (order.passage) return order.passage + ' ' + order.prompt
  if (order.instructions) return order.prompt + ' ' + order.instructions
  return order.word ? `Spell the word ${order.word}. ${order.word}.` : order.prompt
}

let player
let session = 0

export function stopReading() {
  session++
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
    onStart?.()
    onStart = null
  }

  function next() {
    if (id !== session || !queue.length) return
    const line = queue.shift()
    let fallbackUsed = false
    function fallback() {
      if (id !== session || fallbackUsed) return
      fallbackUsed = true
      const synth = window.speechSynthesis
      if (!synth) return onError()
      const voice = new SpeechSynthesisUtterance(line.replaceAll('−', ' minus ').replaceAll('+', ' plus ').replaceAll('=', ' equals '))
      voice.lang = 'en-US'
      const english = synth.getVoices().filter(v => /^en[-_]/i.test(v.lang))
      const preferred = english.find(v => /natural|premium|enhanced|google us english/i.test(v.name))
      if (preferred) voice.voice = preferred
      voice.rate = 0.96
      voice.onstart = started
      voice.onend = next
      voice.onerror = e => {
        if (id === session && !['canceled', 'interrupted'].includes(e.error)) onError()
      }
      synth.speak(voice)
    }

    if (!Object.hasOwn(clips, line) || !window.Audio) return fallback()
    // Reuse one media element so follow-up clips can play on mobile.
    player ??= new Audio()
    player.src = import.meta.env.BASE_URL + 'voice/' + clips[line] + '.mp3'
    player.onplaying = started
    player.onended = next
    player.onerror = fallback
    player.play().catch(fallback)
  }
  next()
}
