import { useEffect, useMemo, useRef, useState } from 'react'
import { WORD_PROBLEMS } from './data.js'
import { helperLayout } from './game.js'
import { canSpeak, sound, speak, stopSpeaking } from './sound.js'

// ---------------------------------------------------------------------------
// Shared option bubbles
// ---------------------------------------------------------------------------
function OptionGrid({ options, answer, solved, onAttempt }) {
  const [wrong, setWrong] = useState([])

  useEffect(() => {
    setWrong([])
  }, [options, answer])

  const tap = (option) => {
    if (solved || wrong.includes(option)) return
    if (option === answer) {
      onAttempt(true)
      return
    }
    setWrong((prev) => [...prev, option])
    onAttempt(false)
  }

  return (
    <div className="options" role="group">
      {options.map((option, i) => {
        const isWrong = wrong.includes(option)
        const isRight = solved && option === answer
        return (
          <button
            key={`${option}-${i}`}
            type="button"
            className={`bubble bubble--${i % 4} ${isWrong ? 'bubble--wrong' : ''} ${
              isRight ? 'bubble--right' : ''
            }`}
            onClick={() => tap(option)}
            disabled={isWrong || solved}
          >
            <span className="bubble-shine" aria-hidden="true" />
            <span className="bubble-num">{option}</span>
          </button>
        )
      })}
    </div>
  )
}

function SpeakButton({ text, lang, label }) {
  if (!canSpeak() || !text) return null
  return (
    <button
      type="button"
      className="speak-btn"
      onClick={() => {
        sound.tap()
        speak(text, lang)
      }}
      aria-label={label}
      title={label}
    >
      🔈
    </button>
  )
}

// ---------------------------------------------------------------------------
// Interactive Visual Helpers (Ten-Frame, Frog Number Line, Skip-Count Pods)
// ---------------------------------------------------------------------------
function TenFrameHelper({ layout, t, question }) {
  const [counted, setCounted] = useState({})

  useEffect(() => {
    setCounted({})
  }, [question.id])

  const frameCount = layout.cells.length > 10 ? 2 : 1
  const totalSlots = frameCount * 10
  const count = Object.values(counted).filter(Boolean).length

  const toggle = (idx, state) => {
    if (!state || state === 'gone' || state === 'given') return
    sound.tap()
    setCounted((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  const note =
    layout.mode === 'missing'
      ? t.helperTenFrameMissing.replace('{total}', question.total)
      : layout.mode === 'sub'
        ? t.helperTenFrameSub
        : t.helperTenFrameSum

  return (
    <div className="helper">
      <div className="helper-head">
        <span className="helper-title">🧩 {t.countWithMe}</span>
        <span className={`helper-count ${count > 0 ? 'is-live' : ''}`}>
          {t.counted}: {count}
        </span>
      </div>

      <div className="tenframes">
        {Array.from({ length: frameCount }, (_, fi) => (
          <div className="tenframe" key={fi}>
            {Array.from({ length: 10 }, (_, ci) => {
              const idx = fi * 10 + ci
              const state = idx < totalSlots ? layout.cells[idx] || null : null
              const tappable = state === 'a' || state === 'b' || state === 'keep' || state === 'ask'
              return (
                <button
                  key={idx}
                  type="button"
                  className={[
                    'tf-cell',
                    state ? `tf-cell--${state}` : 'tf-cell--empty',
                    counted[idx] ? 'is-counted' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={!tappable}
                  onClick={() => toggle(idx, state)}
                  aria-pressed={Boolean(counted[idx])}
                >
                  {state === 'gone' ? '×' : state ? <span className="tf-dot" /> : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      <p className="helper-note">{note}</p>
    </div>
  )
}

function NumberLineHelper({ layout, t, question }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    setStep(0)
  }, [question.id])

  const shownHops = layout.hops.slice(0, step)
  const currentVal = shownHops.length ? shownHops.at(-1).to : layout.start
  const done = step >= layout.hops.length
  const totalHopped = Math.abs(currentVal - layout.start)

  const note =
    layout.mode === 'missing'
      ? t.helperLineMissing.replace('{start}', layout.start).replace('{total}', layout.end)
      : (layout.mode === 'sub' ? t.helperLineSub : t.helperLineAdd)
          .replace('{a}', layout.start)
          .replace('{tens}', layout.tens)
          .replace('{ones}', layout.ones)

  return (
    <div className="helper">
      <div className="helper-head">
        <span className="helper-title">🐸 {t.countWithMe}</span>
        <span className={`helper-count ${step > 0 ? 'is-live' : ''}`}>
          {layout.mode === 'missing' ? `+${totalHopped}` : currentVal}
        </span>
      </div>

      <div className="numline">
        <span className={`nl-node ${step === 0 ? 'is-frog' : ''}`}>{layout.start}</span>
        {layout.hops.map((hop, i) => {
          const revealed = i < step
          const isCurrent = i === step - 1
          return (
            <span className="nl-step" key={i}>
              <span className={`nl-arc ${revealed ? 'is-on' : ''}`}>
                {hop.delta > 0 ? `+${hop.delta}` : `−${Math.abs(hop.delta)}`}
              </span>
              <span className={`nl-node ${revealed ? 'is-on' : 'is-hidden'} ${isCurrent ? 'is-frog' : ''}`}>
                {revealed ? hop.to : '?'}
              </span>
            </span>
          )
        })}
      </div>

      <div className="nl-actions">
        <button
          type="button"
          className="nl-hop-btn"
          disabled={done}
          onClick={() => {
            sound.boing()
            setStep((s) => Math.min(layout.hops.length, s + 1))
          }}
        >
          🐸 {done ? '✓' : layout.hops[step].delta > 0 ? `+${layout.hops[step].delta}` : `−${Math.abs(layout.hops[step].delta)}`}
        </button>
        {step > 0 ? (
          <button
            type="button"
            className="nl-reset-btn"
            onClick={() => {
              sound.tap()
              setStep(0)
            }}
          >
            ↺
          </button>
        ) : null}
      </div>

      <p className="helper-note">{note}</p>
    </div>
  )
}

function GroupsHelper({ layout, t, question }) {
  const [lit, setLit] = useState(0)

  useEffect(() => {
    setLit(0)
  }, [question.id])

  const tapPod = (index) => {
    sound.pairHit(index % 4)
    setLit((prev) => (index + 1 === prev ? index : index + 1))
  }

  return (
    <div className="helper">
      <div className="helper-head">
        <span className="helper-title">🐝 {t.countWithMe}</span>
        <span className={`helper-count ${lit > 0 ? 'is-live' : ''}`}>
          {lit > 0 ? lit * layout.size : 0}
        </span>
      </div>
      <div className="group-skip-row">
        {Array.from({ length: layout.groups }, (_, i) => {
          const on = i < lit
          return (
            <button
              key={i}
              type="button"
              className={`skip-chip ${on ? 'is-on' : ''}`}
              onClick={() => tapPod(i)}
            >
              <span>{layout.emoji} ×{layout.size}</span>
              <strong>{on ? (i + 1) * layout.size : '?'}</strong>
            </button>
          )
        })}
      </div>
      <p className="helper-note">{t.helperGroups.replace('{size}', layout.size)}</p>
    </div>
  )
}

function HelperPanel({ layout, t, question }) {
  if (layout.kind === 'tenframe') return <TenFrameHelper layout={layout} t={t} question={question} />
  if (layout.kind === 'numberline') return <NumberLineHelper layout={layout} t={t} question={question} />
  if (layout.kind === 'groups') return <GroupsHelper layout={layout} t={t} question={question} />
  return null
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------
function Equation({ challenge, solved }) {
  const hidden = solved ? challenge.answer : '?'
  return (
    <div className={`equation equation--${challenge.type}`}>
      <span className="problem-num">{challenge.a}</span>
      <span className="problem-op">{challenge.op}</span>
      <span className="problem-num">{challenge.b}</span>
      <span className="problem-eq">=</span>
      <span className={`problem-answer ${solved ? 'is-revealed' : ''}`}>{hidden}</span>
    </div>
  )
}

function MissingEquation({ challenge, prompt, solved }) {
  const hideA = challenge.hide === 'a'
  const answer = solved ? challenge.answer : '?'
  return (
    <>
      <div className="equation equation--missing">
        {hideA ? (
          <span className={`gap ${solved ? 'is-revealed' : ''}`}>{answer}</span>
        ) : (
          <span className="problem-num">{challenge.a}</span>
        )}
        <span className="problem-op">+</span>
        {hideA ? (
          <span className="problem-num">{challenge.b}</span>
        ) : (
          <span className={`gap ${solved ? 'is-revealed' : ''}`}>{answer}</span>
        )}
        <span className="problem-eq">=</span>
        <span className="problem-total">{challenge.total}</span>
      </div>
      <p className="prompt-line">{prompt}</p>
    </>
  )
}

function GroupsPrompt({ challenge, t, lang, solved }) {
  const prompt = t.groupsQ.replace('{groups}', challenge.groups).replace('{size}', challenge.size)
  return (
    <>
      <div className={`groups-stage ${solved ? 'is-solved' : ''}`}>
        {Array.from({ length: challenge.groups }, (_, gi) => (
          <div className="group-pod" key={gi}>
            <div className="group-items">
              {Array.from({ length: challenge.size }, (_, ii) => (
                <span key={ii} className="group-item">
                  {challenge.emoji}
                </span>
              ))}
            </div>
            <span className="group-badge">{challenge.size}</span>
          </div>
        ))}
      </div>
      <div className="prompt-row">
        <p className="prompt-line">{prompt}</p>
        <SpeakButton text={prompt} lang={lang} label={t.readAloud} />
      </div>
    </>
  )
}

function Sequence({ challenge, prompt, solved }) {
  return (
    <>
      <div className="sequence">
        {challenge.terms.map((term, i) =>
          i === challenge.hide ? (
            <span key={`gap-${i}`} className={`stone stone--gap ${solved ? 'is-filled' : ''}`}>
              {solved ? challenge.answer : '?'}
            </span>
          ) : (
            <span key={`${term}-${i}`} className="stone">
              {term}
            </span>
          ),
        )}
      </div>
      <p className="prompt-line">
        {prompt}
        <span className="step-chip">+{challenge.step}</span>
      </p>
    </>
  )
}

function Story({ challenge, lang, t, solved }) {
  const template =
    WORD_PROBLEMS[lang].find((p) => p.id === challenge.wordId) ||
    WORD_PROBLEMS.en.find((p) => p.id === challenge.wordId)
  const text = template.text.replace('{a}', challenge.a).replace('{b}', challenge.b)

  useEffect(() => () => stopSpeaking(), [challenge.id])

  return (
    <div className={`story ${solved ? 'story--solved' : ''}`}>
      <span className="story-emoji" aria-hidden="true">
        {template.emoji}
      </span>
      <p className="story-text">{text}</p>
      <SpeakButton text={text} lang={lang} label={t.readAloud} />
    </div>
  )
}

function Compare({ challenge, prompt, t, solved, onAttempt }) {
  const [wrong, setWrong] = useState([])

  useEffect(() => {
    setWrong([])
  }, [challenge.id])

  const tilt = solved
    ? challenge.leftValue > challenge.rightValue
      ? -7
      : challenge.leftValue < challenge.rightValue
        ? 7
        : 0
    : 0

  const choose = (sign) => {
    if (solved) return
    if (sign === challenge.answer) {
      onAttempt(true)
    } else {
      setWrong((prev) => [...prev, sign])
      onAttempt(false)
    }
  }

  const side = (expr, value) => (
    <div className="pan">
      <span className="pan-string" />
      <div className="pan-plate">
        <span className="expr">
          <b>{expr.a}</b>
          <i>{expr.op}</i>
          <b>{expr.b}</b>
        </span>
        <span className={`expr-value ${solved ? 'is-shown' : ''}`}>{solved ? `= ${value}` : ''}</span>
      </div>
    </div>
  )

  return (
    <>
      <div className="balance">
        <div className="balance-beam" style={{ transform: `rotate(${tilt}deg)` }}>
          {side(challenge.left, challenge.leftValue)}
          {side(challenge.right, challenge.rightValue)}
        </div>
        <span className="balance-stand" aria-hidden="true" />
        <span className="balance-foot" aria-hidden="true" />
      </div>

      <div className="compare-buttons" role="group">
        {['<', '=', '>'].map((sign) => (
          <button
            key={sign}
            type="button"
            className={`sign-btn ${challenge.answer === sign && solved ? 'is-right' : ''} ${
              wrong.includes(sign) ? 'bob' : ''
            }`}
            disabled={solved || wrong.includes(sign)}
            onClick={() => choose(sign)}
          >
            {sign}
          </button>
        ))}
      </div>

      <p className="prompt-line">
        {prompt} <span className="croc-hint">🐊</span>
      </p>
      <p className="micro-hint">{t.compareHint}</p>
    </>
  )
}

// Board-clearing 3-pair puzzle (6 tiles)
function Pair({ challenge, prompt, solved, onAttempt }) {
  const [selected, setSelected] = useState([])
  const [cleared, setCleared] = useState([])
  const [wrongPair, setWrongPair] = useState([])
  const timer = useRef(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  useEffect(() => {
    setSelected([])
    setCleared([])
    setWrongPair([])
  }, [challenge.id])

  const pairsFound = Math.floor(cleared.length / 2)
  const pairsNeeded = challenge.pairsNeeded || 3

  const tap = (index) => {
    if (solved || cleared.includes(index) || wrongPair.length > 0) return
    if (selected.includes(index)) {
      sound.tap()
      setSelected(selected.filter((i) => i !== index))
      return
    }
    const next = [...selected, index]
    if (next.length < 2) {
      sound.tap()
      setSelected(next)
      return
    }
    const [x, y] = next
    if (challenge.tiles[x] + challenge.tiles[y] === challenge.target) {
      const nextCleared = [...cleared, x, y]
      setCleared(nextCleared)
      setSelected([])
      if (nextCleared.length >= challenge.tiles.length) {
        onAttempt(true)
      } else {
        sound.pairHit(pairsFound)
      }
    } else {
      setSelected(next)
      setWrongPair(next)
      onAttempt(false)
      timer.current = setTimeout(() => {
        setSelected([])
        setWrongPair([])
      }, 600)
    }
  }

  return (
    <>
      <div className="pair-head">
        <span className="pair-label">= {challenge.target}</span>
        <span className="pair-progress">
          {Array.from({ length: pairsNeeded }, (_, i) => (
            <i key={i} className={i < pairsFound ? 'is-lit' : ''} />
          ))}
        </span>
      </div>
      <p className="pair-prompt">{prompt.replace('{target}', challenge.target)}</p>
      <div className="pair-grid">
        {challenge.tiles.map((tile, i) => {
          const isCleared = cleared.includes(i)
          return (
            <button
              key={`${tile}-${i}`}
              type="button"
              className={[
                'tile',
                selected.includes(i) ? 'is-selected' : '',
                isCleared ? 'is-found' : '',
                wrongPair.includes(i) ? 'is-wrong' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => tap(i)}
              disabled={solved || isCleared}
            >
              {isCleared ? '✓' : tile}
            </button>
          )
        })}
      </div>
    </>
  )
}

// Direct-manipulation Tens & Ones Builder with Launch check
function Build({ challenge, t, solved, onAttempt }) {
  const [tens, setTens] = useState(0)
  const [ones, setOnes] = useState(0)
  const [nudge, setNudge] = useState('')
  const value = tens * 10 + ones

  useEffect(() => {
    setTens(0)
    setOnes(0)
    setNudge('')
  }, [challenge.id])

  const addTen = () => {
    if (solved || tens >= 9) return
    sound.tap()
    setNudge('')
    setTens((prev) => prev + 1)
  }

  const removeTen = (e) => {
    e.stopPropagation()
    if (solved || tens <= 0) return
    sound.tap()
    setNudge('')
    setTens((prev) => prev - 1)
  }

  const addOne = () => {
    if (solved || ones >= 9) return
    sound.tap()
    setNudge('')
    setOnes((prev) => prev + 1)
  }

  const removeOne = (e) => {
    e.stopPropagation()
    if (solved || ones <= 0) return
    sound.tap()
    setNudge('')
    setOnes((prev) => prev - 1)
  }

  const submit = () => {
    if (solved) return
    if (value === challenge.target) {
      setNudge('')
      onAttempt(true)
    } else {
      setNudge(value > challenge.target ? t.tooHigh : t.tooLow)
      onAttempt(false)
    }
  }

  return (
    <>
      <div className="build-head">
        <span className="build-label">{t.buildQ.replace('{target}', challenge.target)}</span>
        <span className={`build-value ${solved ? 'is-solved' : ''}`}>{value}</span>
      </div>

      <div className="place-board">
        <div
          className="place-col place-col--interactive"
          role="button"
          tabIndex={0}
          onClick={addTen}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') addTen()
          }}
        >
          <span className="place-name">
            {t.tens} <b>+10</b>
          </span>
          <div className="place-tens">
            {Array.from({ length: tens }, (_, i) => (
              <button
                key={i}
                type="button"
                className="stick"
                style={{ animationDelay: `${i * 25}ms` }}
                onClick={removeTen}
                aria-label="−10"
              />
            ))}
            {tens === 0 ? <span className="place-empty">+10</span> : null}
          </div>
        </div>

        <div
          className="place-col place-col--interactive"
          role="button"
          tabIndex={0}
          onClick={addOne}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') addOne()
          }}
        >
          <span className="place-name">
            {t.ones} <b>+1</b>
          </span>
          <div className="place-ones">
            {Array.from({ length: ones }, (_, i) => (
              <button
                key={i}
                type="button"
                className="dot"
                style={{ animationDelay: `${i * 18}ms` }}
                onClick={removeOne}
                aria-label="−1"
              />
            ))}
            {ones === 0 ? <span className="place-empty">+1</span> : null}
          </div>
        </div>
      </div>

      <div className="build-actions">
        <button
          type="button"
          className="btn btn--soft btn--small"
          disabled={solved || value === 0}
          onClick={() => {
            sound.tap()
            setTens(0)
            setOnes(0)
            setNudge('')
          }}
        >
          ↺ {t.clear}
        </button>
        <button type="button" className="btn btn--primary build-launch" disabled={solved || value === 0} onClick={submit}>
          🚀 {t.launch}
        </button>
      </div>

      {nudge ? <p className="encourage">{nudge}</p> : <p className="micro-hint">{t.buildHint}</p>}
    </>
  )
}

// ---------------------------------------------------------------------------
// Wrapper used by PlayScreen
// ---------------------------------------------------------------------------
export default function ChallengeView({
  challenge,
  t,
  lang,
  solved,
  helperOpen,
  onHelperToggle,
  onAttempt,
}) {
  const layout = useMemo(() => helperLayout(challenge), [challenge])
  const helperAvailable = Boolean(layout)

  const promptText =
    {
      missing: t.missingQ,
      sequence: t.sequenceQ,
      compare: t.compareQ,
      pair: t.pairQ,
    }[challenge.type] || ''

  let promptNode = null
  if (challenge.type === 'choice') promptNode = <Equation challenge={challenge} solved={solved} />
  if (challenge.type === 'missing')
    promptNode = <MissingEquation challenge={challenge} prompt={promptText} solved={solved} />
  if (challenge.type === 'groups')
    promptNode = <GroupsPrompt challenge={challenge} t={t} lang={lang} solved={solved} />
  if (challenge.type === 'sequence')
    promptNode = <Sequence challenge={challenge} prompt={promptText} solved={solved} />
  if (challenge.type === 'word')
    promptNode = <Story challenge={challenge} lang={lang} t={t} solved={solved} />
  if (challenge.type === 'compare')
    promptNode = <Compare challenge={challenge} prompt={promptText} t={t} solved={solved} onAttempt={onAttempt} />
  if (challenge.type === 'pair')
    promptNode = <Pair challenge={challenge} prompt={promptText} solved={solved} onAttempt={onAttempt} />
  if (challenge.type === 'build')
    promptNode = <Build challenge={challenge} t={t} solved={solved} onAttempt={onAttempt} />

  return (
    <div className={`challenge challenge--${challenge.type}`} data-type={challenge.type} data-op={challenge.op || ''}>
      {promptNode}

      {['choice', 'missing', 'groups', 'word', 'sequence'].includes(challenge.type) ? (
        <OptionGrid options={challenge.options} answer={challenge.answer} solved={solved} onAttempt={onAttempt} />
      ) : null}

      {helperAvailable ? (
        <button type="button" className={`ghost-btn ${helperOpen ? 'is-open' : ''}`} onClick={onHelperToggle}>
          🧩 {helperOpen ? t.hideHelper : t.countWithMe}
        </button>
      ) : null}

      {helperAvailable && helperOpen ? <HelperPanel layout={layout} t={t} question={challenge} /> : null}
    </div>
  )
}
