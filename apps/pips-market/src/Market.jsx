import { storyLevel } from './adventure.js'
import { prepareVoice, speak, stopReading } from './voice.js'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Heart, Lightbulb, Minus, Moon, Move, Plus, Sun, Volume2, VolumeX, X } from 'lucide-react'
import { Art } from './Cooking.jsx'
import { chime } from './game.js'
import {
  artFor, canReadLetter, catalog, companionProgress, companions, decorById, deliver, fit, hatched, isTrophy,
  letterFor, mailLimit, mailStars, markLetterRead, nameFor, openSpot, owned, place, putAway, sections,
  trophies, unlockedTrophies, wallet,
} from './market.js'
import { allSkills } from './data.js'
import './Market.css'

export function Stars({count}) {
  return <span className="starCount"><Art icon name="star" alt="Stars"/>{count}</span>
}

function Lights() {
  return <div className="lights" aria-hidden="true">
    {Array.from({length:27}, (_, i) => <i key={i} style={{
      left:(i * 37 % 99) + '%', top: (i * 53 % 95) + '%', animationDelay: -i * .35 + 's',
    }}/>)}
  </div>
}

// Keep the middle of the exercise clear. The two sides echo the child's layout.
export function MarketEdges({market, show}) {
  const entries = Object.entries(market.layout)
  const left = entries.filter(([,p]) => p.x < 50).at(-1)
  const right = entries.filter(([,p]) => p.x >= 50).at(-1)
  return <>
    {market.night && <Lights/>}
    {[left,right].map((entry,i) => entry && <button key={entry[0]}
      className={'edgeDecor edge' + i + (entry === entries.at(-1) ? ' featured' : '')}
      onClick={() => show('decorate')} aria-label="Edit market decorations">
      <Art name={artFor(entry[0],market)} compact/>
    </button>)}
  </>
}

function Mail({game, setGame, back}) {
  const {market} = game
  const [success, setSuccess] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [voiceError, setVoiceError] = useState(false)
  const letter = letterFor(game)
  const canRead = canReadLetter(game, letter)
  const justHatched = success && market.letters === 3
  useEffect(() => {
    if (game.sound && !success && canRead) prepareVoice(letter?.text)
    return () => prepareVoice(null)
  }, [game.sound, success, canRead, letter?.text])

  function readLetter() {
    if (!canReadLetter(game, letter)) return
    const key = letter.key
    setGame(prev => markLetterRead(prev, key))
    speak(letter.text + (feedback ? ' ' + feedback : ''), () => {
      setVoiceError(true)
      setGame(prev => prev.market.heardLetter === key ? { ...prev, market: { ...prev.market, heardLetter: null } } : prev)
    })
  }

  function choose(answer) {
    if (answer !== letter.answer) {
      setFeedback(letter.hint)
      if (game.sound) chime([380,330])
      return
    }
    setGame(prev => deliver(prev,letter.key,answer))
    if (game.sound) chime([523,659,784,1047,1318])
    stopReading()
    setSuccess(true)
    setFeedback('')
  }

  return <div className="post">
    <div className="postPicture">
      <Art name={artFor('nest',market)} className={justHatched ? 'hatching' : ''}/>
      <h3>{hatched(market) ? 'Pipkin’s post' : 'Hatch the star egg'}</h3>
      <div className="postTrail" aria-label={market.today+' of 3 today'}>
        {Array.from({length:mailLimit}, (_,i) => <Art key={i} name="star" className={i < market.today ? '' : 'emptyStar'}/>)}
      </div>
      <p>{hatched(market) ? 'Three new letters every day.' : `${3-market.letters} more to hatch. You can finish another day!`}</p>
    </div>
    <div className="postCard">
      {success || !letter ? <>
        <Art name="letter"/>
        <h3>{justHatched ? 'Meet Pipkin!' : success ? 'Letter delivered!' : 'All delivered!'}</h3>
        {success && <strong>+{mailStars} stars</strong>}
        <p>{justHatched ? 'Pipkin brought fireflies! You can now turn on the night lights in your market.'
          : !letter ? 'The mailbag is empty. Come back tomorrow for new puzzles.' : 'Your stars are ready to spend or save.'}</p>
        {letter && <button className="green" onClick={() => setSuccess(false)}>Next letter</button>}
        <button className={letter ? 'extra' : 'green'} onClick={() => back(justHatched)}>{justHatched ? 'Light up my market' : 'Back to market'}</button>
      </> : <>
        <div className="letterHeading">Letter {letter.number} of {mailLimit}<Stars count={'+'+mailStars}/></div>
        <p>{letter.text}</p>
        <div className="postChoices">
          {letter.choices.map(answer => <button key={answer} onClick={() => choose(answer)}>{answer}</button>)}
        </div>
        <p className="mailFeedback" role="status">{feedback}</p>
        <div className="mailTools">
          <button onClick={() => setFeedback(letter.hint)}><Lightbulb/> Hint</button>
          <button disabled={!canRead} onClick={readLetter}>{canRead ? <Volume2/> : <VolumeX/>} {canRead ? 'Read aloud' : 'Already read'}</button>
        </div>
        {voiceError && <small>This browser can’t read aloud.</small>}
      </>}
    </div>
  </div>
}

const spells = {
  dragon: ['✦', '#ffb342', [262,392,523,659,784]],
  unicorn: ['♥', '#ff89d5', [784,988,1175]],
  fountain: ['●', '#86f4ff', [1047,880,1319]],
  cottage: ['✿', '#ffd3ec', [659,784,988]],
  mooncat: ['☾', '#f5d8ff', [523,784,1047]],
  carousel: ['♫', '#fff477', [523,659,784,659,880,1047]],
  ...Object.fromEntries(trophies.map(t => [t.id, t.spell])),
}

function spellFor(game, id, extended = false) {
  if (spells[id]) return spells[id]
  if (!extended) return null
  const comp = companionProgress(game, id)
  return comp?.rank === 2 ? comp.spell : null
}

function Diorama({game, market, extended, selected, preview, select, move, toggleNight, spell, cast}) {
  const field = useRef(null)
  const drag = useRef(null)
  const [moving, setMoving] = useState(null)
  const positions = {...market.layout}
  if (preview) positions[selected] = preview
  if (moving) positions[moving.id] = moving.pos

  function point(e) {
    const r = field.current.getBoundingClientRect()
    return [(e.clientX - r.left) * 100 / r.width, (e.clientY - r.top) * 100 / r.height]
  }
  function start(e,id) {
    if (!e.isPrimary || e.button !== 0) return
    const [x,y] = point(e)
    drag.current = {id,x,y,origin:positions[id]}
    e.currentTarget.setPointerCapture(e.pointerId)
    select(id)
  }
  function slide(e) {
    if (!drag.current || !e.isPrimary) return
    const {id,x,y,origin:p} = drag.current
    const [u,v] = point(e)
    setMoving({id,pos:fit(p.x + u-x, p.y + v-y, p.size)})
  }
  function stop(e) {
    if (!e.isPrimary) return
    if (moving && e.type === 'pointerup') move(moving.id,moving.pos)
    drag.current = null
    setMoving(null)
  }
  function nudge(e,id,p) {
    const directions = {ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-4],ArrowDown:[0,4]}
    const offset = directions[e.key]
    if (!offset) return
    e.preventDefault()
    select(id)
    move(id,fit(p.x+offset[0],p.y+offset[1],p.size))
  }

  return <div ref={field} className={'diorama' + (market.night ? ' night' : '')}
    onClick={e => {
      if (selected && e.target === field.current) move(selected,fit(...point(e),positions[selected].size))
    }}>
    {market.night && <Lights/>}
    {Object.entries(positions).map(([id,p]) => {
      const item = decorById(id)
      if (!item) return null
      const comp = extended ? companionProgress(game, id) : null
      const trophy = isTrophy(id)
      const activeSpell = spellFor(game, id, extended)
      return <button key={id} aria-label={'Move ' + nameFor(item,market)}
        style={{left:p.x+'%',top:p.y+'%',width:p.size+'%',zIndex:id === selected ? 105 : Math.round(p.y)}}
        className={'prop prop-' + id + (selected === id ? ' picked' : '') + (item.group === 2 ? ' enchanted' : '') + (comp?.rank === 2 ? ' master' : '') + (trophy ? ' trophy' : '')}
        onClick={() => { select(id); if (activeSpell && market.layout[id]) cast(id) }} onKeyDown={e => nudge(e,id,p)}
        onPointerDown={e => start(e,id)} onPointerMove={slide} onPointerUp={stop} onPointerCancel={stop}>
        <Art name={artFor(id,market)}/>
      </button>
    })}
    {spell && positions[spell.id] && spellFor(game, spell.id, extended) && <div key={spell.tick} className="spellBurst" aria-hidden="true"
      style={{left:positions[spell.id].x+'%',top:positions[spell.id].y+'%',color:spellFor(game, spell.id, extended)[1]}}>
      {Array.from({length:16}, (_,i) => <i key={i} style={{'--angle':i*22.5+'deg','--reach':(3+i%4)+'em'}}>{spellFor(game, spell.id, extended)[0]}</i>)}
    </div>}
    {hatched(market) && <button className="nightToggle" onClick={toggleNight}>
      {market.night ? <><Sun/> Day</> : <><Moon/> Night</>}
    </button>}
    {preview && <span className="previewBadge">Preview</span>}
  </div>
}

export default function Market({game, setGame}) {
  const {market} = game
  const {available} = wallet(game)
  const [tab, setTab] = useState(0)
  const [selected, setSelected] = useState(null)
  const [preview, setPreview] = useState(null)
  const [mail, setMail] = useState(false)
  const [spell, setSpell] = useState(null)
  const item = decorById(selected)
  const onScene = market.layout[selected]
  const pos = preview ?? onScene
  const wish = catalog.find(entry => entry.id === market.wish)
  const earnedTrophies = unlockedTrophies(game)
  const extended = storyLevel(game) >= 2
  const selectedComp = extended && selected ? companionProgress(game, selected) : null
  const selectedTrophy = selected ? isTrophy(selected) : false

  function update(changes) {
    setGame(g => ({...g,market:{...g.market,...changes}}))
  }
  function select(id) {
    if (id === selected) return
    setSelected(id)
    if (!id) return setPreview(null)
    const entry = decorById(id)
    if (!entry) return setPreview(null)
    setTab(entry.group)
    setPreview(market.layout[id] ? null : openSpot(market,entry))
  }
  function move(id, position) {
    if (market.layout[id]) setGame(g => place(g,id,position))
    else setPreview(position)
  }
  function resize(by) {
    move(selected,fit(pos.x,pos.y,pos.size+by))
  }
  function cast(id) {
    const activeSpell = spellFor(game, id, extended)
    if (game.sound && activeSpell) chime(activeSpell[2])
    setSpell(prev => ({id,tick:(prev?.tick ?? 0)+1}))
  }
  function placeHere() {
    if (spellFor(game, selected, extended)) cast(selected)
    else if (game.sound) chime([587,740,880])
    setGame(g => place(g,selected,pos))
    setPreview(null)
  }
  function back(light = false) {
    stopReading()
    setMail(false)
    if (light) {
      setGame(g => {
        const spot = g.market.layout.nest ?? openSpot(g.market, catalog.find(it => it.id === 'nest'))
        return place({...g,market:{...g.market,night:true}},'nest',spot)
      })
      setPreview(null)
      setSelected('nest')
      setTab(1)
    }
  }
  const remaining = item ? item.price - available : 0
  return <div className="studio">
    <div className="studioHead">
      <h2>{mail ? 'Star Mail' : 'My market'}</h2>
      <Stars count={available}/>
      <button className="mailLink" onClick={() => mail ? back() : setMail(true)}>
        {mail ? <><ArrowLeft/> Market</> : <><Art name="letter"/>Star Mail</>}
      </button>
    </div>
    {mail ? <Mail game={game} setGame={setGame} back={back}/> :
    <div className="studioBody">
      <div className="workshop">
        <Diorama game={game} market={market} extended={extended} selected={selected} preview={preview} select={select} move={move} spell={spell} cast={cast}
          toggleNight={() => update({night:!market.night})}/>
        <div className="selection" aria-live="polite">
          {item ? <>
            <div className="itemHeading">
              <strong>{nameFor(item,market)}</strong>
              {selectedComp?.rank === 2 && <span className="tierBadge">★ {selectedComp.title}</span>}
              {selectedTrophy && <span className="tierBadge">★ Level {item.unlockLevel} Prize</span>}
              {!selectedTrophy && !owned(market,item) && <button aria-label="Save as star goal" aria-pressed={market.wish === selected}
                onClick={() => update({wish: market.wish === selected ? null : selected})}><Heart/></button>}
              <button className="clearPick" onClick={() => select(null)} aria-label="Clear selection"><X/></button>
            </div>
            <div className="itemTools">
              <button aria-label="Make smaller" disabled={pos.size <= 10} onClick={() => resize(-3)}><Minus/></button>
              <button aria-label="Make bigger" disabled={pos.size >= 25} onClick={() => resize(3)}><Plus/></button>
              {onScene ? <button className="storeAway" onClick={() => {setGame(g => putAway(g,selected)); select(null)}}>Put away</button>
                : !selectedTrophy && remaining > 0 && !owned(market,item) ? <button className="need" onClick={() => setMail(true)}>Need {remaining} more <Art icon name="star"/></button>
                : <button className="green" onClick={placeHere}>{selectedTrophy || owned(market,item) ? 'Place here' : <>Buy for <Stars count={item.price}/></>}</button>}
            </div>
            <small>{selectedComp?.rank === 2 ? selectedComp.quote + ' Tap for a cheer!'
              : selectedComp?.rank === 1 ? `${selectedComp.count}/${selectedComp.target} clean ${allSkills[selectedComp.skill]} orders to become ${selectedComp.title}!`
              : market.wish === selected ? 'Star goal saved! Each order earns one star.'
              : onScene && spellFor(game, selected, extended) ? 'Tap it for magic! Drag to move it.' : 'Drag or tap a spot to move it.'}</small>
          </> : <>
            <strong><Move/> Tap to preview. Drag to decorate!</strong>
            <small>Each order earns a star. Bought items are yours to keep.</small>
            {wish && <button className="wishLink" onClick={() => select(wish.id)}><Heart/> {wish.name} · {available >= wish.price ? 'Ready to buy!' : (wish.price-available)+' stars to go'}</button>}
          </>}
        </div>
      </div>
      <div className="catalog">
        <div className="modes">
          {sections.map((name,i) => <button key={name} aria-pressed={tab === i} onClick={() => {select(null); setTab(i)}}>{name}</button>)}
        </div>
        <div className="wares">
          {catalog.filter(entry => entry.group === tab).map(entry => {
            const name = nameFor(entry, market)
            const comp = extended ? companionProgress(game, entry.id) : null
            return <button key={entry.id} aria-label={name} aria-pressed={entry.id === selected} onClick={() => select(entry.id)}>
              <Art name={artFor(entry.id,market)}/>
              <span>{name}</span>
              {owned(market,entry) ? <small><Check/>{comp?.rank === 2 ? '★ Star' : market.layout[entry.id] ? 'Placed' : 'Yours'}</small>
                : <Stars count={entry.price}/>}
              {market.wish === entry.id && <Heart/>}
            </button>
          })}
          {tab === 2 && earnedTrophies.map(trophy => (
            <button key={trophy.id} className="trophyTile" aria-label={trophy.name} aria-pressed={trophy.id === selected} onClick={() => select(trophy.id)}>
              <Art name={artFor(trophy.id, market)}/>
              <span>{trophy.name}</span>
              <small><Check/>{market.layout[trophy.id] ? 'Placed' : 'Prize'}</small>
            </button>
          ))}
        </div>
        <button className="eggBanner" onClick={() => setMail(true)}>
          <Art name={artFor('nest',market)}/>
          <span>{hatched(market) ? 'Pipkin’s Star Mail' : 'What’s inside the egg?'}
            <small>{hatched(market) ? `${market.today}/3 letters delivered today` : `Solve ${3-market.letters} more ${market.letters === 2 ? 'letter' : 'letters'} to hatch it!`}</small>
          </span>
          <Art name="letter"/>
        </button>
      </div>
    </div>}
  </div>
}
