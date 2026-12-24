import { shuffled } from './words.js'

const faces = ['kitten', 'puppy', 'panda', 'mooncat', 'dragon', 'unicorn', 'bluebird', 'sticker1', 'sticker5', 'sticker8', 'bunny', 'fox']

function randomFrom(seed) {
  let value = Math.imul(seed, 2654435761) >>> 0
  return limit => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return Math.floor((value / 4294967296) * limit)
  }
}

const make10Practice = [
  { a: 1, b: 4, fruit: 'apple', sum: 5 },
  { a: 2, b: 3, fruit: 'pear', sum: 5 },
  { a: 1, b: 9, fruit: 'strawberry', sum: 10 },
  { a: 2, b: 8, fruit: 'apple', sum: 10 },
  { a: 3, b: 7, fruit: 'pear', sum: 10 },
  { a: 4, b: 6, fruit: 'strawberry', sum: 10 },
]

const make10Full = [
  { a: 1, b: 9, fruit: 'apple' },
  { a: 2, b: 8, fruit: 'pear' },
  { a: 3, b: 7, fruit: 'strawberry' },
  { a: 4, b: 6, fruit: 'apple' },
  { a: 5, b: 5, fruit: 'pear' },
  { a: 0, b: 10, fruit: 'strawberry' },
]

const coinPairs = [
  { total: 3, coins: [2, 1] },
  { total: 6, coins: [5, 1] },
  { total: 7, coins: [5, 2] },
  { total: 9, coins: [5, 2, 2] },
  { total: 11, coins: [10, 1] },
  { total: 12, coins: [10, 2] },
  { total: 15, coins: [10, 5] },
  { total: 17, coins: [10, 5, 2] },
]

const factPairs = [
  { expr: '2 × 3', product: 6, rows: 2, cols: 3 },
  { expr: '2 × 4', product: 8, rows: 2, cols: 4 },
  { expr: '3 × 3', product: 9, rows: 3, cols: 3 },
  { expr: '2 × 5', product: 10, rows: 2, cols: 5 },
  { expr: '3 × 4', product: 12, rows: 3, cols: 4 },
  { expr: '3 × 5', product: 15, rows: 3, cols: 5 },
  { expr: '4 × 4', product: 16, rows: 4, cols: 4 },
  { expr: '4 × 5', product: 20, rows: 4, cols: 5 },
]

export function memoryKindFor(level = 1, day = '2026-01-01', run = 0) {
  if (level <= 1) return 'twins'
  const seed = Number(String(day).replaceAll('-', '')) + run * 31 + level * 7
  if (level === 2) return seed % 2 === 0 ? 'make10' : 'twins'
  if (level === 3) return ['coins', 'make10', 'twins'][seed % 3]
  return ['facts', 'coins', 'make10', 'twins'][seed % 4]
}

export function memoryBreakFor(level = 1, mode = 'Stretch', day = '2026-01-01', run = 0, forcedKind = null) {
  const seed = Number(String(day).replaceAll('-', '')) + run * 101 + level * 17
  const rand = randomFrom(seed)
  const kind = forcedKind ?? memoryKindFor(level, day, run)
  const targetPairs = mode === 'Expert' ? 8 : Math.min(8, (mode === 'Practice' ? 4 : 6) + 2 * Math.floor((level - 1) / 2))

  if (kind === 'twins') {
    const picked = shuffled(faces, rand).slice(0, targetPairs)
    const cards = shuffled(
      picked.flatMap((face, idx) => [
        { id: `${face}-a`, pairId: `twin-${idx}`, type: 'art', art: face, label: face },
        { id: `${face}-b`, pairId: `twin-${idx}`, type: 'art', art: face, label: face },
      ]),
      rand,
    )
    return {
      kind,
      title: 'Hide & seek',
      wonTitle: 'All friends found!',
      subtitle: 'Flip two cards to find twins.',
      pairs: picked.length,
      cards,
    }
  }

  if (kind === 'make10') {
    const pool = mode === 'Practice' ? make10Practice.slice(2) : make10Full
    const count = Math.min(targetPairs, pool.length)
    const picked = shuffled(pool, rand).slice(0, count)
    const cards = shuffled(
      picked.flatMap((p, idx) => [
        { id: `m10-${idx}-a`, pairId: `m10-${idx}`, type: 'number', value: p.a, art: p.fruit, label: String(p.a) },
        { id: `m10-${idx}-b`, pairId: `m10-${idx}`, type: 'number', value: p.b, art: p.fruit, label: String(p.b) },
      ]),
      rand,
    )
    return {
      kind,
      title: 'Make 10!',
      wonTitle: 'All tens matched!',
      subtitle: 'Flip two cards that add up to 10.',
      pairs: picked.length,
      cards,
    }
  }

  if (kind === 'coins') {
    const count = Math.min(targetPairs, coinPairs.length)
    const picked = shuffled(coinPairs, rand).slice(0, count)
    const cards = shuffled(
      picked.flatMap((p, idx) => [
        { id: `coin-${idx}-a`, pairId: `coin-${idx}`, type: 'price', value: p.total, label: `${p.total}¢` },
        { id: `coin-${idx}-b`, pairId: `coin-${idx}`, type: 'coins', coins: p.coins, label: p.coins.map(c => `${c}¢`).join(' + ') },
      ]),
      rand,
    )
    return {
      kind,
      title: 'Coin match!',
      wonTitle: 'Every tag matched!',
      subtitle: 'Match each price tag with the coins that equal it.',
      pairs: picked.length,
      cards,
    }
  }

  const count = Math.min(targetPairs, factPairs.length)
  const picked = shuffled(factPairs, rand).slice(0, count)
  const cards = shuffled(
    picked.flatMap((p, idx) => [
      { id: `fact-${idx}-a`, pairId: `fact-${idx}`, type: 'expr', label: p.expr, rows: p.rows, cols: p.cols },
      { id: `fact-${idx}-b`, pairId: `fact-${idx}`, type: 'product', value: p.product, label: String(p.product) },
    ]),
    rand,
  )
  return {
    kind: 'facts',
    title: 'Baking facts!',
    wonTitle: 'Master baker!',
    subtitle: 'Match each baking array with its total.',
    pairs: picked.length,
    cards,
  }
}
