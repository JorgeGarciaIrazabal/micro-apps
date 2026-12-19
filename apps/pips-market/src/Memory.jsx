import { useEffect, useState } from 'react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { Art } from './Cooking.jsx'
import { chime } from './game.js'
import { shuffled } from './words.js'

const faces = ['kitten','puppy','panda','mooncat','dragon','unicorn','bluebird','sticker1','sticker5','sticker8','bunny','fox']

function deck(pairs) {
  const rand = n => Math.floor(Math.random() * n)
  const cards = shuffled(faces, rand).slice(0,pairs)
  return shuffled([...cards, ...cards], rand)
}

export default function Memory({game, level, finish}) {
  const pairs = game.mode === 'Expert' ? 8 : Math.min(8, (game.mode === 'Practice' ? 4 : 6) + 2 * Math.floor((level-1)/2))
  const [cards, setCards] = useState(() => deck(pairs))
  const [found, setFound] = useState([])
  const [open, setOpen] = useState([])
  const won = found.length === pairs
  useEffect(() => {
    if (open.length !== 2) return
    const timeout = setTimeout(() => setOpen([]), 950)
    return () => clearTimeout(timeout)
  }, [open])

  function flip(i) {
    if (open.length === 2 || open.includes(i) || found.includes(cards[i])) return
    if (cards[open[0]] === cards[i]) {
      setFound([...found, cards[i]])
      setOpen([])
      if (game.sound) chime(found.length + 1 === pairs ? [523,659,784,1047] : [659,784])
    } else {
      setOpen([...open, i])
      if (game.sound) chime([open.length ? 480 : 523])
    }
  }

  return <div className="memory">
    <h2>{won ? 'All friends found!' : 'Hide & seek'}</h2>
    <p aria-live="polite">{won ? 'The whole gang is ready to cook!' : 'Flip two cards to find twins.'} · {found.length}/{pairs}</p>
    <div className="cards" style={{'--rows':pairs/2}}>
      {cards.map((face,i) => {
        const matched = found.includes(face)
        const shown = matched || open.includes(i)
        return <button key={i} className={matched ? 'matched' : shown ? 'flipped' : ''}
          aria-label={'Card ' + (i+1) + (shown ? ', ' + face : '') + (matched ? ', matched' : '')}
          disabled={matched || shown} onClick={() => flip(i)}>
          <Art name={shown ? face : 'star'} key={String(shown)}/>
          {matched && <Check/>}
        </button>
      })}
    </div>
    <div className="breakActions">
      {won && <button className="soft" onClick={() => { setCards(deck(pairs)); setFound([]) }}><RotateCcw/>Play again</button>}
      <button className={won ? 'green' : 'extra'} onClick={finish}>{won ? 'Continue' : 'Skip break'} <ArrowRight/></button>
    </div>
  </div>
}
