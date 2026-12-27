import { RetryTest, Test } from './Test.jsx'
import { adventure } from './adventure.js'
import { closeRetry, startRetry, testKey } from './exam.js'
import { prepareVoice, speak, spokenPrompt, stopReading } from './voice.js'
import { useEffect, useState } from 'react'
import { ArrowRight, ChartNoAxesColumn, Check, Lightbulb, Pointer, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import Counter from './Counter.jsx'
import { Art } from './Cooking.jsx'
import Panels from './Panels.jsx'
import { MarketEdges, Stars } from './Market.jsx'
import { activeBuddyFor, artFor, catalog, wallet } from './market.js'
import { stages, stageFor } from './recipes.js'
import { check, hint, localDay, praise, visualHintFor } from './data.js'
import { dailyTotal, roundSize, runId, total } from './schedule.js'
import { advance, canReadOrder, changeMode, chime, choosingEquation, complete, loadGame, markOrderRead, matchEquation, newDay, replayLevel, resetProgress, storageKey } from './game.js'

function Header({game, show, toggleSound}) {
  const {index, step, sound} = game
  const dayGoal = dailyTotal(game)
  const bonus = index >= dayGoal
  const goal = bonus ? roundSize : dayGoal
  const position = bonus ? index % roundSize : index
  const done = position + (step === 'play' ? 0 : 1)
  const stage = stages[stageFor(index, dayGoal)]
  return <header>
    <h1><Art icon name="stall"/>Pip’s Market</h1>
    <button className="meter" onClick={() => show('progress')} aria-label={'Daily progress, ' + done + ' of ' + goal + ' orders completed'}>
      <span>{stage} · {index % roundSize + 1}/{roundSize}</span>
      <div className="track"><div style={{width: done / goal * 100 + '%'}}/></div>
      <Art icon name="gift"/>
    </button>
    <nav>
      <button className="shopLink" aria-label="Decorate market" onClick={() => show('decorate')}>
        Decorate <Stars count={wallet(game).available}/>
      </button>
      <button className="navButton" onClick={() => show('book')} aria-label="Cookbook"><Art icon name="book"/><span>Recipes</span></button>
      <button className="navButton" onClick={() => show('stickers')} aria-label="Sticker book"><Art icon name="star"/><span>Stickers</span></button>
      <button className="navButton" onClick={() => show('progress')} aria-label="Progress"><ChartNoAxesColumn/><span>Progress</span></button>
      <button className="sound" onClick={toggleSound} aria-label={sound ? 'Mute sound' : 'Turn on sound'}>{sound ? <Volume2/> : <VolumeX/>}</button>
    </nav>
  </header>
}

function Request({text}) {
  return text.split(/(\d+\/\d+|\d+:\d{2}|\d+ (?:apples?|pears?|strawberr(?:ies|y)|coins?|cents?|donuts?|cookies?|croissants?|fruits?|rows?|minutes?|boxes?|stalls?)|\d+ (?:more|fewer) \w+)/).map((part, i) => {
    if (i % 2 === 0) return part
    const type = part.includes('apple') ? 'apple' : part.includes('pear') ? 'pear' : part.includes('strawberr') ? 'berry' : ''
    return <strong key={i} className={type}>{part}</strong>
  })
}

const question = 'Which equation matches the story?'

function requestFor(game) {
  return spokenPrompt(game.order) + (choosingEquation(game) ? ' ' + question : '')
}

export default function App() {
  const [game, setGame] = useState(loadGame)
  const [panel, setPanel] = useState(null)
  const [reviewKey, setReviewKey] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [warning, setWarning] = useState('')
  const [hintStep, setHintStep] = useState(0)
  const {order, step, items, undo, sound, index} = game
  const solved = step === 'solved'
  const canRead = canReadOrder(game)
  const wish = catalog.find(entry => entry.id === game.market.wish)
  const matching = choosingEquation(game)
  const story = adventure(game)
  const buddy = story.level >= 2 ? activeBuddyFor(game, order.skill) : null
  const goal = dailyTotal(game)
  const opening = solved && index === 0
  const storyMoment = opening || (solved && goal === total && index === goal - 2)
  const prompt = storyMoment ? story.text : solved ? praise(order, items) : order.prompt

  useEffect(() => {
    setHintStep(0)
  }, [order, matching, step])

  useEffect(() => {
    if (!sound || game.testing || game.retry || panel) return
    if (step === 'play' && canReadOrder(game)) prepareVoice(requestFor(game))
    return () => prepareVoice(null)
  }, [sound, game.testing, game.retry, panel, step, order, matching, game.heard])

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(game)) }
    catch { setWarning('Saving is off in this browser. Keep this tab open to play.') }
  }, [game])
  useEffect(() => {
    function refresh() {
      if (game.day !== localDay()) {
        stopReading()
        setGame(prev => newDay(prev))
        setPanel(null)
        setReviewKey(null)
        setFeedback('')
      }
    }
    window.addEventListener('focus', refresh)
    const timer = setInterval(refresh, 60000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [game.day])
  useEffect(() => {
    if (!warning) return
    const timeout = setTimeout(() => setWarning(''), 4500)
    return () => clearTimeout(timeout)
  }, [warning])

  function say(text, onStart, onError) {
    speak(text, () => {
      setWarning('Read-aloud isn’t available in this browser.')
      onError?.()
    }, onStart)
  }
  function listen(text, readingHelp = false) {
    if (!canReadOrder(game)) return
    const currentOrder = order
    const currentStep = step
    setGame(prev => {
      const marked = markOrderRead(prev)
      return marked.sound ? marked : { ...marked, sound: true }
    })
    say(
      text,
      readingHelp ? () => setGame(prev =>
        prev.order === currentOrder && prev.step === 'play' ? {...prev, helped:true} : prev) : undefined,
      () => setGame(prev =>
        prev.order === currentOrder && prev.step === currentStep ? {...prev, heard:false} : prev),
    )
  }
  function readOrder() {
    const request = solved ? (storyMoment ? praise(order, items) + ' ' + prompt : prompt) : requestFor(game)
    listen(feedback ? request + ' ' + feedback : request, !solved && order.skill === 'read')
  }
  function toggleSound() {
    stopReading()
    if (!sound) chime([500, 750])
    setGame({...game, sound:!sound, read:false})
  }
  function show(name) {
    stopReading()
    setPanel(name)
  }
  function clearProgress() {
    try { localStorage.removeItem(storageKey) } catch { /* Storage may be unavailable in private windows. */ }
    show(null)
    setReviewKey(null)
    setFeedback('')
    setGame(prev => resetProgress(prev))
  }
  function redoLevel(level = 1) {
    show(null)
    setReviewKey(null)
    setFeedback('')
    setGame(prev => replayLevel(prev, level))
  }
  function retryQuestion(key, questionIndex) {
    stopReading()
    setPanel(null)
    setFeedback('')
    setGame(prev => startRetry(prev, key, questionIndex))
  }
  function backToResults() {
    const key = game.retry?.key
    stopReading()
    setGame(prev => closeRetry(prev))
    setReviewKey(key && key !== testKey(game) ? key : null)
    setPanel('progress')
  }
  function change(updated, revert = false) {
    if (step !== 'play') return
    if (sound) chime([updated.length > items.length ? 480 + updated.length * 35 : 330])
    setGame({...game, items: updated, undo: revert ? undo.slice(0, -1) : [...undo.slice(-30), items]})
    setFeedback('')
  }
  function help(message, isHint) {
    setGame({...game, helped: game.helped || isHint, tries: game.tries + (isHint ? 0 : 1)})
    setFeedback(message)
    if (sound) chime(isHint ? [660, 826] : [425, 360])
  }
  function requestHint() {
    if (story.level <= 1 || matching) {
      if (matching) setHintStep(s => Math.max(1, s))
      return help(matching ? order.equation.clue : hint(order, items), true)
    }
    if (hintStep === 0) {
      setHintStep(1)
      return help(visualHintFor(order, items) || hint(order, items), true)
    }
    setHintStep(2)
    return help(hint(order, items), true)
  }
  function serve() {
    if (matching) {
      if (!items.length) return help('Choose an equation first.', false)
      const updated = matchEquation(game)
      if (updated === game) return help(order.equation.clue, false)
      if (sound) chime([523, 784])
      setGame(updated)
      setFeedback('')
      return
    }
    const problem = check(order, items)
    if (problem) return help(problem, false)
    const updated = complete(game)
    if (sound) chime([523, 659, 784, 1047])
    setGame(updated)
    setFeedback('')
  }
  function next(recipe) {
    const updated = advance(game, typeof recipe === 'string' ? recipe : undefined)
    setGame(updated)
    setPanel(null)
    stopReading()
    if (sound && updated.step === 'reward') chime([523, 784, 880, 1047, 1319])
  }

  if (game.testing) return <Test {...{game, setGame, show, say, warning}}/>
  if (game.retry) return <RetryTest {...{game, setGame, say, warning, onBack: backToResults}}/>

  return <main className={solved ? 'success' : ''}>
    <Header game={game} show={show} toggleSound={toggleSound}/>
    <section className={'scene stage' + stageFor(index, goal) + (game.market.night ? ' night' : '')}>
      {index < goal && <button className="chapterLink" onClick={() => show('progress')}>
        <Art icon name={story.art}/>Level {story.level} · {story.title}
      </button>}
      {buddy && !solved && <div className="buddyCheer" aria-live="polite">
        <Art icon name={artFor(buddy.id, game.market)}/>
        <span>★ {buddy.name}: {buddy.title}</span>
      </div>}
      <MarketEdges market={game.market} show={show}/>
      <div className="customer" key={runId(game) + '-' + index}>
        <Art fetchPriority="high" name={order.friend} className="animal"/>
        <div className="bubble">
          <p aria-live="polite" className={prompt.length > 60 ? 'long' : ''}><Request text={prompt}/></p>
          <button className="voice" disabled={!canRead}
            aria-label={canRead ? 'Read aloud' : 'Read aloud used'}
            title={canRead ? 'Read aloud' : 'Already read aloud once'}
            onClick={readOrder}>{canRead ? <Volume2/> : <VolumeX/>}</button>
        </div>
      </div>
      {game.pin !== null && <button className="pin" aria-label="Change sticker" onClick={() => show('stickers')}><Art name={'sticker'+game.pin}/></button>}
    </section>
    <section className="table">
      <div className="playarea" inert={solved}>
        <Counter key={runId(game) + '-' + index} order={order} items={items} change={change} matching={matching} solved={solved} visualHint={story.level >= 2 && hintStep >= 1} storyLevel={story.level}/>
      </div>
      <footer>
        {solved ? <>
          <button className="won" onClick={() => show('decorate')}><Art icon name="star"/>+1{index < roundSize ? ' · ' + game.trip.cash + '¢ saved' : ' · Decorate'}</button>
          {wish && <button className="goalProgress" onClick={() => show('decorate')}>
            <Art name={wish.id}/>{wish.name} · {wallet(game).available >= wish.price ? 'Ready!' : (wish.price-wallet(game).available) + ' stars to go'}
          </button>}
          {opening && order.equation && !wish && <span className="firstSum">{order.equation.answer.replace('?', order.target)}</span>}
          <button className="green" onClick={next}>{(index + 1) % roundSize === 0 ? index + 1 >= goal ? 'Get sticker' : 'Continue' : 'Next order'}<ArrowRight/></button>
        </> : <>
          <div className="tools">
            <button className="soft" onClick={requestHint} aria-label={story.level >= 2 && hintStep === 0 ? 'Visual hint' : 'Hint'}><Lightbulb/><span>{story.level >= 2 && hintStep === 1 ? 'More hint' : 'Hint'}</span></button>
            <button className="soft" onClick={() => change(undo.at(-1), true)} disabled={!undo.length} aria-label="Undo"><RotateCcw/><span>Undo</span></button>
          </div>
          <div className={'instruction' + (feedback ? ' feedback' : '')} role="status">
            {!feedback && <Pointer/>}
            {feedback || (matching ? question : order.equation
              ? <span><b>{order.equation.answer}</b> {order.action}</span>
              : order.action)}
          </div>
          <button className="green" onClick={serve}><Check/>{matching ? 'Check' :
            ({spell:'Check', read:'Check', lineup:'Check', deal:'Buy', shop:'Buy', mix:'Mix', timer:'Cook', balance:'Weigh', fraction:'Serve', array:'Bake', chart:'Check', hop:'Ride'})[order.skill] ?? 'Serve'}</button>
        </>}
      </footer>
    </section>
    {solved && <div className="confetti" aria-hidden="true">
      {Array.from({length:32}, (_, i) => <i key={i} style={{left: i * 3.2 + '%', animationDelay:(i % 7) * 0.08 + 's'}}/>)}
    </div>}
    {(panel || step === 'break' || step === 'reward') &&
      <Panels game={game} setGame={setGame} panel={panel} close={() => show(null)} show={show} next={next} listen={listen} clearProgress={clearProgress} redoLevel={redoLevel}
        retryQuestion={retryQuestion} reviewKey={reviewKey} setReviewKey={setReviewKey}
        setMode={mode => setGame(changeMode(game, mode))}
        pick={recipe => setGame({...game, trip:{...game.trip, recipe}})}
        pin={i => setGame({...game, pin: game.pin === i ? null : i})}/>}
    {warning && <div role="alert">{warning}</div>}
  </main>
}
