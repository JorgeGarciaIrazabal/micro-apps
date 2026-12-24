import { useEffect } from 'react'
import { ArrowRight, Check, LockKeyhole, Pause, Volume2, VolumeX, X } from 'lucide-react'
import { Art } from './Cooking.jsx'
import Counter from './Counter.jsx'
import { allSkills } from './data.js'
import { dailyTotal } from './schedule.js'
import { canReadExam, currentTest, examSize, markExamRead, readyToLock, resultTone, score, submitTest, testReady } from './exam.js'
import { prepareVoice, spokenPrompt, stopReading } from './voice.js'

export function TestSummary({game, start}) {
  const test = currentTest(game)
  const ready = testReady(game)
  const size = game.exam?.orders.length ?? examSize
  const isReplay = game.replayLevel != null
  const title = isReplay ? `Level ${game.replayLevel} test` : 'Daily test'
  if (test) return <TestResults test={test}/>
  return <section className="testSummary">
    <div className="testTitle"><Art icon name="letter"/>{title} {!ready && <LockKeyhole/>}</div>
    <p>{game.exam ? 'Your answers are saved. Pick up where you left off.' : ready ? `Six questions from ${isReplay ? 'this level’s' : 'today’s'} lessons. Lock in each answer once.` : `Finish all ${dailyTotal(game)} orders to unlock six questions from ${isReplay ? 'this level’s' : 'today’s'} lessons.`}</p>
      {ready && <button className="green" onClick={start}>
        {game.exam ? 'Resume test · ' + game.exam.answers.length + '/' + size : 'Start test'} <ArrowRight/>
      </button>}
  </section>
}

export function TestResults({test}) {
  const {answers} = test
  const right = score(answers)
  const missed = answers.length - right
  const tone = resultTone(answers)
  const firstReview = answers.findIndex(a => a.review)
  const message = missed === 0 ? 'Every answer right! Pip is doing a picnic dance. You did it!'
    : missed === 1 ? 'Just one to practice! Look at everything you learned today. Pip is cheering for you!'
    : tone === 'neutral' ? `${missed} to practice. Let’s work through them together.`
    : missed + ' to practice. Pip is here to help, one question at a time.'
  return <section className={'testSummary result-' + tone}>
    <div className="testTitle"><Art icon name="letter"/>{test.level != null ? `Level ${test.level} test` : 'Daily test'} <strong>{right} / {answers.length}</strong></div>
    <p>{message}</p>
    {answers.map(({skill, level, correct, review}, i) =>
      <div key={i}>
        <div className="testResult">
          {correct ? <Check aria-label="Correct"/> : <X aria-label="Incorrect"/>}
          {allSkills[skill]} <small>Level {level}</small>
        </div>
        {review && <details className="mistakeReview" open={i === firstReview}>
          <summary>Work through question {i + 1}</summary>
          <p><b>{review.question}</b></p>
          {review.context && <p>{review.context}</p>}
          <p>Your answer: {review.attempt}</p>
          <p>{review.lesson}</p>
        </details>}
      </div>)}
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
