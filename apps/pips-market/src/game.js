import { progressLevel, storyLevel } from './adventure.js'
import { journey, recipeOrder, updateJourney } from './recipes.js'
import { newMarket } from './market.js'
import { localDay, makeOrder } from './data.js'
import { dailyTotal, total, roundSize, runId } from './schedule.js'

export const storageKey = 'pips-market-v1'

export function startOrder(game, index) {
  const trip = game.trip ?? journey(game.results, index)
  const goal = dailyTotal(game)
  const story = storyLevel(game)
  const base = makeOrder(game.day, index, game.results, game.mode, goal, runId(game), story, game.tests)
  const order = recipeOrder(index, base, trip, game.mode, story, goal)
  return { ...game, trip, index, order, items: order.initial, undo: [], step: 'play', tries: 0, helped: false, equationClean: null, heard: false }
}

export function canReadOrder(game) {
  if (game.step === 'play' && game.order?.skill === 'spell') return true
  return !game.heard
}

export function markOrderRead(game) {
  if (game.step === 'play' && game.order?.skill === 'spell') return game
  return game.heard ? game : { ...game, heard: true }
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
  const { heardLetter: _, ...prevMarket } = previous?.market ?? newMarket()
  return startOrder({
    tests: previous?.tests ?? {},
    day, dailyTotal: total, results: previous?.results ?? [], sound: previous?.sound ?? true,
    market: { ...prevMarket, today:0 },
    mode: previous?.mode ?? 'Stretch',
    read: previous?.read ?? false, pin: previous?.pin ?? null,
  }, 0)
}

export function resetProgress(game, day = localDay()) {
  return newDay({ mode: game?.mode, sound: game?.sound, read: game?.read }, day)
}

export function replayLevel(game, level = 1) {
  const next = {
    tests: game.tests ?? {},
    day: game.day,
    dailyTotal: total,
    run: runId(game) + 1,
    results: game.results ?? [],
    sound: game.sound ?? true,
    market: game.market ?? newMarket(),
    mode: game.mode ?? 'Stretch',
    read: game.read ?? false,
    pin: game.pin ?? null,
  }
  if (level != null) next.replayLevel = level
  return startOrder(next, 0)
}

export function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved?.order && Array.isArray(saved.results)) {
      if (saved.day !== localDay()) return newDay(saved)
      if (saved.dailyTotal == null && saved.index < roundSize) saved.dailyTotal = total
      saved.market ??= newMarket()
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
  if (game.step !== 'play' || choosingEquation(game)) return game
  const { order, day, index, tries, helped } = game
  const goal = dailyTotal(game)
  const run = runId(game)
  const replay = storyLevel(game) < progressLevel(game)
  const result = {
    dish: order.dish, day, skill: order.skill, level: order.level, clean: !tries && !helped, equationClean: game.equationClean,
    test: index >= goal - roundSize && index < goal,
    reward: index + 1 >= goal && (index + 1) % roundSize === 0,
  }
  if (run) result.run = run
  if (replay) result.replay = true
  return { ...game, trip:updateJourney(game.trip, order, index, game.items), step: 'solved', heard: false, results: [...game.results, result] }
}

export function advance(game, recipe) {
  const next = game.index + 1
  if (game.step === 'solved' && next % roundSize === 0) {
    return { ...game, step: next >= dailyTotal(game) ? 'reward' : 'break', heard: false }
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
