// 6 handcrafted showcase arcade mini-games — each with a clear 35–55s win goal.
// Meteor Slingshot is unlocked from day 1; each of the first 5 worlds unlocks another game on Step 1!

export const ARCADE_GAMES = [
  {
    id: 'sling',
    kind: 'sling',
    emoji: '☄️',
    color: '#ffbb85',
    unlockPlanet: null,
    name: { en: 'Meteor Slingshot', es: 'Tirachinas Meteoro' },
    cue: { en: 'Drag anywhere & launch! Tap mid-air for power!', es: '¡Arrastra y lanza! ¡Toca en el aire para el poder!' },
    goal: { en: 'Topple 3 alien towers', es: 'Derriba 3 torres alienígenas' },
  },
  {
    id: 'breakout',
    kind: 'breakout',
    emoji: '🧱',
    color: '#d9a2ff',
    unlockPlanet: 'crystal',
    name: { en: 'Crystal Smash', es: 'Rompecristales' },
    cue: { en: 'Slide to bounce & smash every crystal!', es: '¡Desliza para rebotar y romper todo!' },
    goal: { en: 'Clear 2 crystal shapes', es: 'Limpia 2 figuras de cristal' },
  },
  {
    id: 'jumper',
    kind: 'jumper',
    emoji: '🐸',
    color: '#8cf0a5',
    unlockPlanet: 'reef',
    name: { en: 'Cloud Hopper', es: 'Saltanubes' },
    cue: { en: 'Slide left & right — wrap across the edges!', es: '¡Desliza de lado a lado y cruza los bordes!' },
    goal: { en: 'Climb 1,000m to space', es: 'Sube 1.000 m al espacio' },
  },
  {
    id: 'runner',
    kind: 'runner',
    emoji: '🦊',
    color: '#ffd38a',
    unlockPlanet: 'hive',
    name: { en: 'Moon Dash', es: 'Carrera Lunar' },
    cue: { en: 'Tap to jump! Double-tap & stomp mushrooms!', es: '¡Toca para saltar! ¡Doble salto y pisa setas!' },
    goal: { en: 'Reach the rocket pad', es: 'Llega a la pista cohete' },
  },
  {
    id: 'blaster',
    kind: 'blaster',
    emoji: '🚀',
    color: '#77e5ff',
    unlockPlanet: 'yard',
    name: { en: 'Star Defender', es: 'Defensor Estelar' },
    cue: { en: 'Drag to dodge & auto-blast the giant boss!', es: '¡Arrastra para esquivar y vencer al jefe!' },
    goal: { en: 'Defeat the Mothership', es: 'Vence a la Nave Madre' },
  },
  {
    id: 'snake',
    kind: 'snake',
    emoji: '🐍',
    color: '#79f2bd',
    unlockPlanet: 'volcano',
    name: { en: 'Stardust Snake', es: 'Serpiente Estelar' },
    cue: { en: 'Swipe or use arrows to eat 15 berries!', es: '¡Desliza o usa flechas y come 15 bayas!' },
    goal: { en: 'Eat 15 berries & warp!', es: '¡Come 15 bayas y cruza el portal!' },
  },
]

export function isGameUnlocked(game, stepBest = {}, legacyBest = {}) {
  if (!game.unlockPlanet) return true
  return (stepBest[`${game.unlockPlanet}:1`] || 0) > 0 || (legacyBest[game.unlockPlanet] || 0) > 0
}

export function unlockedGames(stepBest = {}, legacyBest = {}) {
  return ARCADE_GAMES.filter((g) => isGameUnlocked(g, stepBest, legacyBest))
}

export function gameById(id) {
  return ARCADE_GAMES.find((g) => g.id === id) || ARCADE_GAMES[0]
}

export function rewardChoices(planet, stepBest = {}, legacyBest = {}) {
  const open = unlockedGames(stepBest, legacyBest)
  const featured = planet?.unlocksGame ? gameById(planet.unlocksGame) : null
  const primary = featured && open.some((g) => g.id === featured.id) ? featured : open.at(-1) || ARCADE_GAMES[0]
  const others = open.filter((g) => g.id !== primary.id)
  if (!others.length) return [primary]
  const secondary = others[Math.floor(Math.random() * others.length)]
  return [primary, secondary]
}
