import Memory from './Memory.jsx'
import { TestResults, TestSummary } from './Test.jsx'
import { adventure, chapters } from './adventure.js'
import { resultTone, score, startTest } from './exam.js'
import { useRef, useEffect, useState } from 'react'
import { ArrowRight, Check, X, LockKeyhole, Volume2 } from 'lucide-react'
import { Art, Cookbook } from './Cooking.jsx'
import Market, { Stars } from './Market.jsx'
import { wallet } from './market.js'
import { recipeFor, dailyStages, recipes, servings, unlocked } from './recipes.js'
import { skills, stickers, levelFor, breaks } from './data.js'
import { dailyTotal, roundSize, total } from './schedule.js'

function Story({game, map = false}) {
  const story = adventure(game)
  return <section className="story">
    <div><Art icon name={story.art}/><strong>Level {story.level} · {story.title}</strong></div>
    <p>{story.text}</p>
    {story.stage === 4 && <div className="nextLevel">
      <Art icon name={story.next.art}/>Tomorrow · Level {story.level + 1} · {story.next.title}
    </div>}
    {map && <p className="fine">Chapter {story.chapter + 1} of {chapters.length}</p>}
    {map && <div className="storyMap">
      {chapters.map(({title,art},i) => <span key={art} aria-current={i === story.chapter ? 'step' : undefined}>
        <Art icon name={art} alt={title}/>
        {i < story.chapter || (i === story.chapter && story.stage === 4) ? <Check/> : i > story.chapter && <LockKeyhole/>}
      </span>)}
    </div>}
  </section>
}

function Progress({game, setMode, start, clearProgress}) {
  const [reviewDay, setReviewDay] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const confirmBox = useRef(null)
  const {results, day} = game
  useEffect(() => {
    if (confirmClear) confirmBox.current?.scrollIntoView({block:'nearest'})
  }, [confirmClear])
  const dates = [...new Set([day, ...results.map(r => r.day)])].sort().reverse()
  const count = results.filter(r => r.day === day).length
  const goal = dailyTotal(game)
  const clean = rows => rows.filter(r => r.clean).length
  const equations = results.filter(r => r.equationClean != null).slice(-10)
  return <>
    <h2>Progress</h2>
    {count >= goal && <TestSummary game={game} start={start}/>}
    <Story game={game} map/>
    <p>Today’s market · 10–15 min</p>
    <div className="rounds">
      {dailyStages(goal).map((name, i) =>
        <div key={name} className={count >= (i + 1) * roundSize ? 'finished' : ''}>
          {name} <strong>{Math.min(roundSize, Math.max(0, count - i * roundSize))} / {roundSize}</strong>
        </div>)}
    </div>
    {count < goal && <p className="fine">Finish today’s picnic to unlock tomorrow’s story level. After chapter {chapters.length}, the story starts again.</p>}
    {count < goal && <TestSummary game={game} start={start}/>}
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
      <thead><tr><th>Date</th><th>Orders</th><th>First try</th><th>Picnic</th><th>Test</th></tr></thead>
      <tbody>{dates.slice(0, 14).map(date => {
        const rows = results.filter(r => r.day === date)
        const picnic = rows.filter(r => r.test)
        const test = game.tests?.[date]
        return <tr key={date}><td>{date === day ? 'Today' : new Date(date + 'T12:00').toLocaleDateString('en', {month:'short', day:'numeric'})}</td>
          <td>{rows.length}</td><td>{clean(rows)} / {rows.length}</td>
          <td>{picnic.length ? clean(picnic) + ' / ' + picnic.length : '—'}</td>
          <td>{test ? <button className={'pastScore result-' + resultTone(test.answers)} aria-expanded={reviewDay === date} onClick={() => setReviewDay(reviewDay === date ? null : date)}>{score(test.answers)} / {test.answers.length}</button> : '—'}</td></tr>
      })}</tbody>
    </table>
    {game.tests?.[reviewDay] && <TestResults key={reviewDay} test={game.tests[reviewDay]}/>}
    <p className="fine">Picnic scores count first tries without hints. Test scores count locked answers only. Progress stays in this browser.</p>
    {confirmClear ? <div ref={confirmBox} className="resetConfirm" role="alertdialog" aria-label="Confirm clearing progress">
      <p>Erase all orders, test results, story progress, and rewards in this browser? You’ll start again at Level 1.</p>
      <div className="resetActions">
        <button className="soft" onClick={() => setConfirmClear(false)}>Keep progress</button>
        <button className="danger" onClick={clearProgress}>Yes, clear progress</button>
      </div>
    </div> : <button className="extra resetLink" onClick={() => setConfirmClear(true)}>Clear progress</button>}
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

export default function Panels({game, setGame, panel, close, show, pin, next, listen, setMode, pick, clearProgress}) {
  const dialog = useRef(null)
  const {step, index, day, results} = game
  const goal = dailyTotal(game)
  const halfway = step === 'break' && index + 1 === 2 * roundSize
  const mode = panel || (halfway && !game.rested ? 'memory' : step)
  function start() {
    close()
    setGame(startTest(game))
  }
  const earned = results.filter(r => r.reward).length
  const sticker = (earned - 1) % stickers.length
  const lastRound = results.slice(-roundSize)
  const challenge = index + 1 === goal - roundSize
  const combined = challenge && goal === total
  const dish = recipeFor(game.trip)
  const newDish = results.at(-1)?.dish && servings(results) <= recipes.length - 2 ? recipes[unlocked(results)-1] : null
  const firstBreak = index + 1 === roundSize
  const activity = breaks[(Number(day.replaceAll('-', '')) + Math.floor(index / roundSize) * 2) % breaks.length]
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    el.scrollTop = 0
    return () => el.close()
  }, [mode])
  return <dialog ref={dialog} aria-labelledby="panel" className={mode} onCancel={e => {e.preventDefault(); if (panel) close()}}
    onClick={e => {if (e.target === dialog.current && panel) close()}}>
    <div className="sheet" id="panel">
      {panel && <button className="close" aria-label="Close" onClick={close}><X/></button>}
      {mode === 'decorate' && <Market game={game} setGame={setGame}/>}
      {mode === 'progress' && <Progress game={game} setMode={setMode} start={start} clearProgress={clearProgress}/>}
      {mode === 'book' && <Cookbook game={game} pick={index < roundSize ? pick : null}/>}
      {mode === 'stickers' && <Album game={game} earned={earned} pin={pin}/>}
      {mode === 'memory' && <Memory game={game} level={adventure(game).level} finish={() => setGame({...game, rested:true})}/>}
      {mode === 'break' && <Story game={game}/>}
      {mode === 'break' && firstBreak && <>
        <Cookbook game={game} pick={pick} choosing/>
        <button className="green" onClick={next}>Go shopping <ArrowRight/></button>
      </>}
      {mode === 'break' && !firstBreak && <>
        <Art name={challenge ? dish.id : 'basket'} className="prize"/>
        <h2>{combined ? 'Cook for the picnic!' : challenge ? 'Picnic challenge!' : 'Off to the kitchen!'}</h2>
        <p>{combined ? 'Make ' + dish.name.toLowerCase() + ' and serve the picnic. Finish 5 orders to earn a sticker!'
          : challenge ? 'Your ' + dish.name.toLowerCase() + ' will be the star of the picnic. Finish 5 orders to earn a sticker!'
          : 'You have the ingredients and ' + game.trip.cash + '¢ left. Let’s make ' + dish.name.toLowerCase() + '!'}</p>
        {challenge && !combined && <p className="fine">{activity}</p>}
        <button className="soft" onClick={() => listen(adventure(game).text + (challenge && !combined ? ' ' + activity : ''))}><Volume2/>Read aloud</button>
        <button className="green" onClick={next}>{challenge && !combined ? 'Start challenge' : 'Let’s cook'} <ArrowRight/></button>
      </>}
      {mode === 'reward' && <>
        <h2>{index + 1 === goal ? 'Challenge complete!' : 'Bonus complete!'}</h2>
        {index + 1 === goal && <Story game={game}/>}
        <p className="unlock"><Art name={'sticker'+sticker}/>You earned {stickers[sticker]}!</p>
        {newDish && <p className="unlock"><Art name={newDish.id}/>New recipe unlocked! {newDish.name}</p>}
        <p className="score"><Check/> All 5 served · {lastRound.filter(r => r.clean).length} on your first try without hints</p>
        {!game.tests?.[day] && <TestSummary game={game} start={start}/>}
        <button className="soft" onClick={() => show('progress')}>{game.tests?.[day] ? 'Test results & progress' : 'See progress'}</button>
        <button className="soft" onClick={() => show('stickers')}>Sticker book <ArrowRight/></button>
        <button className="shopLink" onClick={() => show('decorate')}>Decorate <Stars count={wallet(game).available}/></button>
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
