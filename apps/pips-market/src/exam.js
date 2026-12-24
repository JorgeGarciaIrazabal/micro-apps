import { storyLevel } from './adventure.js'
import { check, extraSkills, localDay, skillOrder } from './data.js'
import { dailyTotal, runId, runResults } from './schedule.js'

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
export const testReady = game => runResults(game).length >= dailyTotal(game)
export const score = answers => answers.filter(a => a.correct).length

export function resultTone(answers) {
  const missed = answers.length - score(answers)
  return missed <= 1 ? 'green' : missed <= 3 ? 'neutral' : 'red'
}

// Freeze the whole test, including difficulty, at the first start. Keep its
// answers out of order results so they never earn stars or change the picnic.
export function startTest(game) {
  if (!testReady(game) || currentTest(game)) return game
  if (game.exam) return {...game, testing:true}
  const run = runId(game)
  const day = Number(game.day.replaceAll('-', '')) + run
  const goal = dailyTotal(game)
  // Use this run's completed core orders, at their practiced levels. Checkout and
  // serving the recipe use different rules from the ordinary money/plate tasks.
  const dailyResults = runResults(game).slice(0, goal)
  const lessons = dailyResults
    .map((result, index) => ({...result, index}))
    .filter(r => !r.dish && r.index !== 9 && !['shop','mix','timer'].includes(r.skill))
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
  const history = game.results.filter(r => r.day !== game.day || (r.run ?? 0) !== run).concat(dailyResults)
  const story = storyLevel(game)
  const orders = selected.map(({skill, level, index}, i) => skillOrder(skill, game.day, 100 + i, history, game.mode,
    {level, lessonIndex:index, run, storyLevel:story}))
  const exam = {mode:game.mode, orders, answers:[], items:orders[0].initial, heard:false}
  if (game.replayLevel != null) exam.level = game.replayLevel
  return {...game, testing:true, exam}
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
  if (!correct) answer.review = reviewMistake(order, exam.items)
  const answers = [...exam.answers, answer]
  if (answers.length === exam.orders.length) {
    const entry = exam.level != null ? {mode:exam.mode, level:exam.level, answers} : {mode:exam.mode, answers}
    const tests = {...game.tests, [testKey(game)]:entry}
    return {...game, testing:false, exam:null, tests}
  }
  return {...game, exam:{...exam, answers, items:exam.orders[number+1].initial, heard:false}}
}
