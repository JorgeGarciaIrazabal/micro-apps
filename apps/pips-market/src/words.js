const pictures = { bee: 'sticker1', chick: 'sticker5', truck: 'sticker7', cupcake: 'sticker2', rainbow: 'sticker6' }
export const picture = word => pictures[word] ?? word

const words = [
  ['fox', 'bee', 'duck', 'star', 'bear', 'pear'],
  ['duck', 'star', 'bear', 'pear', 'gift', 'apple', 'truck', 'chick'],
  ['apple', 'truck', 'chick', 'bunny', 'donut', 'cookie', 'basket'],
  ['cookie', 'basket', 'cupcake', 'rainbow', 'bunny', 'apple'],
]

// The first picture is the answer. Shuffle before presenting the choices.
const notes = [
  [
    ['I want a red apple.', 'apple', 'pear', 'donut', 'Look for the round red fruit.'],
    ['Find my gift in a box.', 'gift', 'basket', 'truck', 'Find the bow.'],
    ['Can you get my duck?', 'duck', 'chick', 'bee', 'Look for a wide orange bill.'],
    ['Pick a pink donut.', 'donut', 'cupcake', 'cookie', 'Look for the hole in the middle.'],
    ['I need a big basket.', 'basket', 'truck', 'gift', 'Look for the red and white cloth.'],
    ['Find the little bee.', 'bee', 'duck', 'chick', 'Look for stripes.'],
  ],
  [
    ['I need a treat with a hole in the middle.', 'donut', 'cookie', 'cupcake', 'Look for a ring.'],
    ['My friend hops and has long ears. Who is it?', 'bunny', 'bear', 'fox', 'Look at the ears.'],
    ['Pick the red fruit with tiny seeds on its skin.', 'strawberry', 'apple', 'pear', 'Look at the dots on the skin.'],
    ['I buzz from flower to flower. Who am I?', 'bee', 'duck', 'chick', 'Look for tiny wings and stripes.'],
    ['I need wheels to take my apples to town.', 'truck', 'basket', 'gift', 'Which one can drive?'],
    ['My snack is round with chocolate chips.', 'cookie', 'donut', 'apple', 'Look for brown spots.'],
  ],
  [
    ['I want pink icing, but no hole in my treat.', 'cupcake', 'donut', 'cookie', 'Look for the pink top with a cherry.'],
    ['Both fruits are red. Pick the one with seeds inside.', 'apple', 'strawberry', 'cookie', 'Which red fruit has smooth skin?'],
    ['My pal has fur and a bushy orange tail.', 'fox', 'bear', 'bunny', 'Look at the color of the fur.'],
    ['I saw it after the rain. It had lots of colors.', 'rainbow', 'star', 'gift', 'Look for an arch in the sky.'],
    ['My snack is a fruit, but it is not red.', 'pear', 'apple', 'cookie', 'Which fruit is green?'],
    ['I have wings, but I swim in the pond. Who am I?', 'duck', 'bee', 'chick', 'Look for a wide bill.'],
  ],
  [
    ['Bea got a cookie. Sam got a pear. What did Bea get?', 'cookie', 'pear', 'apple', 'Read the first sentence again.'],
    ['I ate my apple and saved my pear. What is left?', 'pear', 'apple', 'cookie', 'Look for what I saved.'],
    ['The bee flew off. The duck stayed. Who is still here?', 'duck', 'chick', 'bee', 'Who stayed?'],
    ['I packed a snack, then a gift. What went in first?', 'cookie', 'gift', 'basket', 'Find something you could eat.'],
    ['Pip sold the donut before the apple. What sold last?', 'apple', 'donut', 'pear', 'The donut went first.'],
    ['A chick rode in a truck. Who was the passenger?', 'chick', 'truck', 'duck', 'Which animal took the ride?'],
  ],
]

function shuffled(values, rand) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function wordOrder(base, visit, rand) {
  const { skill, level } = base
  if (skill === 'read') {
    const pool = notes[level - 1]
    const [prompt, answer, second, third, clue] = pool[visit % pool.length]
    return { ...base, prompt, answer, clue, choices: shuffled([answer, second, third], rand),
      action: 'Read the clue. Tap the matching picture.' }
  }
  const pool = words[level - 1]
  const word = pool[visit % pool.length]
  const extras = shuffled([...'aeioulmnstr'].filter(letter => !word.includes(letter)), rand)
  const letters = shuffled([...word, ...extras.slice(0, Math.floor(level / 2))], rand)
  if (letters.join('').startsWith(word)) letters.push(letters.shift())
  return { ...base, word, letters, prompt: 'My sign is missing! Can you spell this?',
    action: 'Tap letters in order. Tap the speaker to hear the word.' }
}

export function spelling(order, items) {
  return items.map(index => index === null ? ' ' : order.letters[index]).join('')
}

export function wordHint(order, items) {
  const current = spelling(order, items)
  const i = [...order.word].findIndex((letter, i) => letter !== current[i])
  return i < 0 ? 'Looks good! Check your sign.' : `Letter ${i + 1} is “${order.word[i]}”. Say the word slowly.`
}
