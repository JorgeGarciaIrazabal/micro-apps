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

export function shuffled(values, rand) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function wordOrder(base, visit, rand) {
  if (base.level >= 5) return harderWords(base, visit, rand)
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

// The note and answers stay visible together so the child can check the evidence.
const stories = [
  [
    ['Who got the last pear?', 'Mia arrived before Sam. Jo came after Sam. Pip gave the last pear to the second person in line.', 'Sam', 'Mia', 'Jo', 'Put the three names in order. Who is in the middle?'],
    ['Which bag is for Dad?', 'Dad wants a crunchy snack and a drink. He cannot eat nuts. All three bags cost the same.', 'Apple and juice', 'Nuts and milk', 'Apple and pear', 'Check for a drink and cross out the nuts.'],
    ['Where did Pip leave the key?', 'Pip put the key in his coat. At the stall he moved it into a cup. Then he hung up his coat.', 'In the cup', 'In the coat', 'On the hook', 'Follow the key, even when the coat moves.'],
    ['Why did Bea shut the window?', 'The sun was bright. A gust blew two price tags off the table. Bea shut the window and put the tags back.', 'To stop the wind', 'To hide the sun', 'To close the shop', 'What made the tags fall?'],
    ['What did the bear take?', 'The bear took a snack before Pip arrived. The cookie and the cake were still there. Only the pear was gone.', 'The pear', 'The cake', 'The cookie', 'Which snack was missing?'],
    ['Which basket goes on top?', 'Pip stacks the red basket above the blue one. The green basket must stay below the blue one.', 'Red', 'Green', 'Blue', 'Start with blue in the middle.'],
    ['Which stall is open now?', 'It is raining this morning. The flower stall shuts when it rains. The bakery opens at noon. The book stall opens every morning.', 'Books', 'Flowers', 'Bread', 'It is still morning. Check the rain rule.'],
    ['Who owns the scarf?', 'A blue scarf fell out of a bag. Sam only wears red. Bea left her scarf at home. Jo says her neck feels cold.', 'Jo', 'Sam', 'Bea', 'Rule out Sam and Bea.'],
    ['What did Sam do just before paying?', 'Sam found a loaf. Before he paid, he asked for a bag. After paying, he waved goodbye.', 'Asked for a bag', 'Waved goodbye', 'Found a loaf', 'Look for the step between finding bread and paying.'],
    ['Which fruit is in the green box?', 'The three boxes hold different fruits. The red box holds pears. The yellow one holds apples. One box holds plums.', 'Plums', 'Apples', 'Pears', 'Match two boxes first. Which fruit is left?'],
    ['Which pet made the tracks?', 'Pip saw muddy paw prints. The rabbit was asleep inside. The duck left webbed prints by the pond. The dog had muddy paws.', 'The dog', 'The duck', 'The rabbit', 'Look for the pet with muddy paws.'],
    ['Why did Pip fetch a stool?', 'Pip could see the jar of honey on the top shelf. Even on tiptoe his paws fell short. He fetched a stool.', 'To reach the jar', 'To rest his feet', 'To carry the honey', 'What was hard to do on tiptoe?'],
  ],
  [
    ['Which order is correct?', 'Fox came after Bee but before Duck. Bear came last. Pip wrote down the first three names.', 'Bee, Fox, Duck', 'Duck, Fox, Bee', 'Fox, Bee, Duck', 'Fox is in the middle. Who came before Fox?'],
    ['Where is the jam now?', 'The jam was in the red bag. Bea swapped the contents of the red and blue bags. Then she emptied the blue bag into a basket.', 'In the basket', 'In the red bag', 'In the blue bag', 'Follow the jam through both moves.'],
    ['What must be true?', 'Every striped bag holds a book. Some bags with books also hold a toy. Pip picks a striped bag without looking inside.', 'It holds a book', 'It holds a toy', 'It has no toy', 'What happens every time, rather than only sometimes?'],
    ['Which snack fits both orders?', 'Jo wants a fruit with no seeds on the outside. Mia wants a red snack. They must agree on one fruit to share.', 'Red apple', 'Strawberry', 'Green pear', 'Check both the color and the skin.'],
    ['Who took the bread?', 'Mia, Jo and Pip each took one thing. Jo took the milk. Mia did not take the bread. The last item was jam.', 'Pip', 'Jo', 'Mia', 'Who has no milk and is not Mia?'],
    ['What changed the plan?', 'Pip planned a picnic. Dark clouds rolled in, but he kept packing. Only when drops hit the blanket did he set the table inside.', 'It started to rain', 'Clouds appeared', 'He finished packing', 'What happened just before he went inside?'],
    ['Which box goes first?', 'Load the pears after the plums. Load the apples before the pears but after the plums. Nothing else goes in the truck.', 'Plums', 'Pears', 'Apples', 'Find the fruit that comes before both others.'],
    ['What did Bea forget?', 'Bea needed flour, eggs and milk. Pip packed the flour. Bea got eggs from a farm. Back home, she still needed one thing for the cake.', 'Milk', 'Eggs', 'Flour', 'Cross off the things she already has.'],
    ['Which note belongs to Fox?', 'Fox bought a treat that cost less than ten cents. It was not a cake. Only one of these notes can be his receipt.', 'Cookie, 8 cents', 'Cake, 7 cents', 'Donut, 12 cents', 'Check the price and the kind of treat.'],
    ['Who has the gold ticket?', 'One of three friends won. Duck says the winner has fur. Bear says the winner has long ears. Both are telling the truth.', 'Rabbit', 'Bear', 'Duck', 'Which friend fits both descriptions?'],
    ['Which box is heaviest?', 'The box of pears weighs less than the box of apples. The box of plums weighs more than the apples. Pip needs help lifting the heaviest box.', 'Plums', 'Pears', 'Apples', 'Compare each box to the apples.'],
    ['What did Pip mean?', 'Pip looked at the empty cookie tray and smiled. “They flew off the shelf today!” he said as he counted the money.', 'They sold quickly', 'Birds stole them', 'They fell down', 'Why is Pip smiling and counting money?'],
  ],
]

const signs = [
  ['bunny', 'bunnies'], ['berry', 'berries', 'strawberry'], ['box', 'boxes', 'gift'],
  ['cookie', 'cookies'], ['basket', 'baskets'], ['chick', 'chicks'], ['bee', 'bees'],
  ['truck', 'trucks'], ['fox', 'foxes'], ['cherry', 'cherries', 'sticker2'],
]

function harderWords(base, visit, rand) {
  if (base.skill === 'read') {
    const pool = stories[base.level - 5]
    const [prompt, passage, answer, second, third, clue] = pool[visit % pool.length]
    return { ...base, prompt, passage, answer, clue, choices: shuffled([answer, second, third], rand),
      action: 'Read the note. Choose the answer it supports.' }
  }
  const [one, word, art = picture(one)] = signs[visit % signs.length]
  const extras = shuffled([...'aeyitsxz'].filter(letter => !word.includes(letter)), rand)
  const letters = shuffled([...word, ...extras.slice(0, base.level - 3)], rand)
  if (letters.join('').startsWith(word)) letters.push(letters.shift())
  return { ...base, word, art, prompt: `One ${one}, two … Can you finish the sign?`, letters,
    action: 'Spell the word for more than one.' }
}
