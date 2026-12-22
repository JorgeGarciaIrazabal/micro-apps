import { dailyTotal, total, roundSize } from './schedule.js'

// One chapter per completed market day. Bonus meals do not skip story beats.
export const chapters = [
  {
    title:'A flying letter', art:'letter',
    beats:[
      'A letter lands in Pip’s basket. Someone wants a picnic, but the wind tore off the name!',
      'Pip finds a blue feather in the envelope. Let’s pack a picnic for our mystery guest.',
      'A trail of feathers leads from the market to the kitchen window.',
      'A tiny blue bird is tapping on the glass. Quick, bring the picnic outside!',
      'Pipkin wrote the letter! He brings a map with a little bike drawn on it.',
    ],
  },
  {
    title:'The lost bike', art:'bike',
    beats:[
      'Pipkin’s map shows a bike under a tree. Biscuit needs it to deliver picnic invitations.',
      'Biscuit spots muddy tire tracks. We’ll need snacks for the search!',
      'The tracks lead past the fruit stalls and around the old bakery.',
      'Two shiny wheels peek out from behind a picnic blanket.',
      'Biscuit rings the bell and rides off with the invitations. One is for the fairy house!',
    ],
  },
  {
    title:'The fairy door', art:'cottage',
    beats:[
      'The last invitation won’t fit under the fairy door. Can Pip coax the fairies outside?',
      'A tiny voice asks for something sweet. Pick a recipe for our little neighbors.',
      'A trail of sugar sparkles behind the shopping bag.',
      'The sweet smell floats down the lane. The fairy door opens just a crack.',
      'The fairies join the picnic and lend Pip a key shaped like a drop of water.',
    ],
  },
  {
    title:'Crystal spring', art:'fountain',
    beats:[
      'The fountain has gone quiet. Pip’s key fits a lock at the bottom of the pool.',
      'The key turns, but a sleepy dragon is sitting on the pipe! Let’s make him a treat.',
      'Pip hears a little snore all the way from the market.',
      'The dragon sniffs the air and opens one golden eye.',
      'Ember flies over for a taste. Water shoots up and lifts a wooden horse into the air!',
    ],
  },
  {
    title:'A missing horse', art:'carousel',
    beats:[
      'The wooden horse belongs on the carousel. Pip needs a crew to carry it home.',
      'Bear offers to help. Let’s cook enough to feed the whole crew.',
      'Duck rolls the horse through the market on a cart.',
      'The horse is back in place. All we need is someone to start the music.',
      'The crew sings at the picnic and the carousel spins! Luna spots a dark patch in the sky.',
    ],
  },
  {
    title:'Star parade', art:'mooncat',
    beats:[
      'A star has tumbled out of the sky! Luna wants to lead a parade to carry it home.',
      'Pip finds the star in a flour sack. Let’s bake a feast before the parade.',
      'The shopkeepers hang lanterns all along the road.',
      'Luna calls the whole village to the picnic. The little star begins to glow.',
      'Everyone cheers as the star floats home. A new letter flutters down into Pip’s basket!',
    ],
  },
  {
    title:'The upside-down stamp', art:'mailbox',
    beats:[
      'The letter has a stamp of a tree growing upside down. Inside it says, “Find my garden.”',
      'Pip holds the stamp upside down. Now the tree looks right, but the clouds are on the ground!',
      'At the market, Duck points to a puddle. A whole row of upside-down shops shines in it.',
      '“A reflection!” says Pip. “Where can we see a tree in water, even on a dry day?”',
      'Duck leads the picnic party to the old well. There’s the tree! Something rattles in the bucket.',
    ],
  },
  {
    title:'The rattling bucket', art:'well',
    beats:[
      'Pip turns the handle of the well. Up comes a bucket full of little striped shells.',
      'One shell has split open. A tiny white root pokes out of the crack.',
      'The gardener at the market grins. “Those are seeds! They’ve been waiting for sunshine.”',
      'Pip plants the seeds by the kitchen. Bear fills a watering can, but his feet get soaked.',
      'The seeds are still dry. A trail of wet footprints leads to a very leaky watering can.',
    ],
  },
  {
    title:'A shower for Bear', art:'watering',
    beats:[
      'Bear plugs a hole in the can with one paw. A second little stream tickles his tummy.',
      'Duck offers a wing. A third stream squirts straight up and knocks off his hat!',
      'Pip buys a strip of sticky wax from the beekeeper. Bear dries the can in the sun.',
      'They press wax over the holes. This time every drop lands on the seeds.',
      'By the last bite of the picnic, green shoots curl around the fence. One lifts Duck’s hat!',
    ],
  },
  {
    title:'The tallest hat', art:'sunflowers',
    beats:[
      'Duck’s hat sits on a sunflower taller than the stall. The flower nods, but the air is still.',
      'Pipkin flies up for a look. “The hat is buzzing!” he calls.',
      'The beekeeper lends Pip a soft brush. Duck holds a basket under the flower.',
      'Pipkin brushes the brim. Down floats the hat, with a sleepy bee curled up inside.',
      'The bee wakes up at the picnic. “I’m Bumble. I was looking for the garden that sent you that stamp!”',
    ],
  },
  {
    title:'Bumble’s dance', art:'sticker1',
    beats:[
      'Bumble remembers the way to the garden. Every time she tries to explain, she starts to dance.',
      'She flies straight ahead, spins around a pear and ducks under a spoon.',
      'At the market, Pip spots a pear tree beside a low arch. “Let’s try her dance!”',
      'They walk straight ahead, circle the pear tree and duck under the arch.',
      'Behind the arch is a garden full of golden flowers. A tiny table is set for everyone except Bumble.',
    ],
  },
  {
    title:'The smallest seat', art:'honey',
    beats:[
      '“I sent the letter,” says Bumble. “I hoped you’d find my seeds. Look how they’ve grown!”',
      'Bumble planned to serve honey all day. Pip wants her to sit down and enjoy the party too.',
      'Fox finds an acorn cap at the market. Bunny brings a scrap of velvet for a cushion.',
      'Pip sets the tiny chair on the rim of the honey jar, right beside his own plate.',
      'Bumble takes her seat. As they toast the new garden, a bunch of balloons lands in the honey!',
    ],
  },
  {
    title:'A sticky landing', art:'balloons',
    beats:[
      'Pip tugs a sticky balloon string. A little basket comes down from the clouds.',
      'The basket holds a pink ticket and a tuft of orange fur. A tiny sneeze comes from above.',
      'Pip borrows a ladder from the fruit stall. Bear steadies it while Pip climbs.',
      'Two bright eyes peek out from between the balloons. “A little help?”',
      'Marmalade the kitten slides down to the picnic. “My ticket! I’m late for the show in the sky!”',
    ],
  },
  {
    title:'Marmalade’s trick', art:'kitten',
    beats:[
      'Marmalade is a magician. She can make a whole audience vanish. Getting them back is harder.',
      '“I’ll show you with a spoon.” Poof! Pip hears a clink, but the spoon is gone.',
      'At the market, a spoon-shaped patch of sunlight skips along beside Marmalade.',
      'Flour puffs out of the mixing bowl. It settles on a spoon floating right under her nose!',
      'Marmalade sneezes. The spoon reappears, along with a bright rainbow staircase up to the clouds.',
    ],
  },
  {
    title:'The missing blue', art:'sticker6',
    beats:[
      'Halfway up the rainbow, Pip stops. The blue step is missing. He can see the whole market below.',
      'Duck stretches his blue scarf across the gap. It slips through like a ribbon in the wind.',
      'The painter at the market has blue paint, but her brush goes right through the rainbow.',
      'Pipkin flies through a puff of kitchen steam. A band of blue shines in the mist.',
      'Duck sprays a fine mist over the gap. The blue step shines again! A unicorn trots down to greet them.',
    ],
  },
  {
    title:'Silent hooves', art:'unicorn',
    beats:[
      'Sugarplum the unicorn leads the sky show. On a stage made of clouds, nobody can hear her tap dance.',
      'She tries a mighty stomp. The cloud makes a tiny puff. Even the butterflies sleep through it.',
      'At the market, the baker drops a pie tin. CLANG! Sugarplum’s ears perk up.',
      'Pip lays empty tins upside down on a board. Sugarplum tries a little shuffle.',
      'The picnic guests clap along. A book shakes loose from the clouds and lands open on the last page.',
    ],
  },
  {
    title:'The runaway ending', art:'book',
    beats:[
      'It’s the script for the sky show. The last page is blank except for two tiny ink footprints.',
      'Pip follows the prints to a windowsill. A black dot hops away on two skinny legs.',
      'At the market, a question mark curls around a pear stem. Letters hide among the price tags.',
      '“Stage fright,” whispers Marmalade. Pip invites the letters to rehearse for the kitchen spoons.',
      'The spoons give a standing ovation. The letters march back onto the page. “Open the gift,” they say.',
    ],
  },
  {
    title:'The grand finale', art:'gift',
    beats:[
      'A gold box waits on the cloud stage. When Pip lifts the lid, he sees his own little market far below.',
      '“It’s a window!” Pip waves. Down at the stall, Bear waves back with both paws.',
      'The shopkeepers pull up crates for seats. Everyone in the village can see the sky show.',
      'Sugarplum taps out a drumroll. Marmalade puts a paw on the box. “Ready for my best trick?”',
      'Poof! The whole show lands at the picnic. Pipkin writes an invitation for next time. A gust carries it off!',
    ],
  },
]

export function progressLevel(game) {
  const days = new Set(game.results.filter(r => r.day && r.day < game.day && r.reward && !r.replay).map(r => r.day))
  return days.size + 1
}

export function storyLevel(game) {
  return game.replayLevel ?? progressLevel(game)
}

export function adventure(game) {
  const unlockedLevel = progressLevel(game)
  const level = storyLevel(game)
  const replay = level < unlockedLevel
  const chapter = (level - 1) % chapters.length
  const unlockedChapter = (unlockedLevel - 1) % chapters.length
  const done = game.index + (game.step === 'play' ? 0 : 1)
  const goal = dailyTotal(game)
  const stage = done >= goal ? 4 : goal === total && done === goal - 1 ? 3 : Math.floor(done / roundSize)
  const story = chapters[chapter]
  return {
    ...story, level, chapter, stage, replay, unlockedLevel, unlockedChapter,
    text:story.beats[stage], next:chapters[(chapter + 1) % chapters.length],
  }
}
