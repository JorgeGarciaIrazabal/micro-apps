import { check, localDay, skillOrder } from './data.js'
import { dailyTotal } from './schedule.js'

import { reviewMistake } from './review.js'

export const examSize = 6
export const testReady = game => game.results.filter(r => r.day === game.day).length >= dailyTotal(game)
export const score = answers => answers.filter(a => a.correct).length

export function resultTone(answers) {
  const missed = answers.length - score(answers)
  return missed <= 1 ? 'green' : missed <= 3 ? 'neutral' : 'red'
}

// Freeze the whole test, including difficulty, at the first start. Keep its
// answers out of order results so they never earn stars or change the picnic.
export function startTest(game) {
  if (!testReady(game) || game.tests?.[game.day]) return game
  if (game.exam) return {...game, testing:true}
  const day = Number(game.day.replaceAll('-', ''))
  const goal = dailyTotal(game)
  // Use today's completed core orders, at their practiced levels. Checkout and
  // serving the recipe use different rules from the ordinary money/plate tasks.
  const dailyResults = game.results.filter(r => r.day === game.day).slice(0, goal)
  const lessons = dailyResults
    .map((result, index) => ({...result, index}))
    .filter(r => !r.dish && r.index !== 9 && !['shop','mix','timer'].includes(r.skill))
  const groups = [['finish','pay'], ['read'], ['pattern','lineup','deal'], ['spell'], ['share','pack']]
  const selected = []
  for (const group of groups) {
    const options = group.filter(skill => lessons.some(r => r.skill === skill))
    if (!options.length) continue
    const skill = options[day % options.length]
    const lesson = lessons.findLast(r => r.skill === skill)
    if (lesson) selected.push(lesson)
  }
  // Fill the remaining spots with other skills from the same day.
  for (const lesson of lessons) {
    if (selected.length === examSize) break
    if (!selected.some(r => r.skill === lesson.skill)) selected.push(lesson)
  }
  if (selected.length !== examSize) return game
  const history = game.results.filter(r => r.day !== game.day).concat(dailyResults)
  const orders = selected.map(({skill, level, index}, i) => skillOrder(skill, game.day, 100 + i, history, game.mode,
    {level, lessonIndex:index}))
  return {...game, testing:true, exam:{mode:game.mode, orders, answers:[], items:orders[0].initial}}
}

export function readyToLock(order, items) {
  if (order.skill === 'spell') return items.length === order.word.length && !items.includes(null)
  if (['lineup','pattern'].includes(order.skill)) return items.length === order.target.length
  // Taking everything out can be a valid subtraction.
  if (order.skill === 'finish') return items.length !== order.initial.length || items.some((item,i) => item !== order.initial[i])
  return items.length > 0
}

export function submitTest(game, number, day = localDay()) {
  const {exam} = game
  if (!game.testing || !exam || game.day !== day || exam.answers.length !== number || game.tests?.[day]) return game
  const order = exam.orders[number]
  if (!readyToLock(order, exam.items)) return game
  const {skill, level} = order
  const correct = !check(order, exam.items)
  const answer = {skill, level, correct}
  if (!correct) answer.review = reviewMistake(order, exam.items)
  const answers = [...exam.answers, answer]
  if (answers.length === exam.orders.length) {
    const tests = {...game.tests, [day]:{mode:exam.mode, answers}}
    return {...game, testing:false, exam:null, tests}
  }
  return {...game, exam:{...exam, answers, items:exam.orders[number+1].initial}}
}
