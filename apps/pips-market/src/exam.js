import { storyLevel } from './adventure.js'
import { check, extraSkills, localDay, makeOrder, skillOrder } from './data.js'
import { dailyTotal, runId, runResults, total } from './schedule.js'

import { reviewMistake } from './review.js'

export const examSize = 6
export const testKey = game => runId(game) ? `${game.day}#${runId(game)}` : game.day
export const currentTest = game => game.tests?.[testKey(game)] ?? null
export function testsForDay(tests, date) {
  if (!tests) return []
  return Object.entries(tests)
    .filter(([key]) => key === date || key.startsWith(date + '#'))
    .sort(([a], [b]) => Number(a.split('#')[1] ?? 0) - Number(b.split('#')[1] ?? 0))
    .map(([key, test]) => ({ key, ...test }))
}
export const testReady = game => Boolean(game)
export const score = answers => answers.filter(a => a.correct).length
export const fixedCount = answers => answers.filter(a => !a.correct && a.fixed).length

export function resultTone(answers) {
  const missed = answers.length - score(answers)
  return missed <= 1 ? 'green' : missed <= 3 ? 'neutral' : 'red'
}

// Freeze the whole test, including difficulty, at the first start. Keep its
// answers out of order results so they never earn stars or change the picnic.
export function startTest(game) {
  if (!testReady(game) || currentTest(game)) return game
  if (game.exam) return {...game, testing:true, retry:null}
  const run = runId(game)
  const day = Number(game.day.replaceAll('-', '')) + run
  const goal = dailyTotal(game)
  const story = storyLevel(game)
  // Use this run's completed core orders at their practiced levels, and fill any
  // remaining slots from this run's planned lessons so the test can start anytime.
  const dailyResults = runResults(game).slice(0, goal)
  const history = game.results.filter(r => r.day !== game.day || (r.run ?? 0) !== run).concat(dailyResults)
  const recipeSlots = goal === total ? new Set([5, 9, 10, 13, 14]) : new Set([5, 9, 10, 14, 19])
  const lessons = []
  for (let index = 0; index < goal; index++) {
    if (index < dailyResults.length) {
      const r = dailyResults[index]
      if (!r.dish && index !== 9 && !['shop','mix','timer'].includes(r.skill)) {
        lessons.push({...r, index})
      }
    } else if (!recipeSlots.has(index)) {
      const planned = makeOrder(game.day, index, history, game.mode, goal, run, story, game.tests)
      lessons.push({skill: planned.skill, level: planned.level, index})
    }
  }
  const groups = [
    ['finish', 'pay', 'balance'],
    ['read', 'chart'],
    ['pattern', 'lineup', 'deal', 'hop'],
    ['spell'],
    ['share', 'pack', 'fraction', 'array'],
  ]
  const selected = []
  for (const group of groups) {
    const options = group.filter(skill => lessons.some(r => r.skill === skill))
    if (!options.length) continue
    const skill = options[day % options.length]
    const lesson = lessons.findLast(r => r.skill === skill)
    if (lesson) selected.push(lesson)
  }
  // Fill remaining spots, preferring newly unlocked extra skills practiced in this run.
  const orderedLessons = [
    ...lessons.filter(l => Object.hasOwn(extraSkills, l.skill)),
    ...lessons.filter(l => !Object.hasOwn(extraSkills, l.skill)),
  ]
  for (const lesson of orderedLessons) {
    if (selected.length === examSize) break
    if (!selected.some(r => r.skill === lesson.skill)) selected.push(lesson)
  }
  if (selected.length !== examSize) return game
  const orders = selected.map(({skill, level, index}, i) => skillOrder(skill, game.day, 100 + i, history, game.mode,
    {level, lessonIndex:index, run, storyLevel:story}))
  const exam = {mode:game.mode, orders, answers:[], items:orders[0].initial, heard:false}
  if (game.replayLevel != null) exam.level = game.replayLevel
  return {...game, testing:true, retry:null, exam}
}

export function canReadExam(game) {
  const order = game.exam?.orders?.[game.exam.answers.length]
  if (!order || order.skill === 'read') return false
  return order.skill === 'spell' || !game.exam.heard
}

export function markExamRead(game) {
  if (!canReadExam(game)) return game
  const order = game.exam.orders[game.exam.answers.length]
  if (order.skill === 'spell') return game
  return { ...game, exam: { ...game.exam, heard: true } }
}

export function readyToLock(order, items) {
  if (order.skill === 'spell') return items.length === order.word.length && !items.includes(null)
  if (['lineup','pattern','hop'].includes(order.skill)) return items.length === order.target.length
  // Taking everything out can be a valid subtraction; balance may start with fruits on the pan.
  if (['finish','balance'].includes(order.skill)) return items.length !== order.initial.length || items.some((item,i) => item !== order.initial[i])
  return items.length > 0
}

export function submitTest(game, number, day = localDay()) {
  const {exam} = game
  if (!game.testing || !exam || game.day !== day || exam.answers.length !== number || currentTest(game)) return game
  const order = exam.orders[number]
  if (!readyToLock(order, exam.items)) return game
  const {skill, level} = order
  const correct = !check(order, exam.items)
  const answer = {skill, level, correct}
  if (!correct) {
    answer.review = reviewMistake(order, exam.items)
    answer.order = order
  }
  const answers = [...exam.answers, answer]
  if (answers.length === exam.orders.length) {
    const entry = exam.level != null ? {mode:exam.mode, level:exam.level, answers} : {mode:exam.mode, answers}
    const tests = {...game.tests, [testKey(game)]:entry}
    return {...game, testing:false, exam:null, tests}
  }
  return {...game, exam:{...exam, answers, items:exam.orders[number+1].initial, heard:false}}
}

export function nextMissedIndex(test, afterIndex = -1) {
  const answers = test?.answers
  if (!answers?.length) return -1
  for (let i = afterIndex + 1; i < answers.length; i++) {
    if (!answers[i].correct && !answers[i].fixed && answers[i].order) return i
  }
  for (let i = 0; i < Math.min(afterIndex, answers.length); i++) {
    if (!answers[i].correct && !answers[i].fixed && answers[i].order) return i
  }
  return -1
}

export function startRetry(game, key, index) {
  const answer = game.tests?.[key]?.answers?.[index]
  if (!answer || answer.correct || !answer.order) return game
  return {
    ...game,
    testing: false,
    retry: {
      key,
      index,
      order: answer.order,
      items: [...answer.order.initial],
      undo: [],
      solved: false,
      heard: false,
    },
  }
}

export function canReadRetry(game) {
  const retry = game.retry
  if (!retry?.order) return false
  if (!retry.solved && retry.order.skill === 'read') return false
  if (!retry.solved && retry.order.skill === 'spell') return true
  return !retry.heard
}

export function markRetryRead(game) {
  if (!canReadRetry(game)) return game
  if (!game.retry.solved && game.retry.order.skill === 'spell') return game
  return { ...game, retry: { ...game.retry, heard: true } }
}

export function solveRetry(game) {
  const { retry } = game
  if (!retry || retry.solved) return game
  if (check(retry.order, retry.items)) return game
  const test = game.tests?.[retry.key]
  if (!test?.answers?.[retry.index]) return game
  const answers = test.answers.map((ans, i) => (i === retry.index ? { ...ans, fixed: true } : ans))
  return {
    ...game,
    tests: { ...game.tests, [retry.key]: { ...test, answers } },
    retry: { ...retry, solved: true, heard: false },
  }
}

export function closeRetry(game) {
  return game.retry ? { ...game, retry: null } : game
}
