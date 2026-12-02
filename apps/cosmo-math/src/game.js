// Challenge generation & visual scaffolding for Cosmo's Math Odyssey.
// Smooth age-7 progression across 6 distinct worlds.

import { GROUP_THEMES, RUN_SIZE, WORD_PROBLEMS } from './data.js'

export function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]

// ---------------------------------------------------------------------------
// Arithmetic kernels (tuned for age-7 mental strategies)
// ---------------------------------------------------------------------------
function addWithin(max) {
  if (max <= 10) {
    const a = rand(1, 8)
    return { a, b: rand(1, 10 - a), op: '+' }
  }
  // Encourage bridging across 10 (e.g., 8 + 5, 7 + 6)
  if (Math.random() < 0.6) {
    const a = rand(6, 9)
    const minB = Math.max(2, 11 - a)
    const maxB = Math.min(9, max - a)
    return { a, b: rand(minB, Math.max(minB, maxB)), op: '+' }
  }
  const a = rand(4, Math.min(14, max - 3))
  return { a, b: rand(2, Math.min(9, max - a)), op: '+' }
}

function subWithin(max) {
  if (max <= 10) {
    const a = rand(3, 10)
    return { a, b: rand(1, a - 1), op: '−' }
  }
  const a = rand(10, max)
  return { a, b: rand(2, Math.min(a - 1, 11)), op: '−' }
}

// Doubles and near-doubles for Moon Hive (stage 4)
function hiveArithmetic(forceOp) {
  if (forceOp === '−') {
    const half = rand(3, 12)
    return { a: half * 2, b: half, op: '−' }
  }
  const base = rand(3, 12)
  const near = Math.random() < 0.35 ? 1 : 0
  return { a: base, b: base + near, op: '+' }
}

// Place-value friendly tens & ones (no ugly 2-digit regrouping)
function yardAdd() {
  const mode = Math.random()
  if (mode < 0.45) {
    const t1 = rand(1, 6)
    return { a: t1 * 10, b: 10 * rand(1, 9 - t1), op: '+' }
  }
  if (mode < 0.8) {
    return { a: 10 * rand(2, 8), b: rand(1, 9), op: '+' }
  }
  const tens = rand(2, 7)
  const ones = rand(1, 5)
  return { a: tens * 10 + ones, b: rand(1, 9 - ones), op: '+' }
}

function yardSub() {
  const mode = Math.random()
  if (mode < 0.45) {
    const tens = rand(3, 9)
    return { a: tens * 10, b: 10 * rand(1, tens - 1), op: '−' }
  }
  if (mode < 0.8) {
    const ones = rand(2, 9)
    return { a: 10 * rand(2, 8) + ones, b: rand(1, ones), op: '−' }
  }
  const tens = rand(3, 9)
  const ones = rand(1, 9)
  return { a: tens * 10 + ones, b: 10 * rand(1, tens - 1), op: '−' }
}

// Stage 6 (Star Citadel): friendly two-digit mental math (add/sub multiples of 10 or single-digit bridges)
function citadelArithmetic(forceOp) {
  const op = forceOp || (Math.random() < 0.5 ? '+' : '−')
  if (Math.random() < 0.5) return op === '+' ? yardAdd() : yardSub()
  if (op === '+') {
    const a = rand(14, 82)
    const b = Math.random() < 0.5 ? 10 * rand(1, Math.floor((99 - a) / 10)) : rand(3, Math.min(9, 100 - a))
    return { a, b, op: '+' }
  }
  const a = rand(22, 96)
  const b = Math.random() < 0.5 ? 10 * rand(1, Math.floor((a - 10) / 10)) : rand(3, 9)
  return { a, b, op: '−' }
}

function arithmetic(planet, forceOp) {
  const stage = planet.stage
  const op =
    forceOp ||
    (stage === 3
      ? Math.random() < 0.72
        ? '−'
        : '+'
      : stage === 2
        ? Math.random() < 0.78
          ? '+'
          : '−'
        : Math.random() < 0.5
          ? '+'
          : '−')

  if (stage === 1) return op === '+' ? addWithin(10) : subWithin(10)
  if (stage === 2 || stage === 3) return op === '+' ? addWithin(20) : subWithin(20)
  if (stage === 4) return hiveArithmetic(forceOp)
  if (stage === 5) return op === '+' ? yardAdd() : yardSub()
  return citadelArithmetic(forceOp)
}

function optionsFor(answer, extra = [], maxCap = 120) {
  const out = [answer]
  const candidates = shuffle([
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + 10,
    answer - 10,
    answer + 3,
    ...extra,
  ])
  for (const candidate of candidates) {
    if (out.length >= 4) break
    if (candidate < 0 || candidate > maxCap) continue
    if (out.includes(candidate)) continue
    out.push(candidate)
  }
  let filler = answer + 4
  while (out.length < 4) {
    if (!out.includes(filler)) out.push(filler)
    filler += 1
  }
  return shuffle(out)
}

// ---------------------------------------------------------------------------
// Challenge builders
// ---------------------------------------------------------------------------
function makeChoice(planet) {
  const { a, b, op } = arithmetic(planet)
  const answer = op === '+' ? a + b : a - b
  return {
    id: `choice:${a}${op}${b}`,
    type: 'choice',
    a,
    b,
    op,
    answer,
    options: optionsFor(answer, [op === '+' ? Math.abs(a - b) : a + b]),
  }
}

function makeMissing(planet) {
  const { a, b } = arithmetic(planet, '+')
  const total = a + b
  const hideA = a <= 10 && Math.random() < 0.35
  const answer = hideA ? a : b
  return {
    id: `missing:${a}+${b}:${hideA ? 'a' : 'b'}`,
    type: 'missing',
    a,
    b,
    total,
    hide: hideA ? 'a' : 'b',
    answer,
    op: '+',
    options: optionsFor(answer, [total, Math.abs(total - answer) + 1]),
  }
}

function makeGroups(planet) {
  const sizes = planet.stage >= 6 ? [2, 3, 4, 5, 10] : [2, 3, 4, 5]
  const size = pick(sizes)
  const maxGroups = size === 10 ? 6 : size === 5 ? 5 : 4
  const groups = rand(2, maxGroups)
  const answer = groups * size
  const theme = pick(GROUP_THEMES)
  return {
    id: `groups:${groups}x${size}:${theme.emoji}`,
    type: 'groups',
    groups,
    size,
    emoji: theme.emoji,
    answer,
    options: optionsFor(answer, [answer + size, Math.max(1, answer - size), groups + size]),
  }
}

function wrapValue(value, planet) {
  if (planet.stage >= 5 && value >= 10) {
    const ones = value % 10
    if (ones > 0) return { a: value - ones, op: '+', b: ones }
    const part = 10 * rand(1, Math.max(1, value / 10 - 1))
    return { a: part, op: '+', b: value - part }
  }
  if (value >= 2 && Math.random() < 0.58) {
    const a = rand(1, value - 1)
    return { a, op: '+', b: value - a }
  }
  const b = rand(1, Math.min(9, Math.max(1, planet.max - value)))
  return { a: value + b, op: '−', b }
}

function makeCompare(planet) {
  const max = planet.stage === 1 ? 10 : planet.stage <= 3 ? 20 : planet.stage === 4 ? 26 : planet.max
  const equal = Math.random() < 0.3
  const lv = rand(4, max)
  let rv = lv
  if (!equal) {
    let guard = 0
    while (rv === lv && guard < 30) {
      rv = rand(4, max)
      guard += 1
    }
    if (rv === lv) rv = lv === max ? max - 1 : lv + 1
  }
  const left = wrapValue(lv, planet)
  const right = wrapValue(rv, planet)
  return {
    id: `compare:${left.a}${left.op}${left.b}|${right.a}${right.op}${right.b}`,
    type: 'compare',
    left,
    right,
    leftValue: lv,
    rightValue: rv,
    answer: lv < rv ? '<' : lv > rv ? '>' : '=',
  }
}

function makeSequence(planet) {
  const step = pick(planet.steps)
  const maxStart = Math.max(0, Math.floor((planet.max - 4 * step) / step))
  const start = step * rand(0, Math.min(6, maxStart))
  const terms = Array.from({ length: 5 }, (_, i) => start + i * step)
  const hide = rand(1, 3)
  const answer = terms[hide]
  return {
    id: `seq:${terms.join(',')}:${hide}`,
    type: 'sequence',
    terms,
    hide,
    step,
    answer,
    options: optionsFor(answer, [answer + step, Math.max(0, answer - step), answer + 1]),
  }
}

// 3 exact matching pairs (6 tiles) that clear off the board as the child solves them!
function makePair(planet) {
  const target = planet.pairTarget || 10
  let pool
  if (target === 10) {
    pool = [
      [1, 9],
      [2, 8],
      [3, 7],
      [4, 6],
    ]
  } else if (target === 20) {
    pool = [
      [2, 18],
      [4, 16],
      [5, 15],
      [6, 14],
      [7, 13],
      [8, 12],
      [9, 11],
      [10, 10],
    ]
  } else {
    pool = [
      [10, 90],
      [20, 80],
      [30, 70],
      [40, 60],
      [50, 50],
    ]
  }
  const chosen = shuffle(pool).slice(0, 3)
  const tiles = shuffle(chosen.flat())
  return {
    id: `pair:${target}:${tiles.join('-')}`,
    type: 'pair',
    target,
    pairsNeeded: 3,
    tiles,
    answer: target,
  }
}

function makeBuild(planet) {
  const tens = rand(1, Math.min(9, Math.floor((planet.max - 1) / 10)))
  const ones = rand(1, 9)
  const target = tens * 10 + ones
  return {
    id: `build:${planet.id}:${target}`,
    type: 'build',
    target,
    answer: target,
  }
}

function makeWord(planet) {
  const op = planet.stage === 3 ? '−' : planet.stage === 2 ? '+' : Math.random() < 0.55 ? '−' : '+'
  const template = pick(WORD_PROBLEMS.en.filter((p) => p.op === op))
  const { a, b } = arithmetic(planet, op)
  const answer = op === '+' ? a + b : a - b
  return {
    id: `word:${template.id}:${a}:${b}`,
    type: 'word',
    wordId: template.id,
    op,
    a,
    b,
    answer,
    options: optionsFor(answer, [op === '+' ? Math.abs(a - b) : a + b]),
  }
}

export function makeChallenge(type, planet) {
  switch (type) {
    case 'pair':
      return makePair(planet)
    case 'missing':
      return makeMissing(planet)
    case 'groups':
      return makeGroups(planet)
    case 'compare':
      return makeCompare(planet)
    case 'sequence':
      return makeSequence(planet)
    case 'build':
      return makeBuild(planet)
    case 'word':
      return makeWord(planet)
    case 'choice':
    default:
      return makeChoice(planet)
  }
}

export function makeRun(planet, forcedType) {
  const types = forcedType ? Array(RUN_SIZE).fill(forcedType) : [...planet.types]
  const run = []
  const seen = new Set()
  for (const type of types.slice(0, RUN_SIZE)) {
    let challenge
    let guard = 0
    do {
      challenge = makeChallenge(type, planet)
      guard += 1
    } while (seen.has(challenge.id) && guard < 60)
    seen.add(challenge.id)
    run.push(challenge)
  }
  return run
}

// ---------------------------------------------------------------------------
// Visual helper layouts:
// - ≤ 20: clean 10-frame (rows of 5, up to 20 dots)
// - > 20: number-line jump steps (+10 / -10 hops, then +1 / -1 hops)
// - groups: interactive skip-counting pods
// ---------------------------------------------------------------------------
export function helperLayout(challenge) {
  if (!challenge) return null

  if (challenge.type === 'groups') {
    return {
      kind: 'groups',
      groups: challenge.groups,
      size: challenge.size,
      emoji: challenge.emoji,
    }
  }

  if (challenge.type === 'missing') {
    const given = challenge.hide === 'a' ? challenge.b : challenge.a
    if (challenge.total <= 20) {
      const cells = [
        ...Array.from({ length: given }, () => 'given'),
        ...Array.from({ length: challenge.answer }, () => 'ask'),
      ]
      return { kind: 'tenframe', mode: 'missing', total: challenge.total, cells }
    }
    return makeLineHelper(given, challenge.total, 'missing')
  }

  if (!['choice', 'word'].includes(challenge.type)) return null

  const peak = challenge.op === '+' ? challenge.a + challenge.b : challenge.a
  if (peak <= 20) {
    if (challenge.op === '−') {
      const cells = [
        ...Array.from({ length: challenge.a - challenge.b }, () => 'keep'),
        ...Array.from({ length: challenge.b }, () => 'gone'),
      ]
      return { kind: 'tenframe', mode: 'sub', total: challenge.a, cells }
    }
    const cells = [
      ...Array.from({ length: challenge.a }, () => 'a'),
      ...Array.from({ length: challenge.b }, () => 'b'),
    ]
    return { kind: 'tenframe', mode: 'sum', total: peak, cells }
  }

  const target = challenge.op === '+' ? challenge.a + challenge.b : challenge.a - challenge.b
  return makeLineHelper(challenge.a, target, challenge.op === '+' ? 'sum' : 'sub')
}

function makeLineHelper(start, end, mode) {
  const diff = end - start
  const dir = diff >= 0 ? 1 : -1
  const abs = Math.abs(diff)
  const tens = Math.floor(abs / 10)
  const ones = abs % 10
  const hops = []
  let cur = start
  for (let i = 0; i < tens; i += 1) {
    const next = cur + dir * 10
    hops.push({ from: cur, to: next, delta: dir * 10 })
    cur = next
  }
  if (ones > 0) {
    const next = cur + dir * ones
    hops.push({ from: cur, to: next, delta: dir * ones })
  }
  return { kind: 'numberline', mode, start, end, tens, ones, dir, hops }
}
