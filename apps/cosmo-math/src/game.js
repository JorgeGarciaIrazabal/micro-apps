// Strategy-first challenge generators for all 8 Trick Worlds × 3 CPA Steps.
// Every challenge carries exact step-by-step trick metadata so the interactive toys,
// guided 2-step cards, and master mode all teach the exact same mental model.

import { RUN_SIZE } from './data.js'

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

export function optionsFor(answer, extra = [], maxCap = 120) {
  const out = [answer]
  const candidates = shuffle([
    ...extra,
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + 10,
    answer - 10,
    answer + 3,
  ])
  for (const c of candidates) {
    if (out.length >= 4) break
    if (c < 0 || c > maxCap || out.includes(c)) continue
    out.push(c)
  }
  let filler = answer + 4
  while (out.length < 4) {
    if (!out.includes(filler)) out.push(filler)
    filler += 1
  }
  return shuffle(out)
}

// ---------------------------------------------------------------------------
// 1. Bridge to 10 (e.g. 8 + 5 -> 8 + 2 = 10, then 10 + 3 = 13)
// ---------------------------------------------------------------------------
function makeBridge10(mode) {
  const a = rand(6, 9)
  const need = 10 - a
  const b = rand(need + 1, 9)
  const rest = b - need
  const answer = a + b
  return {
    id: `bridge10:${a}+${b}:${mode}`,
    trick: 'bridge10',
    mode,
    a,
    b,
    op: '+',
    need,
    rest,
    answer,
    equation: `${a} + ${b}`,
    step1: {
      expr: `${a} + ? = 10`,
      answer: need,
      options: optionsFor(need, [rest, need + 1, Math.max(1, need - 1)], 10),
    },
    step2: {
      expr: `10 + ${rest} = ?`,
      answer,
      options: optionsFor(answer, [answer + 1, answer - 1, 10 + need], 25),
    },
    options: optionsFor(answer, [answer - 1, answer + 1, answer + 2], 25),
  }
}

// ---------------------------------------------------------------------------
// 2. Drop to 10 (e.g. 13 − 7 -> 13 − 3 = 10, then 10 − 4 = 6)
// ---------------------------------------------------------------------------
function makeDrop10(mode) {
  const a = rand(11, 18)
  const ones = a - 10
  const b = rand(ones + 1, Math.min(9, a - 2))
  const rest = b - ones
  const answer = a - b
  return {
    id: `drop10:${a}-${b}:${mode}`,
    trick: 'drop10',
    mode,
    a,
    b,
    op: '−',
    ones,
    rest,
    answer,
    equation: `${a} − ${b}`,
    step1: {
      expr: `${a} − ? = 10`,
      answer: ones,
      options: optionsFor(ones, [rest, ones + 1, Math.max(1, ones - 1)], 10),
    },
    step2: {
      expr: `10 − ${rest} = ?`,
      answer,
      options: optionsFor(answer, [answer + 1, answer - 1, rest], 15),
    },
    options: optionsFor(answer, [answer - 1, answer + 1, rest], 18),
  }
}

// ---------------------------------------------------------------------------
// 3. Mirror Doubles & Near-Doubles (e.g. 6 + 7 -> 6 + 6 = 12, then 12 + 1 = 13)
// ---------------------------------------------------------------------------
function makeDoubles(mode) {
  const base = rand(4, 10)
  const extra = mode === 'concrete' ? 1 : pick([1, 1, 2])
  const swap = Math.random() < 0.4
  const a = swap ? base + extra : base
  const b = swap ? base : base + extra
  const dbl = base * 2
  const answer = dbl + extra
  return {
    id: `doubles:${a}+${b}:${mode}`,
    trick: 'doubles',
    mode,
    a,
    b,
    op: '+',
    base,
    extra,
    dbl,
    answer,
    equation: `${a} + ${b}`,
    step1: {
      expr: `${base} + ${base} = ?`,
      answer: dbl,
      options: optionsFor(dbl, [dbl + 2, dbl - 2, dbl + 1], 30),
    },
    step2: {
      expr: `${dbl} + ${extra} = ?`,
      answer,
      options: optionsFor(answer, [dbl, answer + 1, answer - 1], 30),
    },
    options: optionsFor(answer, [dbl, answer + 1, answer - 1], 30),
  }
}

// ---------------------------------------------------------------------------
// 4. Peel Ones, Then Tens (Clean 2-digit + and −, no regrouping!)
//    e.g. 57 − 23 -> 57 − 3 = 54, then 54 − 20 = 34
// ---------------------------------------------------------------------------
function makePeel(mode) {
  const isSub = Math.random() < 0.65
  let a
  let b
  let op
  if (isSub) {
    op = '−'
    const t2 = rand(1, 5)
    const t1 = rand(t2 + 1, 9)
    const u2 = rand(1, 6)
    const u1 = rand(u2, 9)
    a = t1 * 10 + u1
    b = t2 * 10 + u2
  } else {
    op = '+'
    const t1 = rand(2, 6)
    const t2 = rand(1, 9 - t1)
    const u1 = rand(1, 6)
    const u2 = rand(1, 9 - u1)
    a = t1 * 10 + u1
    b = t2 * 10 + u2
  }
  const bTens = Math.floor(b / 10)
  const bOnes = b % 10
  const afterOnes = op === '−' ? a - bOnes : a + bOnes
  const answer = op === '−' ? a - b : a + b
  return {
    id: `peel:${a}${op}${b}:${mode}`,
    trick: 'peel',
    mode,
    a,
    b,
    op,
    aTens: Math.floor(a / 10),
    aOnes: a % 10,
    bTens,
    bOnes,
    afterOnes,
    answer,
    equation: `${a} ${op} ${b}`,
    step1: {
      expr: `${a} ${op} ${bOnes} = ?`,
      answer: afterOnes,
      options: optionsFor(afterOnes, [afterOnes + 10, afterOnes - 10, answer], 100),
    },
    step2: {
      expr: `${afterOnes} ${op} ${bTens * 10} = ?`,
      answer,
      options: optionsFor(answer, [answer + 10, answer - 10, afterOnes], 100),
    },
    options: optionsFor(answer, [answer + 10, answer - 10, answer + 1], 100),
  }
}

// ---------------------------------------------------------------------------
// 5. Crack-a-Ten (2-digit subtraction WITH regrouping!)
//    e.g. 52 − 27 -> crack 1 ten (40 + 12) -> 12 − 7 = 5 (45) -> 45 − 20 = 25
// ---------------------------------------------------------------------------
function makeCrack10(mode) {
  const t2 = rand(1, 5)
  const t1 = rand(t2 + 2, 9)
  const u1 = rand(1, 6)
  const u2 = rand(u1 + 2, 9)
  const a = t1 * 10 + u1
  const b = t2 * 10 + u2
  const crackedTens = t1 - 1
  const crackedOnes = u1 + 10
  const afterOnes = crackedTens * 10 + (crackedOnes - u2) // == a - u2
  const answer = a - b
  return {
    id: `crack10:${a}-${b}:${mode}`,
    trick: 'crack10',
    mode,
    a,
    b,
    op: '−',
    aTens: t1,
    aOnes: u1,
    bTens: t2,
    bOnes: u2,
    crackedTens,
    crackedOnes,
    afterOnes,
    answer,
    equation: `${a} − ${b}`,
    step1: {
      expr: `${crackedOnes} − ${u2} = ?`,
      answer: crackedOnes - u2,
      options: optionsFor(crackedOnes - u2, [u2 - u1, crackedOnes - u2 + 1, Math.max(1, crackedOnes - u2 - 1)], 15),
    },
    step2: {
      expr: `${afterOnes} − ${t2 * 10} = ?`,
      answer,
      options: optionsFor(answer, [answer + 10, answer - 10, answer + 2], 100),
    },
    options: optionsFor(answer, [answer + 10, answer - 10, (t1 - t2) * 10 + (u2 - u1)], 100),
  }
}

// ---------------------------------------------------------------------------
// 6. Magic 9 & Friendly Tens (Compensation: 63 − 19 -> 63 − 20 + 1 = 44)
// ---------------------------------------------------------------------------
function makeFriendly(mode) {
  const isSub = Math.random() < 0.55
  const bChoices = mode === 'concrete' ? [9, 19, 29] : [9, 19, 29, 18, 28]
  const b = pick(bChoices)
  const bump = 10 - (b % 10) // 1 or 2
  const friendlyB = b + bump
  let a
  let op
  if (isSub) {
    op = '−'
    a = rand(friendlyB + 12, 94)
  } else {
    op = '+'
    a = rand(14, 96 - friendlyB)
  }
  const jumpResult = op === '−' ? a - friendlyB : a + friendlyB
  const adjustOp = op === '−' ? '+' : '−'
  const answer = op === '−' ? a - b : a + b
  return {
    id: `friendly:${a}${op}${b}:${mode}`,
    trick: 'friendly',
    mode,
    a,
    b,
    op,
    bump,
    friendlyB,
    jumpResult,
    adjustOp,
    answer,
    equation: `${a} ${op} ${b}`,
    step1: {
      expr: `${a} ${op} ${friendlyB} = ?`,
      answer: jumpResult,
      options: optionsFor(jumpResult, [jumpResult + 10, jumpResult - 10, answer], 110),
    },
    step2: {
      expr: `${jumpResult} ${adjustOp} ${bump} = ?`,
      answer,
      options: optionsFor(answer, [jumpResult, op === '−' ? jumpResult - bump : jumpResult + bump], 110),
    },
    options: optionsFor(answer, [jumpResult, op === '−' ? jumpResult - bump : jumpResult + bump, answer + 10], 110),
  }
}

// ---------------------------------------------------------------------------
// 7. Power Arrays & Splits (Visual Multiplication: 6 × 4 -> 5×4 + 1×4 = 24)
// ---------------------------------------------------------------------------
const ARRAY_EMOJIS = ['⭐', '💎', '🍓', '🐝']

function makeArrays(mode) {
  const cols = mode === 'concrete' ? pick([2, 3, 4, 5]) : pick([3, 4, 5, 6, 10])
  const rows = mode === 'concrete' ? rand(2, 5) : pick([3, 4, 6, 7])
  const answer = rows * cols
  // Friendly split: split rows into anchor (5 or 2) + rest
  const anchor = rows > 5 ? 5 : Math.ceil(rows / 2)
  const rest = rows - anchor
  const part1 = anchor * cols
  const part2 = rest * cols
  return {
    id: `arrays:${rows}x${cols}:${mode}`,
    trick: 'arrays',
    mode,
    rows,
    cols,
    anchor,
    rest,
    part1,
    part2,
    emoji: pick(ARRAY_EMOJIS),
    answer,
    equation: `${rows} × ${cols}`,
    step1: {
      expr: `${anchor} × ${cols} = ?`,
      answer: part1,
      options: optionsFor(part1, [part1 + cols, Math.max(1, part1 - cols), anchor + cols], 80),
    },
    step2: {
      expr: `${part1} + ${part2} = ?`,
      answer,
      options: optionsFor(answer, [answer + cols, Math.max(1, answer - cols), part1 + rest], 100),
    },
    options: optionsFor(answer, [answer + cols, Math.max(1, answer - cols), rows + cols], 100),
  }
}

// ---------------------------------------------------------------------------
// 8. Fair Share (Division as dealing cookies equally + Grand Mix in Steps 2-3)
// ---------------------------------------------------------------------------
function makeShare(mode) {
  const ships = rand(2, 5)
  const each = rand(2, ships <= 3 ? 7 : 6)
  const total = ships * each
  return {
    id: `share:${total}/${ships}:${mode}`,
    trick: 'share',
    mode,
    total,
    ships,
    each,
    answer: each,
    equation: `${total} ÷ ${ships}`,
    step1: {
      expr: `${ships} × ? = ${total}`,
      answer: each,
      options: optionsFor(each, [each + 1, Math.max(1, each - 1), ships], 12),
    },
    step2: {
      expr: `${total} ÷ ${ships} = ?`,
      answer: each,
      options: optionsFor(each, [each + 1, Math.max(1, each - 1), each + 2], 12),
    },
    options: optionsFor(each, [each + 1, Math.max(1, each - 1), each + 2], 12),
  }
}

export function makeChallengeForTrick(trick, mode = 'concrete') {
  switch (trick) {
    case 'bridge10':
      return makeBridge10(mode)
    case 'drop10':
      return makeDrop10(mode)
    case 'doubles':
      return makeDoubles(mode)
    case 'peel':
      return makePeel(mode)
    case 'crack10':
      return makeCrack10(mode)
    case 'friendly':
      return makeFriendly(mode)
    case 'arrays':
      return makeArrays(mode)
    case 'share':
      return makeShare(mode)
    default:
      return makeBridge10(mode)
  }
}

const STEP_MODES = { 1: 'concrete', 2: 'guided', 3: 'master' }

export function makeRun(planet, stepNum = 1) {
  const mode = STEP_MODES[stepNum] || 'concrete'
  const run = []
  const seen = new Set()

  // On World 8 (Infinity Citadel) Steps 2 & 3, mix Fair Share with the best Space Tricks!
  const pool =
    planet.trick === 'share' && stepNum >= 2
      ? ['share', 'crack10', 'friendly', 'share', 'arrays', 'peel']
      : Array(RUN_SIZE).fill(planet.trick)

  for (const trick of pool.slice(0, RUN_SIZE)) {
    let challenge
    let guard = 0
    do {
      challenge = makeChallengeForTrick(trick, mode)
      guard += 1
    } while (seen.has(challenge.id) && guard < 60)
    seen.add(challenge.id)
    run.push(challenge)
  }
  return run
}
