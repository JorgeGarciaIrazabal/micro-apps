import { useEffect, useState } from 'react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { Art } from './Cooking.jsx'
import { chime } from './game.js'
import { memoryBreakFor } from './memoryDecks.js'
import { runId } from './schedule.js'

function CardFace({ card }) {
  if (card.type === 'art') return <Art name={card.art} />
  if (card.type === 'number') {
    const shown = Math.min(card.value, 10)
    return (
      <div className="mathCard numberCard">
        <strong>{card.label}</strong>
        {shown > 0 && (
          <div className="miniFruits">
            {Array.from({ length: shown }, (_, i) => (
              <Art key={i} name={card.art} icon />
            ))}
          </div>
        )}
      </div>
    )
  }
  if (card.type === 'price') {
    return (
      <div className="mathCard priceCard">
        <strong>{card.label}</strong>
      </div>
    )
  }
  if (card.type === 'coins') {
    return (
      <div className="mathCard coinCard">
        {card.coins.map((c, i) => (
          <span key={i} className={'miniCoin coin-' + c}>{c}</span>
        ))}
      </div>
    )
  }
  if (card.type === 'expr') {
    return (
      <div className="mathCard exprCard">
        <strong>{card.label}</strong>
        <div className="miniArray" style={{ gridTemplateColumns: `repeat(${card.cols}, 1fr)` }}>
          {Array.from({ length: card.rows * card.cols }, (_, i) => <i key={i} />)}
        </div>
      </div>
    )
  }
  return (
    <div className="mathCard productCard">
      <strong>{card.label}</strong>
    </div>
  )
}

export default function Memory({ game, level, finish }) {
  const [round, setRound] = useState(0)
  const [deckData, setDeckData] = useState(() => memoryBreakFor(level, game.mode, game.day, runId(game)))
  const { cards, pairs, title, wonTitle, subtitle } = deckData
  const [found, setFound] = useState([])
  const [open, setOpen] = useState([])
  const [streak, setStreak] = useState(0)
  const won = found.length === pairs

  useEffect(() => {
    if (open.length !== 2) return
    const timeout = setTimeout(() => setOpen([]), 950)
    return () => clearTimeout(timeout)
  }, [open])

  function flip(i) {
    if (open.length === 2 || open.includes(i) || found.includes(cards[i].pairId)) return
    if (open.length === 1 && cards[open[0]].pairId === cards[i].pairId) {
      const nextFound = [...found, cards[i].pairId]
      setFound(nextFound)
      setOpen([])
      setStreak(s => s + 1)
      if (game.sound) chime(nextFound.length === pairs ? [523, 659, 784, 1047] : [659, 784])
    } else {
      if (open.length === 1) setStreak(0)
      setOpen([...open, i])
      if (game.sound) chime([open.length ? 480 : 523])
    }
  }

  function replay() {
    const nextRound = round + 1
    setRound(nextRound)
    setDeckData(memoryBreakFor(level, game.mode, game.day, runId(game) + nextRound))
    setFound([])
    setOpen([])
    setStreak(0)
  }

  return (
    <div className="memory">
      <h2>{won ? wonTitle : title}</h2>
      <p aria-live="polite">
        {won ? 'The whole gang is ready to cook!' : subtitle} · {found.length}/{pairs}
        {level >= 2 && streak >= 2 && !won && <span className="comboPill">★ {streak} in a row!</span>}
      </p>
      <div className="cards" style={{ '--rows': Math.ceil((pairs * 2) / 4) }}>
        {cards.map((card, i) => {
          const matched = found.includes(card.pairId)
          const shown = matched || open.includes(i)
          return (
            <button
              key={card.id + '-' + i}
              className={matched ? 'matched' : shown ? 'flipped' : ''}
              aria-label={'Card ' + (i + 1) + (shown ? ', ' + card.label : '') + (matched ? ', matched' : '')}
              disabled={matched || shown}
              onClick={() => flip(i)}
            >
              {shown ? <CardFace card={card} /> : <Art name="star" />}
              {matched && <Check />}
            </button>
          )
        })}
      </div>
      <div className="breakActions">
        {won && (
          <button className="soft" onClick={replay}>
            <RotateCcw />Play again
          </button>
        )}
        <button className={won ? 'green' : 'extra'} onClick={finish}>
          {won ? 'Continue' : 'Skip break'} <ArrowRight />
        </button>
      </div>
    </div>
  )
}
