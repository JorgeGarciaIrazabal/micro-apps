import { useRef, useEffect } from 'react'
import { ArrowRight, Check, X, LockKeyhole, Volume2 } from 'lucide-react'
import { Art, Cookbook } from './Cooking.jsx'
import Market, { Stars } from './Market.jsx'
import { wallet } from './market.js'
import { recipeFor, stages, recipes, servings, unlocked } from './recipes.js'
import { skills, stickers, roundSize, practiceSize, total, levelFor, breaks } from './data.js'

function Progress({game, setMode}) {
  const {results, day} = game
  const dates = [...new Set([day, ...results.map(r => r.day)])].sort().reverse()
  const count = results.filter(r => r.day === day).length
  const clean = rows => rows.filter(r => r.clean).length
  const equations = results.filter(r => r.equationClean != null).slice(-10)
  return <>
    <h2>Progress</h2>
    <p>Today’s market · 10–15 min</p>
    <div className="rounds">
      {stages.map((name, i) =>
        <div key={name} className={count >= (i + 1) * roundSize ? 'finished' : ''}>
          {name} <strong>{Math.min(roundSize, Math.max(0, count - i * roundSize))} / {roundSize}</strong>
        </div>)}
    </div>
    <p className="fine">Earn 30¢ at the stall, shop for ingredients and cook a dish. The picnic is your five-order challenge.</p>
    <p className="fine">Star Mail · {game.market.today} of 3 delivered today. Bonus puzzles earn stars separately from order scores.</p>
    <h3>Difficulty</h3>
    <div className="modes">
      {['Practice', 'Stretch', 'Expert'].map(mode =>
        <button key={mode} aria-pressed={game.mode === mode} onClick={() => setMode(mode)}>{mode}</button>)}
    </div>
    <p className="fine">{game.mode === 'Expert' ? 'Level 6 for every skill.' : game.mode === 'Stretch'
      ? 'Adaptive levels 4–6 with story problems and reading passages.'
      : 'Adaptive levels 1–4 with shorter clues and simpler math.'} An order already in progress stays the same.</p>
    <h3>First try, without hints</h3>
    <p className="fine">Last 10 orders per skill. Listening to a reading clue counts as help. Hearing a spelling word is part of the game.</p>
    {Object.entries(skills).map(([id, skill]) => {
      const rows = results.filter(r => r.skill === id).slice(-10)
      return <div className="skill" key={id}>
        <div>{skill} <small>Level {levelFor(results, id, game.mode)}</small></div>
        <div className="dots">{Array.from({length:10}, (_, i) =>
          <i key={i} className={!rows[i] ? '' : rows[i].clean ? 'clean' : 'guided'} />)}</div>
        <span>{clean(rows)} / {rows.length}</span>
      </div>
    })}
    <div className="skill">
      <div>Matching equations</div>
      <div className="dots">{Array.from({length:10}, (_, i) =>
        <i key={i} className={!equations[i] ? '' : equations[i].equationClean ? 'clean' : 'guided'} />)}</div>
      <span>{equations.filter(r => r.equationClean).length} / {equations.length}</span>
    </div>
    <p className="legend"><i className="clean"/>First try <i className="guided"/>Hint or retry</p>
    <h3>Recent days</h3>
    <table>
      <thead><tr><th>Date</th><th>Orders</th><th>First try</th><th>Challenge</th></tr></thead>
      <tbody>{dates.slice(0, 14).map(date => {
        const rows = results.filter(r => r.day === date)
        const test = rows.filter(r => r.test)
        return <tr key={date}><td>{date === day ? 'Today' : new Date(date + 'T12:00').toLocaleDateString('en', {month:'short', day:'numeric'})}</td>
          <td>{rows.length}</td><td>{clean(rows)} / {rows.length}</td>
          <td>{test.length ? clean(test) + ' / ' + test.length : '—'}</td></tr>
      })}</tbody>
    </table>
    <p className="fine">Challenge scores count first tries without hints. A sticker is yours once you finish all five, even with help. Progress stays in this browser.</p>
  </>
}

function Album({game, earned, pin}) {
  return <>
    <h2>Sticker book</h2>
    <p>{earned ? 'Tap a sticker to put it on your stall!' : 'Finish the market challenge to win a sticker!'}</p>
    <div className="album">
      {stickers.map((name, i) => {
        const copies = Math.ceil((earned - i) / stickers.length)
        return <button key={name} disabled={copies <= 0} aria-pressed={game.pin === i} onClick={() => pin(i)}>
          {copies > 0 ? <><Art name={'sticker' + i}/>{name}{copies > 1 && ' ×' + copies}</> : <><LockKeyhole/>Sticker {i + 1}</>}
        </button>
      })}
    </div>
    <p>{earned} stickers · {wallet(game).earned} stars earned</p>
  </>
}

export default function Panels({game, setGame, panel, close, show, pin, next, listen, setMode, pick}) {
  const dialog = useRef(null)
  const {step, index, day, results} = game
  const mode = panel || step
  const earned = results.filter(r => r.reward).length
  const sticker = (earned - 1) % stickers.length
  const lastRound = results.slice(-roundSize)
  const challenge = index + 1 === practiceSize
  const dish = recipeFor(game.trip)
  const newDish = results.at(-1)?.dish && servings(results) <= recipes.length - 2 ? recipes[unlocked(results)-1] : null
  const firstBreak = index + 1 === roundSize
  const activity = breaks[(Number(day.replaceAll('-', '')) + Math.floor(index / roundSize) * 2) % breaks.length]
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [mode])
  return <dialog ref={dialog} aria-labelledby="panel" className={mode} onCancel={e => {e.preventDefault(); if (panel) close()}}
    onClick={e => {if (e.target === dialog.current && panel) close()}}>
    <div className="sheet" id="panel">
      {panel && <button className="close" aria-label="Close" onClick={close}><X/></button>}
      {mode === 'decorate' && <Market game={game} setGame={setGame}/>}
      {mode === 'progress' && <Progress game={game} setMode={setMode}/>}
      {mode === 'book' && <Cookbook game={game} pick={index < roundSize ? pick : null}/>}
      {mode === 'stickers' && <Album game={game} earned={earned} pin={pin}/>}
      {mode === 'break' && firstBreak && <>
        <Cookbook game={game} pick={pick} choosing/>
        <button className="green" onClick={next}>Go shopping <ArrowRight/></button>
      </>}
      {mode === 'break' && !firstBreak && <>
        <Art name={challenge ? dish.id : 'basket'} className="prize"/>
        <h2>{challenge ? 'Picnic challenge!' : 'Off to the kitchen!'}</h2>
        <p>{challenge ? 'Your ' + dish.name.toLowerCase() + ' will be the star of the picnic. Finish 5 orders to earn a sticker!'
          : 'You have the ingredients and ' + game.trip.cash + '¢ left. Let’s make ' + dish.name.toLowerCase() + '!'}</p>
        <p className="fine">{activity}</p>
        <button className="soft" onClick={() => listen(activity)}><Volume2/>Read aloud</button>
        <button className="green" onClick={next}>{challenge ? 'Start challenge' : 'Let’s cook'} <ArrowRight/></button>
      </>}
      {mode === 'reward' && <>
        <Art name={'sticker'+sticker} className="prize"/>
        <h2>{index + 1 === total ? 'Challenge complete!' : 'Bonus complete!'}</h2>
        <p>You earned {stickers[sticker]}!</p>
        {newDish && <p className="unlock"><Art name={newDish.id}/>New recipe unlocked! {newDish.name}</p>}
        <p className="score"><Check/> All 5 served · {lastRound.filter(r => r.clean).length} on your first try without hints</p>
        <button className="green" onClick={() => show('stickers')}>Sticker book <ArrowRight/></button>
        <button className="shopLink" onClick={() => show('decorate')}>Decorate <Stars count={wallet(game).available}/></button>
        <button className="soft" onClick={() => show('progress')}>See progress</button>
        <p>All done for today. See you tomorrow!</p>
        <button className="extra" onClick={() => show('again')}>Cook again · 5 orders</button>
      </>}
      {mode === 'again' && <>
        <Cookbook game={game} pick={pick}/>
        <button className="green" onClick={() => next(dish.id)}>Go shopping <ArrowRight/></button>
      </>}
    </div>
  </dialog>
}
