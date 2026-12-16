import { localDay, makeOrder, practiceSize, total, roundSize } from './data.js'

export const storageKey = 'pips-market-v1'

export function startOrder(game, index) {
  const order = makeOrder(game.day, index, game.results)
  return { ...game, index, order, items: order.initial, undo: [], step: 'play', tries: 0, helped: false }
}

export function newDay(previous, day = localDay()) {
  return startOrder({
    day, results: previous?.results ?? [], sound: previous?.sound ?? true,
    read: previous?.read ?? false, pin: previous?.pin ?? null,
  }, 0)
}

export function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved?.order && Array.isArray(saved.results)) {
      return saved.day === localDay() ? saved : newDay(saved)
    }
  } catch { /* Storage may be unavailable in private windows. */ }
  return newDay()
}

export function complete(game) {
  const { order, day, index, tries, helped } = game
  const result = {
    day, skill: order.skill, level: order.level, clean: !tries && !helped,
    test: index >= practiceSize && index < total,
    reward: index + 1 >= total && (index + 1) % roundSize === 0,
  }
  return { ...game, step: 'solved', results: [...game.results, result] }
}

export function advance(game) {
  const next = game.index + 1
  if (game.step === 'solved' && next % roundSize === 0) {
    return { ...game, step: next >= total ? 'reward' : 'break' }
  }
  return startOrder(game, next)
}

let context
export function chime(notes) {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') context.resume()
    notes.forEach((pitch, i) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.connect(gain).connect(context.destination)
      const time = context.currentTime + i * 0.105
      oscillator.frequency.value = pitch
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(0.09, time + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32)
      oscillator.start(time)
      oscillator.stop(time + 0.33)
    })
  } catch { /* Audio is optional. */ }
}

export function speak(text, onError, onStart) {
  if (!window.speechSynthesis) return onError()
  speechSynthesis.cancel()
  const voice = new SpeechSynthesisUtterance(text)
  voice.lang = 'en-US'
  voice.rate = 0.85
  if (onStart) voice.onstart = onStart
  voice.onerror = e => {
    if (!['canceled', 'interrupted'].includes(e.error)) onError()
  }
  speechSynthesis.speak(voice)
}
