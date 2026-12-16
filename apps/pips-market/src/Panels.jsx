import { useRef, useEffect } from 'react'
import { ArrowRight, Check, X, LockKeyhole, Volume2 } from 'lucide-react'
import { Art } from './Counter.jsx'
import { skills, stickers, roundSize, practiceSize, total, levelFor, breaks } from './data.js'

function Progress({game}) {
  const {results, day} = game
  const dates = [...new Set([day, ...results.map(r => r.day)])].sort().reverse()
  const count = results.filter(r => r.day === day).length
  const clean = rows => rows.filter(r => r.clean).length
  return <>
    <h2>Progress</h2>
    <p>Today’s market · 10–15 min</p>
    <div className="rounds">
      {['Round 1', 'Round 2', 'Round 3', 'Challenge'].map((name, i) =>
        <div key={name} className={count >= (i + 1) * roundSize ? 'finished' : ''}>
          {name} <strong>{Math.min(roundSize, Math.max(0, count - i * roundSize))} / {roundSize}</strong>
        </div>)}
    </div>
    <h3>First try, without hints</h3>
    <p className="fine">Last 10 orders per skill. Each skill adapts across four levels based on the last six tries. Listening to a reading clue counts as help. Hearing a spelling word is part of the game.</p>
    {Object.entries(skills).map(([id, skill]) => {
      const rows = results.filter(r => r.skill === id).slice(-10)
      return <div className="skill" key={id}>
        <div>{skill} <small>Level {levelFor(results, id)}</small></div>
        <div className="dots">{Array.from({length:10}, (_, i) =>
          <i key={i} className={!rows[i] ? '' : rows[i].clean ? 'clean' : 'guided'} />)}</div>
        <span>{clean(rows)} / {rows.length}</span>
      </div>
    })}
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
    <p>{earned} earned · {game.results.length} stars</p>
  </>
}

export default function Panels({game, panel, close, show, pin, next, listen}) {
  const dialog = useRef(null)
  const {step, index, day, results} = game
  const mode = panel || step
  const earned = results.filter(r => r.reward).length
  const sticker = (earned - 1) % stickers.length
  const lastRound = results.slice(-roundSize)
  const challenge = index + 1 === practiceSize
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
      {mode === 'progress' && <Progress game={game}/>}
      {mode === 'stickers' && <Album game={game} earned={earned} pin={pin}/>}
      {mode === 'break' && <>
        <Art name={challenge ? 'gift' : 'star'} className="prize"/>
        <h2>{challenge ? 'Market challenge!' : 'Time to play together!'}</h2>
        <p>{activity}</p>
        <button className="soft" onClick={() => listen(activity)}><Volume2/>Read aloud</button>
        <p>{challenge ? 'Ready for 5 special orders? Finish them to win a sticker!' : 'When you’re ready, there are more friends to help.'}</p>
        <button className="green" onClick={next}>{challenge ? 'Start challenge' : 'Keep playing'} <ArrowRight/></button>
      </>}
      {mode === 'reward' && <>
        <Art name={'sticker'+sticker} className="prize"/>
        <h2>{index + 1 === total ? 'Challenge complete!' : 'Bonus complete!'}</h2>
        <p>You earned {stickers[sticker]}!</p>
        <p className="score"><Check/> All 5 served · {lastRound.filter(r => r.clean).length} on your first try without hints</p>
        <button className="green" onClick={() => show('stickers')}>Sticker book <ArrowRight/></button>
        <button className="soft" onClick={() => show('progress')}>See progress</button>
        <p>All done for today. See you tomorrow!</p>
        <button className="extra" onClick={next}>Play 5 more</button>
      </>}
    </div>
  </dialog>
}
