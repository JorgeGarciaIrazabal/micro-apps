import { useEffect } from 'react'
import { ArrowRight, Check, LockKeyhole, Pause, Volume2, X } from 'lucide-react'
import { Art } from './Cooking.jsx'
import Counter from './Counter.jsx'
import { skills } from './data.js'
import { dailyTotal } from './schedule.js'
import { examSize, readyToLock, score, submitTest, testReady } from './exam.js'
import { prepareVoice, spokenPrompt, stopReading } from './voice.js'

export function TestSummary({game, start}) {
  const test = game.tests?.[game.day]
  const ready = testReady(game)
  return <section className="testSummary">
    <div className="testTitle"><Art icon name="letter"/>Daily test
      {test ? <strong>{score(test.answers)} / {examSize}</strong> : !ready && <LockKeyhole/>}
    </div>
    {test ? <>
      <p className="fine">One try per question</p>
      {test.answers.map(({skill,level,correct}) =>
        <div className="testResult" key={skill}>
          {correct ? <Check aria-label="Correct"/> : <X aria-label="Incorrect"/>}
          {skills[skill]} <small>Level {level}</small>
        </div>)}
    </> : <>
      <p>{ready ? 'Five questions from today’s lessons. Lock in each answer once. No hints or retries.' : `Finish all ${dailyTotal(game)} orders to unlock five questions from today’s lessons.`}</p>
      {ready && <button className="green" onClick={start}>
        {game.exam ? 'Resume test · ' + game.exam.answers.length + '/' + examSize : 'Start test'} <ArrowRight/>
      </button>}
    </>}
  </section>
}

export function Test({game, setGame, show, say, warning}) {
  const {exam} = game
  const number = exam.answers.length
  const {items} = exam
  const order = exam.orders[number]
  useEffect(() => {
    if (game.sound && order.skill !== 'read') prepareVoice(spokenPrompt(order))
    return () => prepareVoice(null)
  }, [order, game.sound])
  function lock() {
    stopReading()
    setGame(prev => submitTest(prev, number))
    if (number+1 === examSize) show('progress')
  }
  function change(updated) {
    setGame(prev => prev.exam?.answers.length === number
      ? {...prev, exam:{...prev.exam, items:updated}} : prev)
  }
  return <main className="testing">
    <header>
      <h1><Art icon name="letter"/>Daily test</h1>
      <div className="meter" aria-live="polite">
        <span>Question {number+1} / {examSize}</span>
        <div className="track"><div style={{width: number / examSize * 100 + '%'}}/></div>
      </div>
      <button className="soft" onClick={() => {setGame({...game, testing:false}); show('progress')}}><Pause/>Pause</button>
    </header>
    <section className="scene stage3">
      <div className="customer" key={number}>
        <Art name={order.friend} className="animal"/>
        <div className="bubble">
          <p aria-live="polite" className={order.prompt.length > 60 ? 'long' : ''}>{order.prompt}</p>
          {order.skill !== 'read' && <button className="voice" aria-label="Read aloud" onClick={() => say(spokenPrompt(order))}><Volume2/></button>}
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
