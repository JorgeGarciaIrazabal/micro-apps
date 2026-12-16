import { journey, recipeOrder, updateJourney } from './recipes.js'
import { localDay, makeOrder, practiceSize, total, roundSize } from './data.js'

export const storageKey = 'pips-market-v1'

export function startOrder(game, index) {
  const trip = game.trip ?? journey(game.results, index)
  const base = makeOrder(game.day, index, game.results, game.mode)
  const order = recipeOrder(index, base, trip, game.mode)
  return { ...game, trip, index, order, items: order.initial, undo: [], step: 'play', tries: 0, helped: false, equationClean: null }
}

export function choosingEquation(game) {
  return game.order.equation && game.equationClean == null
}

export function matchEquation(game) {
  if (!choosingEquation(game) || game.items[0] !== game.order.equation.answer) return game
  return { ...game, equationClean: !game.tries && !game.helped, undo: [], items: game.order.initial }
}

export function changeMode(game, mode) {
  const updated = { ...game, mode }
  const untouched = game.step === 'play' && !game.tries && !game.helped && !game.undo.length && game.equationClean == null
  return untouched ? startOrder(updated, game.index) : updated
}

export function newDay(previous, day = localDay()) {
  return startOrder({
    day, results: previous?.results ?? [], sound: previous?.sound ?? true,
    mode: previous?.mode ?? 'Stretch',
    read: previous?.read ?? false, pin: previous?.pin ?? null,
  }, 0)
}

export function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved?.order && Array.isArray(saved.results)) {
      if (saved.day !== localDay()) return newDay(saved)
      if (!saved.trip) {
        saved.trip = journey(saved.results, saved.index + (saved.step === 'play' ? 0 : 1))
        return changeMode(saved, saved.mode ?? 'Stretch')
      }
      return saved
    }
  } catch { /* Storage may be unavailable in private windows. */ }
  return newDay()
}

export function complete(game) {
  if (choosingEquation(game)) return game
  const { order, day, index, tries, helped } = game
  const result = {
    dish: order.dish, day, skill: order.skill, level: order.level, clean: !tries && !helped, equationClean: game.equationClean,
    test: index >= practiceSize && index < total,
    reward: index + 1 >= total && (index + 1) % roundSize === 0,
  }
  return { ...game, trip:updateJourney(game.trip, order, index, game.items), step: 'solved', results: [...game.results, result] }
}

export function advance(game, recipe) {
  const next = game.index + 1
  if (game.step === 'solved' && next % roundSize === 0) {
    return { ...game, step: next >= total ? 'reward' : 'break' }
  }
  if (game.step === 'reward' || next === 5) {
    return startOrder({...game, trip:journey(game.results, next, recipe ?? (next === 5 ? game.trip.recipe : undefined))}, next)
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
