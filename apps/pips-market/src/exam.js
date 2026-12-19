import { check, localDay, skillOrder, total } from './data.js'

export const examSize = 5
export const testReady = game => game.results.filter(r => r.day === game.day).length >= total
export const score = answers => answers.filter(a => a.correct).length

// Freeze the whole test, including difficulty, at the first start. Keep its
// answers out of order results so they never earn stars or change the picnic.
export function startTest(game) {
  if (!testReady(game) || game.tests?.[game.day]) return game
  if (game.exam) return {...game, testing:true}
  const day = Number(game.day.replaceAll('-', ''))
  const skills = [
    ['finish','pay'][day % 2], 'read', ['pattern','lineup','deal'][day % 3],
    'spell', ['share','pack','deal','lineup'][day % 4],
  ]
  if (skills[4] === skills[2]) skills[4] = 'pack'
  const orders = skills.map((skill,i) => skillOrder(skill, game.day, 100 + i, game.results, game.mode))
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
  const answers = [...exam.answers, {skill, level, correct:!check(order, exam.items)}]
  if (answers.length === examSize) {
    const tests = {...game.tests, [day]:{mode:exam.mode, answers}}
    return {...game, testing:false, exam:null, tests}
  }
  return {...game, exam:{...exam, answers, items:exam.orders[number+1].initial}}
}
