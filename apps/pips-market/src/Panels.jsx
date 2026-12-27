import Memory from './Memory.jsx'
import { TestResults, TestSummary } from './Test.jsx'
import { adventure, chapters } from './adventure.js'
import { currentTest, resultTone, score, startTest, testKey, testsForDay } from './exam.js'
import { useRef, useEffect, useState } from 'react'
import { ArrowRight, Check, X, LockKeyhole, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Art, Cookbook } from './Cooking.jsx'
import Market, { Stars } from './Market.jsx'
import { canReadOrder } from './game.js'
import { trophies, wallet } from './market.js'
import { recipeFor, dailyStages, recipes, servings, unlocked } from './recipes.js'
import { allSkills, extraSkills, skills, skillUnlockLevel, stickers, levelFor, breaks } from './data.js'
import { dailyTotal, roundSize, runResults, total } from './schedule.js'

function Story({game, map = false, redoLevel}) {
  const story = adventure(game)
  const todayDone = game.results.some(r => r.day === game.day && r.reward && !r.replay)
  const chapterDone = i => story.replay
    ? (i === 0 || i < story.unlockedChapter || (i === story.unlockedChapter && todayDone))
    : (i < story.chapter || (i === story.chapter && story.stage === 4))
  const chapterLocked = i => story.replay ? i > story.unlockedChapter : i > story.chapter
  return <section className="story">
    <div><Art icon name={story.art}/><strong>Level {story.level} · {story.title}</strong></div>
    <p>{story.text}</p>
    {story.stage === 4 && !story.replay && <div className="nextLevel">
      <Art icon name={story.next.art}/>Tomorrow · Level {story.level + 1} · {story.next.title}
    </div>}
    {story.stage === 4 && story.replay && <div className="nextLevel">
      <Art icon name={chapters[story.unlockedChapter].art}/>Your story · Level {story.unlockedLevel} · {chapters[story.unlockedChapter].title}
    </div>}
    {map && <p className="fine">Chapter {story.chapter + 1} of {chapters.length}</p>}
    {map && <div className="storyMap">
      {chapters.map(({title,art},i) => <span key={art} aria-current={i === story.chapter ? 'step' : undefined}>
        <Art icon name={art} alt={title}/>
        {chapterDone(i) ? <Check/> : chapterLocked(i) && <LockKeyhole/>}
      </span>)}
    </div>}
    {map && redoLevel && <div className="storyActions">
      <button className="soft" onClick={() => redoLevel(1)}><RotateCcw/> Redo Level 1</button>
      {story.replay && <button className="soft" onClick={() => redoLevel(null)}>Play Level {story.unlockedLevel} <ArrowRight/></button>}
    </div>}
    {map && redoLevel && <p className="fine">Start a fresh Level 1 run (3 sets of 5 orders + test) anytime without erasing your progress.</p>}
  </section>
}

function Progress({game, setMode, start, clearProgress, redoLevel, retryQuestion, reviewKey, setReviewKey}) {
  const [confirmClear, setConfirmClear] = useState(false)
  const confirmBox = useRef(null)
  const reviewBox = useRef(null)
  const {results, day} = game
  useEffect(() => {
    if (confirmClear) confirmBox.current?.scrollIntoView({block:'nearest'})
  }, [confirmClear])
  useEffect(() => {
    if (reviewKey && game.tests?.[reviewKey]) reviewBox.current?.scrollIntoView({block:'nearest'})
  }, [reviewKey])
  const dates = [...new Set([day, ...results.map(r => r.day)])].sort().reverse()
  const count = runResults(game).length
  const goal = dailyTotal(game)
  const story = adventure(game)
  const clean = rows => rows.filter(r => r.clean).length
  const equations = results.filter(r => r.equationClean != null).slice(-10)
  const completedDays = new Set(results.filter(r => r.day && r.reward && !r.replay).map(r => r.day)).size
  const showExtended = story.level >= 2
  const visibleSkills = showExtended ? [
    ...Object.entries(skills),
    ...Object.entries(extraSkills).filter(([id]) => story.unlockedLevel >= skillUnlockLevel[id] || results.some(r => r.skill === id)),
  ] : Object.entries(skills)
  const upcomingSkills = showExtended
    ? Object.entries(extraSkills).filter(([id]) => story.unlockedLevel < skillUnlockLevel[id] && !results.some(r => r.skill === id))
    : []
  const masteryLabel = rows => {
    if (!rows.length) return { text: 'New', cls: 'new' }
    const rate = clean(rows) / rows.length
    if (rows.length >= 4 && rate >= 0.85) return { text: 'Mastered ★', cls: 'mastered' }
    if (rows.length >= 2 && rate >= 0.65) return { text: 'Strong', cls: 'strong' }
    return { text: 'Growing', cls: 'growing' }
  }
  return <>
    <h2>Progress</h2>
    <TestSummary game={game} start={start} onRetry={i => retryQuestion(testKey(game), i)}/>
    <Story game={game} map redoLevel={redoLevel}/>
    {showExtended && <div className="milestones" aria-label={completedDays + ' market days completed'}>
      <span>Market days: <strong>{completedDays}</strong></span>
      <div className="milestoneBadges">
        {[1, 3, 7, 14, 30].map(goalDays => (
          <span key={goalDays} className={completedDays >= goalDays ? 'hit' : ''}>
            {completedDays >= goalDays ? '★' : ''} {goalDays}d
          </span>
        ))}
      </div>
    </div>}
    <p>{game.replayLevel != null ? `Level ${game.replayLevel} · 10–15 min` : 'Today’s market · 10–15 min'}</p>
    <div className="rounds">
      {dailyStages(goal).map((name, i) =>
        <div key={name} className={count >= (i + 1) * roundSize ? 'finished' : ''}>
          {name} <strong>{Math.min(roundSize, Math.max(0, count - i * roundSize))} / {roundSize}</strong>
        </div>)}
    </div>
    {count < goal && <p className="fine">{story.replay
      ? 'Finish all 3 sets of 5 orders for a sticker, or take the 6-question test above anytime. Your story progress stays saved.'
      : `Finish today’s picnic to unlock tomorrow’s story level, or take the 6-question test above anytime. After chapter ${chapters.length}, the story starts again.`}</p>}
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
    {visibleSkills.map(([id, skill]) => {
      const rows = results.filter(r => r.skill === id).slice(-10)
      const badge = masteryLabel(rows)
      return <div className="skill" key={id}>
        <div>{skill} <small>Level {levelFor(results, id, game.mode)}{showExtended && <> · <em className={'mastery ' + badge.cls}>{badge.text}</em></>}</small></div>
        <div className="dots">{Array.from({length:10}, (_, i) =>
          <i key={i} className={!rows[i] ? '' : rows[i].clean ? 'clean' : 'guided'} />)}</div>
        <span>{clean(rows)} / {rows.length}</span>
      </div>
    })}
    {upcomingSkills.length > 0 && (
      <p className="fine upcomingSkills">
        Unlocking next: {upcomingSkills.map(([id, name]) => `Level ${skillUnlockLevel[id]} ${name}`).join(' · ')}
      </p>
    )}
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
        const dayTests = testsForDay(game.tests, date)
        return <tr key={date}><td>{date === day ? 'Today' : new Date(date + 'T12:00').toLocaleDateString('en', {month:'short', day:'numeric'})}</td>
          <td>{rows.length}</td><td>{clean(rows)} / {rows.length}</td>
          <td>{picnic.length ? clean(picnic) + ' / ' + picnic.length : '—'}</td>
          <td>{dayTests.length ? <div className="dayScores">{dayTests.map(({key, answers}) =>
            <button key={key} className={'pastScore result-' + resultTone(answers)} aria-expanded={reviewKey === key}
              onClick={() => setReviewKey(reviewKey === key ? null : key)}>{score(answers)} / {answers.length}</button>
          )}</div> : '—'}</td></tr>
      })}</tbody>
    </table>
    {game.tests?.[reviewKey] && <div ref={reviewBox}>
      <TestResults key={reviewKey} test={game.tests[reviewKey]} onRetry={i => retryQuestion(reviewKey, i)}/>
    </div>}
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

export default function Panels({game, setGame, panel, close, show, pin, next, listen, setMode, pick, clearProgress, redoLevel, retryQuestion, reviewKey, setReviewKey}) {
  const dialog = useRef(null)
  const {step, index, day, results} = game
  const goal = dailyTotal(game)
  const halfway = step === 'break' && index + 1 === 2 * roundSize
  const mode = panel || (halfway && !game.rested ? 'memory' : step)
  const doneTest = currentTest(game)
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
  const story = adventure(game)
  const newTrophy = !story.replay && index + 1 === goal
    ? trophies.find(t => t.unlockLevel === story.level)
    : null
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
      {mode === 'progress' && <Progress game={game} setMode={setMode} start={start} clearProgress={clearProgress} redoLevel={redoLevel} retryQuestion={retryQuestion} reviewKey={reviewKey} setReviewKey={setReviewKey}/>}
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
        <button className="soft" disabled={!canReadOrder(game)} onClick={() => listen(adventure(game).text + (challenge && !combined ? ' ' + activity : ''))}>
          {canReadOrder(game) ? <Volume2/> : <VolumeX/>}{canReadOrder(game) ? 'Read aloud' : 'Already read'}
        </button>
        <button className="green" onClick={next}>{challenge && !combined ? 'Start challenge' : 'Let’s cook'} <ArrowRight/></button>
      </>}
      {mode === 'reward' && <>
        <h2>{index + 1 === goal ? 'Challenge complete!' : 'Bonus complete!'}</h2>
        {index + 1 === goal && <Story game={game}/>}
        <p className="unlock"><Art name={'sticker'+sticker}/>You earned {stickers[sticker]}!</p>
        {newTrophy && <p className="unlock trophyUnlock"><Art name={newTrophy.art}/>Golden Market Prize unlocked: {newTrophy.name}!</p>}
        {newDish && <p className="unlock"><Art name={newDish.id}/>New recipe unlocked! {newDish.name}</p>}
        <p className="score"><Check/> All 5 served · {lastRound.filter(r => r.clean).length} on your first try without hints</p>
        {!doneTest && <TestSummary game={game} start={start} onRetry={i => retryQuestion(testKey(game), i)}/>}
        <button className="soft" onClick={() => show('progress')}>{doneTest ? 'Test results & progress' : 'See progress'}</button>
        <button className="soft" onClick={() => show('stickers')}>Sticker book <ArrowRight/></button>
        <button className="shopLink" onClick={() => show('decorate')}>Decorate <Stars count={wallet(game).available}/></button>
        <p>{game.replayLevel != null ? 'Want another full round of Level 1?' : 'All done for today. See you tomorrow!'}</p>
        <div className="rewardActions">
          <button className="soft" onClick={() => redoLevel(1)}><RotateCcw/> Redo Level 1</button>
          <button className="extra" onClick={() => show('again')}>Cook again · 5 orders</button>
        </div>
      </>}
      {mode === 'again' && <>
        <Cookbook game={game} pick={pick}/>
        <button className="green" onClick={() => next(dish.id)}>Go shopping <ArrowRight/></button>
      </>}
    </div>
  </dialog>
}
