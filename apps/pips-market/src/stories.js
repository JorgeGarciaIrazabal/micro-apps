// Change the signs, keeping the story's quantities in all three choices.
// The two changes are unequal so the alternatives give different results.
export function equation(start, first, second, clue, rand) {
  const expression = (a, b) => `${start} ${a < 0 ? '−' : '+'} ${Math.abs(a)} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ?`
  const answer = expression(first, second)
  const choices = [expression(-first, second), expression(first, -second)]
  choices.splice(rand(3), 0, answer)
  return { choices, answer, clue }
}

export function fruitStory(base, x, rand, reverse, variant) {
  const target = 6 + rand(5)
  const gain = 2 + rand(2)
  const sold = gain + 3 + rand(4)
  const stock = target + sold - gain
  const name = x === 'strawberry' ? 'strawberries' : x + 's'
  let prompt, model
  if (reverse) {
    const clue = 'Work backwards. Undo the last change first.'
    if (variant === 0) {
      prompt = `I sold ${gain} ${name}, then picked ${sold}. Now I have ${stock}. How many at first?`
      model = equation(stock, -sold, gain, clue, rand)
    } else if (variant === 1) {
      prompt = `I picked ${sold} ${name}, then sold ${gain}. Now I have ${stock}. How many at first?`
      model = equation(stock, gain, -sold, clue, rand)
    } else {
      const now = target + sold + gain
      prompt = `I picked ${gain} ${name}, then ${sold} more. Now I have ${now}. How many at first?`
      model = equation(now, -sold, -gain, clue, rand)
    }
  } else {
    const clue = 'Selling takes fruit away. Picking adds more.'
    if (variant === 0) {
      prompt = `I had ${stock} ${name}. I sold ${sold} and picked ${gain} more. How many now?`
      model = equation(stock, -sold, gain, clue, rand)
    } else if (variant === 1) {
      prompt = `I had ${stock} ${name}. I picked ${gain} more and sold ${sold}. How many now?`
      model = equation(stock, gain, -sold, clue, rand)
    } else {
      const start = target + sold + gain
      prompt = `I had ${start} ${name}. I sold ${sold} and gave away ${gain}. How many are left?`
      model = equation(start, -sold, -gain, 'Sales and gifts both take fruit away.', rand)
    }
  }
  return { ...base, x, y:x, target, prompt, equation:model,
    action: `Pack the ${name} I had ${reverse ? 'at first' : 'at the end'}.` }
}

export function moneyStory(base, food, rand, discount) {
  const paid = discount ? 40 + 10 * rand(2) : 30
  const target = 8 + rand(7)
  const extra = 2 + rand(3)
  const price = paid - target + (discount ? extra : -extra)
  const prompt = discount
    ? `A ${food} costs ${price} cents. I save ${extra} with a coupon. I pay ${paid}. My change?`
    : `A ${food} costs ${price} cents and milk costs ${extra}. I pay ${paid}. My change?`
  const clue = discount ? 'A coupon lowers the cost, so I get more change.' : 'Take both prices out of the money I paid.'
  return { ...base, food, price, paid, target, prompt, equation: equation(paid, -price, discount ? extra : -extra, clue, rand),
    action: 'Give me the change in coins.' }
}
