import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Lightbulb, LockKeyhole, Pause, Pointer, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { adventure } from './adventure.js'
import { Art } from './Cooking.jsx'
import Counter from './Counter.jsx'
import { allSkills, check, hint, praise, visualHintFor } from './data.js'
import { chime } from './game.js'
import { canReadExam, canReadRetry, currentTest, examSize, fixedCount, markExamRead, markRetryRead, nextMissedIndex, readyToLock, resultTone, score, solveRetry, startRetry, submitTest } from './exam.js'
import { prepareVoice, spokenPrompt, stopReading } from './voice.js'

export function TestSummary({game, start, onRetry}) {
  const test = currentTest(game)
  const size = game.exam?.orders.length ?? examSize
  const isReplay = game.replayLevel != null
  const title = isReplay ? `Level ${game.replayLevel} test` : 'Daily test'
  if (test) return <TestResults test={test} onRetry={onRetry}/>
  return <section className="testSummary">
    <div className="testTitle"><Art icon name="letter"/>{title}</div>
    <p>{game.exam
      ? 'Your answers are saved. Pick up where you left off.'
      : `Six questions from ${isReplay ? 'this level’s' : 'today’s'} lessons. Take it anytime — no need to finish the 3 rounds first.`}</p>
    <button className="green" onClick={start}>
      {game.exam ? 'Resume test · ' + game.exam.answers.length + '/' + size : 'Start test'} <ArrowRight/>
    </button>
  </section>
}

export function TestResults({test, onRetry}) {
  const {answers} = test
  const right = score(answers)
  const missed = answers.length - right
  const fixed = fixedCount(answers)
  const remaining = missed - fixed
  const tone = resultTone(answers)
  const firstRedo = nextMissedIndex(test)
  const redoableCount = answers.filter(a => !a.correct && !a.fixed && a.order).length
  const message = missed === 0 ? 'Every answer right! Pip is doing a picnic dance. You did it!'
    : remaining === 0 ? (missed === 1 ? 'You fixed the question you missed! Great practice!' : `All ${missed} missed questions fixed! Great practice!`)
    : fixed > 0 ? `${fixed} of ${missed} fixed! ${remaining === 1 ? '1 more to redo.' : `${remaining} more to redo.`}`
    : missed === 1 ? 'Just one to redo! Try it again with Pip’s help.'
    : tone === 'neutral' ? `${missed} to redo. Try them again one question at a time.`
    : `${missed} to redo. Pip is here to help, one question at a time.`
  return <section className={'testSummary result-' + tone}>
    <div className="testTitle"><Art icon name="letter"/>{test.level != null ? `Level ${test.level} test` : 'Daily test'} <strong>{right} / {answers.length}</strong></div>
    <p>{message}</p>
    {onRetry && firstRedo >= 0 && <button className="green" onClick={() => onRetry(firstRedo)}>
      <RotateCcw/> {redoableCount === 1 ? 'Redo missed question' : `Redo ${redoableCount} missed questions`}
    </button>}
    <div className="testList">
      {answers.map(({skill, level, correct, fixed: isFixed, review, order}, i) =>
        <div key={i} className={'testCard' + (correct ? ' passed' : isFixed ? ' fixed' : ' missed')}>
          <div className="testResult">
            {correct ? <Check aria-label="Correct"/> : isFixed ? <Check aria-label="Fixed"/> : <X aria-label="Incorrect"/>}
            <span className="qNum">Q{i + 1}</span>
            <div className="skillInfo">
              <span>{allSkills[skill]}</span>
              <small>Level {level}</small>
            </div>
            <div className="rowActions">
              {!correct && isFixed && <span className="fixedBadge"><Check/> Fixed</span>}
              {!correct && isFixed && order && onRetry && <button className="redoBtn subtle"
                aria-label={'Practice question ' + (i + 1) + ' again'}
                onClick={() => onRetry(i)}><RotateCcw/> Again</button>}
              {!correct && !isFixed && order && onRetry && <button className="redoBtn"
                aria-label={'Redo question ' + (i + 1)}
                onClick={() => onRetry(i)}><RotateCcw/> Redo</button>}
            </div>
          </div>
          {review && <details className="mistakeReview">
            <summary>Review question {i + 1}</summary>
            <p><b>{review.question}</b></p>
            {review.context && <p>{review.context}</p>}
            <p>First answer: {review.attempt}</p>
            <p>{review.lesson}</p>
          </details>}
        </div>)}
    </div>
  </section>
}

export function Test({game, setGame, show, say, warning}) {
  const {exam} = game
  const number = exam.answers.length
  const {items} = exam
  const order = exam.orders[number]
  const canRead = canReadExam(game)
  useEffect(() => {
    if (game.sound && canRead) prepareVoice(spokenPrompt(order))
    return () => prepareVoice(null)
  }, [order, game.sound, canRead])
  function readQuestion() {
    if (!canReadExam(game)) return
    setGame(prev => markExamRead(prev))
    say(spokenPrompt(order), undefined, () => setGame(prev =>
      prev.exam?.answers.length === number ? { ...prev, exam: { ...prev.exam, heard: false } } : prev))
  }
  function lock() {
    stopReading()
    setGame(prev => submitTest(prev, number))
    if (number+1 === exam.orders.length) show('progress')
  }
  function change(updated) {
    setGame(prev => prev.exam?.answers.length === number
      ? {...prev, exam:{...prev.exam, items:updated}} : prev)
  }
  return <main className="testing">
    <header>
      <h1><Art icon name="letter"/>{exam.level != null ? `Level ${exam.level} test` : 'Daily test'}</h1>
      <div className="meter" aria-live="polite">
        <span>Question {number+1} / {exam.orders.length}</span>
        <div className="track"><div style={{width: number / exam.orders.length * 100 + '%'}}/></div>
      </div>
      <button className="soft" onClick={() => {setGame({...game, testing:false}); show('progress')}}><Pause/>Pause</button>
    </header>
    <section className="scene stage3">
      <div className="customer" key={number}>
        <Art name={order.friend} className="animal"/>
        <div className="bubble">
          <p aria-live="polite" className={order.prompt.length > 60 ? 'long' : ''}>{order.prompt}</p>
          {order.skill !== 'read' && <button className="voice" disabled={!canRead}
            aria-label={canRead ? 'Read aloud' : 'Read aloud used'}
            title={canRead ? 'Read aloud' : 'Already read aloud once'}
            onClick={readQuestion}>{canRead ? <Volume2/> : <VolumeX/>}</button>}
        </div>
      </div>
    </section>
    <section className="table">
      <div className="playarea">
        <Counter key={number} {...{order, items, change}}/>
      </div>
      <footer>
        <span>One try</span>
        <div className="instruction">{order.action}</div>
        <button className="green" disabled={!readyToLock(order,items)} onClick={lock}>
          <LockKeyhole/>Lock answer
        </button>
      </footer>
    </section>
    {warning && <div role="alert">{warning}</div>}
  </main>
}

export function RetryTest({game, setGame, say, warning, onBack}) {
  const {retry} = game
  const {key, index, order, items, undo, solved} = retry
  const [feedback, setFeedback] = useState('')
  const [hintStep, setHintStep] = useState(0)
  const story = adventure(game)
  const test = game.tests?.[key]
  const nextIdx = test ? nextMissedIndex(test, index) : -1
  const canRead = canReadRetry(game)
  const prompt = solved ? praise(order, items) : order.prompt

  useEffect(() => {
    setFeedback('')
    setHintStep(0)
  }, [key, index])

  useEffect(() => {
    if (game.sound && canRead && !solved) prepareVoice(spokenPrompt(order))
    return () => prepareVoice(null)
  }, [order, game.sound, canRead, solved])

  function readQuestion() {
    if (!canReadRetry(game)) return
    const text = solved ? praise(order, items) : (feedback ? spokenPrompt(order) + ' ' + feedback : spokenPrompt(order))
    setGame(prev => markRetryRead(prev))
    say(text, undefined, () => setGame(prev =>
      prev.retry?.key === key && prev.retry?.index === index && prev.retry?.solved === solved
        ? { ...prev, retry: { ...prev.retry, heard: false } } : prev))
  }

  function change(updated, revert = false) {
    if (solved) return
    if (game.sound) chime([updated.length > items.length ? 480 + updated.length * 35 : 330])
    setGame(prev => prev.retry?.key === key && prev.retry?.index === index
      ? {
          ...prev,
          retry: {
            ...prev.retry,
            items: updated,
            undo: revert ? prev.retry.undo.slice(0, -1) : [...prev.retry.undo.slice(-30), prev.retry.items],
          },
        }
      : prev)
    setFeedback('')
  }

  function requestHint() {
    if (game.sound) chime([660, 826])
    if (order.equation) {
      if (hintStep === 0) {
        setHintStep(1)
        setFeedback(order.equation.clue)
      } else {
        setHintStep(2)
        setFeedback(order.equation.answer + ' · ' + hint(order, items))
      }
      return
    }
    if (story.level >= 2 && hintStep === 0) {
      setHintStep(1)
      setFeedback(visualHintFor(order, items) || hint(order, items))
      return
    }
    setHintStep(2)
    setFeedback(hint(order, items))
  }

  function checkAnswer() {
    const problem = check(order, items)
    if (problem) {
      setFeedback(problem)
      if (game.sound) chime([425, 360])
      return
    }
    stopReading()
    if (game.sound) chime([523, 659, 784, 1047])
    setFeedback('')
    setGame(prev => solveRetry(prev))
  }

  function nextMissed() {
    stopReading()
    setFeedback('')
    setHintStep(0)
    setGame(prev => startRetry(prev, key, nextIdx))
  }

  const checkVerb = ({
    spell: 'Check', read: 'Check', lineup: 'Check', deal: 'Buy', shop: 'Buy', mix: 'Mix',
    timer: 'Cook', balance: 'Weigh', fraction: 'Serve', array: 'Bake', chart: 'Check', hop: 'Ride',
  })[order.skill] ?? 'Serve'

  return <main className={'testing retry' + (solved ? ' success' : '')}>
    <header>
      <h1><Art icon name="letter"/>Redo question {index + 1}</h1>
      <div className="meter" aria-live="polite">
        <span>{allSkills[order.skill]} · Level {order.level}</span>
      </div>
      <button className="soft" onClick={onBack}><ArrowLeft/>Results</button>
    </header>
    <section className="scene stage3">
      <div className="customer" key={key + '-' + index}>
        <Art name={order.friend} className="animal"/>
        <div className="bubble">
          <p aria-live="polite" className={prompt.length > 60 ? 'long' : ''}>{prompt}</p>
          {(solved || order.skill !== 'read') && <button className="voice" disabled={!canRead}
            aria-label={canRead ? 'Read aloud' : 'Read aloud used'}
            title={canRead ? 'Read aloud' : 'Already read aloud once'}
            onClick={readQuestion}>{canRead ? <Volume2/> : <VolumeX/>}</button>}
        </div>
      </div>
    </section>
    <section className="table">
      <div className="playarea" inert={solved}>
        <Counter key={key + '-' + index} order={order} items={items} change={change}
          solved={solved} visualHint={hintStep >= 1} storyLevel={story.level}/>
      </div>
      <footer>
        {solved ? <>
          <span className="won"><Check/> Fixed!</span>
          {nextIdx >= 0 ? <>
            <button className="soft" onClick={onBack}>Results</button>
            <button className="green" onClick={nextMissed}>Next missed <ArrowRight/></button>
          </> : <button className="green" onClick={onBack}>Back to results <ArrowRight/></button>}
        </> : <>
          <div className="tools">
            <button className="soft" onClick={requestHint} aria-label={hintStep === 0 ? 'Hint' : 'More hint'}>
              <Lightbulb/><span>{hintStep >= 1 ? 'More hint' : 'Hint'}</span>
            </button>
            <button className="soft" onClick={() => change(undo.at(-1), true)} disabled={!undo.length} aria-label="Undo">
              <RotateCcw/><span>Undo</span>
            </button>
          </div>
          <div className={'instruction' + (feedback ? ' feedback' : '')} role="status">
            {!feedback && <Pointer/>}
            {feedback || order.action}
          </div>
          <button className="green" onClick={checkAnswer}><Check/>{checkVerb}</button>
        </>}
      </footer>
    </section>
    {solved && <div className="confetti" aria-hidden="true">
      {Array.from({length: 32}, (_, i) => <i key={i} style={{left: i * 3.2 + '%', animationDelay: (i % 7) * 0.08 + 's'}}/>)}
    </div>}
    {warning && <div role="alert">{warning}</div>}
  </main>
}
