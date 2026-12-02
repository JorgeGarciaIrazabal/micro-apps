// 6 handcrafted showcase arcade mini-games — each with a clear 35–55s win goal.

export const ARCADE_GAMES = [
  {
    id: 'sling',
    kind: 'sling',
    emoji: '☄️',
    color: '#ffbb85',
    unlockPlanet: null, // Unlocked right away so kids can try the Arcade on day 1!
    name: { en: 'Meteor Slingshot', es: 'Tirachinas Meteoro' },
    cue: { en: 'Drag anywhere & launch! Tap mid-air for power!', es: '¡Arrastra y lanza! ¡Toca en el aire para el poder!' },
    goal: { en: 'Topple 3 alien towers', es: 'Derriba 3 torres alienígenas' },
  },
  {
    id: 'breakout',
    kind: 'breakout',
    emoji: '🧱',
    color: '#d9a2ff',
    unlockPlanet: 'sprout',
    name: { en: 'Crystal Smash', es: 'Rompecristales' },
    cue: { en: 'Slide to bounce & smash every crystal!', es: '¡Desliza para rebotar y romper todo!' },
    goal: { en: 'Clear 2 crystal shapes', es: 'Limpia 2 figuras de cristal' },
  },
  {
    id: 'jumper',
    kind: 'jumper',
    emoji: '🐸',
    color: '#8cf0a5',
    unlockPlanet: 'crystal',
    name: { en: 'Cloud Hopper', es: 'Saltanubes' },
    cue: { en: 'Slide left & right — wrap across the edges!', es: '¡Desliza de lado a lado y cruza los bordes!' },
    goal: { en: 'Climb 1,000m to space', es: 'Sube 1.000 m al espacio' },
  },
  {
    id: 'runner',
    kind: 'runner',
    emoji: '🦊',
    color: '#ffd38a',
    unlockPlanet: 'reef',
    name: { en: 'Moon Dash', es: 'Carrera Lunar' },
    cue: { en: 'Tap to jump! Double-tap & stomp mushrooms!', es: '¡Toca para saltar! ¡Doble salto y pisa setas!' },
    goal: { en: 'Reach the rocket pad', es: 'Llega a la pista cohete' },
  },
  {
    id: 'blaster',
    kind: 'blaster',
    emoji: '🚀',
    color: '#77e5ff',
    unlockPlanet: 'hive',
    name: { en: 'Star Defender', es: 'Defensor Estelar' },
    cue: { en: 'Drag to dodge & auto-blast the giant boss!', es: '¡Arrastra para esquivar y vencer al jefe!' },
    goal: { en: 'Defeat the Mothership', es: 'Vence a la Nave Madre' },
  },
  {
    id: 'snake',
    kind: 'snake',
    emoji: '🐍',
    color: '#79f2bd',
    unlockPlanet: 'yard',
    name: { en: 'Stardust Snake', es: 'Serpiente Estelar' },
    cue: { en: 'Swipe or use arrows to eat 15 berries!', es: '¡Desliza o usa flechas y come 15 bayas!' },
    goal: { en: 'Eat 15 berries & warp!', es: '¡Come 15 bayas y cruza el portal!' },
  },
]

export function isGameUnlocked(game, best = {}) {
  return !game.unlockPlanet || (best[game.unlockPlanet] || 0) > 0
}

export function unlockedGames(best = {}) {
  return ARCADE_GAMES.filter((g) => isGameUnlocked(g, best))
}

export function gameById(id) {
  return ARCADE_GAMES.find((g) => g.id === id) || ARCADE_GAMES[0]
}

// Pick up to 2 exciting reward choices after finishing a planet.
export function rewardChoices(planet, best = {}) {
  const open = unlockedGames(best)
  const featured = planet?.unlocksGame ? gameById(planet.unlocksGame) : null
  const primary = featured && open.some((g) => g.id === featured.id) ? featured : open.at(-1) || ARCADE_GAMES[0]
  const others = open.filter((g) => g.id !== primary.id)
  if (!others.length) return [primary]
  const secondary = others[Math.floor(Math.random() * others.length)]
  return [primary, secondary]
}
