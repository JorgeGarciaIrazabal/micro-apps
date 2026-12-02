const copy = {
  combo: ['Combo ×{combo}!', '¡Combo ×{combo}!'],
  tower: ['Tower {round} of 3!', '¡Torre {round} de 3!'],
  clear: ['Tower smashed! +{bonus}', '¡Torre derribada! +{bonus}'],
  restack: ['Fresh comets ready!', '¡Cometas nuevos listos!'],
  split: ['Triple comet!', '¡Triple cometa!'],
  dash: ['Comet turbo!', '¡Turbo meteoro!'],
  boom: ['BOOM! Chain reaction!', '¡BOOM! ¡Reacción en cadena!'],
  fire: ['Fireball mode!', '¡Bola de fuego!'],
  multi: ['Multiball frenzy!', '¡Multipelota!'],
  wide: ['Giant paddle!', '¡Pala gigante!'],
  wave2: ['Wave 2 — Alien shape!', '¡Ola 2 — Forma alien!'],
  rocket: ['Rocket boost!', '¡Impulso cohete!'],
  spring: ['Super boing!', '¡Superrebote!'],
  summit: ['Space Station ahead!', '¡Estación espacial arriba!'],
  wings: ['Moon wings!', '¡Alas lunares!'],
  stomp: ['Mushroom bounce!', '¡Rebote seta!'],
  triple: ['Triple laser!', '¡Triple láser!'],
  nova: ['NOVA BLAST!', '¡ONDA NOVA!'],
  bubble: ['Bubble shield!', '¡Escudo burbuja!'],
  boss: ['GIANT MOTHERSHIP!', '¡NAVE MADRE GIGANTE!'],
  bossClear: ['Mothership defeated!', '¡Nave Madre derrotada!'],
  ghost: ['Ghost snake!', '¡Serpiente fantasma!'],
  portalReady: ['Warp portal open! Jump in!', '¡Portal abierto! ¡Entra!'],
  ouch: ['Shield up!', '¡Escudo activo!'],
}

export function flavorText(key, lang, data = {}) {
  let text = copy[key]?.[lang === 'es' ? 1 : 0] || ''
  for (const [name, value] of Object.entries(data)) {
    text = text.replace(`{${name}}`, value)
  }
  return text
}

export const SHOT_INFO = {
  heavy: { en: 'Boulder · Tap to DASH', es: 'Roca · Toca para IMPULSO' },
  split: { en: 'Triple · Tap to SPLIT', es: 'Triple · Toca para DIVIDIR' },
  bomb: { en: 'Bomb · Tap to BOOM', es: 'Bomba · Toca para EXPLOTAR' },
}
