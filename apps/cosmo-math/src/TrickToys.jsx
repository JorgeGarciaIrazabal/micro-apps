import { useEffect, useState } from 'react'
import { canSpeak, sound, speak, stopSpeaking } from './sound.js'

// ---------------------------------------------------------------------------
// Shared Answer Bubbles & Read-Aloud Button
// ---------------------------------------------------------------------------
function OptionBubbles({ options, answer, solved, onAttempt, compact = false }) {
  const [wrong, setWrong] = useState([])

  useEffect(() => {
    setWrong([])
  }, [options, answer])

  const tap = (opt) => {
    if (solved || wrong.includes(opt)) return
    if (opt === answer) {
      onAttempt(true)
      return
    }
    setWrong((prev) => [...prev, opt])
    onAttempt(false)
  }

  return (
    <div className={`options ${compact ? 'options--compact' : ''}`} role="group">
      {options.map((opt, i) => {
        const isWrong = wrong.includes(opt)
        const isRight = solved && opt === answer
        return (
          <button
            key={`${opt}-${i}`}
            type="button"
            className={`bubble bubble--${i % 4} ${isWrong ? 'bubble--wrong' : ''} ${
              isRight ? 'bubble--right' : ''
            }`}
            onClick={() => tap(opt)}
            disabled={isWrong || solved}
          >
            <span className="bubble-shine" aria-hidden="true" />
            <span className="bubble-num">{opt}</span>
          </button>
        )
      })}
    </div>
  )
}

function SpeakBtn({ text, lang, label }) {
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
// Animated 10-Second Visual Trick Demo Card
// ---------------------------------------------------------------------------
export function TrickDemoCard({ planet, lang, t, onStart }) {
  const demo = planet.demo[lang] || planet.demo.en
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    setFrame(0)
    const t1 = setTimeout(() => setFrame(1), 1100)
    const t2 = setTimeout(() => setFrame(2), 2300)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      stopSpeaking()
    }
  }, [planet.id, lang])

  const replay = () => {
    sound.tap()
    setFrame(0)
    setTimeout(() => setFrame(1), 900)
    setTimeout(() => setFrame(2), 1900)
  }

  return (
    <div className="trick-demo" style={{ '--accent': planet.accent, '--accent2': planet.accent2 }}>
      <div className="trick-demo-head">
        <span className="trick-demo-badge">
          {planet.trickIcon} {planet.trickName[lang]}
        </span>
        <SpeakBtn text={`${demo.headline} ${demo.note}`} lang={lang} label={t.readAloud} />
      </div>
      <h2>{demo.headline}</h2>
      <div className="demo-frames">
        {demo.frames.map((text, idx) => (
          <div key={idx} className={`demo-frame ${idx <= frame ? 'is-lit' : ''} ${idx === frame ? 'is-now' : ''}`}>
            <span className="demo-step-num">{idx + 1}</span>
            <strong>{text}</strong>
          </div>
        ))}
      </div>
      <p className="demo-note">{demo.note}</p>
      <div className="demo-actions">
        <button type="button" className="btn btn--soft btn--small" onClick={replay}>
          ↺ {t.replayDemo}
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            sound.pop()
            onStart()
          }}
        >
          ▶ {t.gotIt}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 1. Bridge to 10 — Interactive Crystal Slicer!
// Child taps the exact scissor cut-line on the bar of `b` crystals to make 10!
// Only Question 1 (`isFirst`) softly highlights the right scissor cut.
// ---------------------------------------------------------------------------
function Bridge10Toy({ c, t, isFirst, solved, onAttempt }) {
  const [sliced, setSliced] = useState(false)
  const [previewCut, setPreviewCut] = useState(null)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setSliced(false)
    setPreviewCut(null)
    setFeedback('')
  }, [c.id])

  const trySlice = (cut) => {
    if (sliced) return
    if (cut === c.need) {
      sound.pairHit(1)
      setPreviewCut(cut)
      setFeedback('')
      setSliced(true)
    } else {
      sound.wrong()
      setPreviewCut(cut)
      const sum = c.a + cut
      const msg = (sum < 10 ? t.sliceTooSmall : t.sliceTooBig)
        .replace('{a}', c.a)
        .replace('{cut}', cut)
        .replace('{sum}', sum)
      setFeedback(msg)
      setTimeout(() => setPreviewCut(null), 900)
    }
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {sliced ? (
          <>
            <span className="gold-num">10</span>
            <span className="problem-op">+</span>
            <span className="problem-num">{c.rest}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">{solved ? c.answer : '?'}</span>
          </>
        ) : (
          <>
            <span className="problem-num">{c.a}</span>
            <span className="problem-op">+</span>
            <span className="problem-num">{c.b}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        )}
      </div>

      {/* 10-frame tray holding `a` crystals */}
      <div className={`tenframe ${sliced ? 'tenframe--gold' : ''} ${previewCut && !sliced ? 'is-wobble' : ''}`}>
        {Array.from({ length: 10 }, (_, i) => {
          const isBase = i < c.a
          const isFilled = sliced && !isBase
          const isPreview = !sliced && previewCut !== null && i >= c.a && i < Math.min(10, c.a + previewCut)
          return (
            <span
              key={i}
              className={`tf-cell ${
                isBase ? 'tf-cell--a' : isFilled || isPreview ? 'tf-cell--b is-pop' : 'tf-cell--ask'
              }`}
            >
              <span className="tf-dot" />
            </span>
          )
        })}
      </div>

      {!sliced ? (
        <>
          <p className="toy-hint">
            {feedback ||
              (isFirst
                ? t.sliceFirstHint
                : t.slicePrompt.replace('{b}', c.b).replace('{a}', c.a))}
          </p>

          {/* Interactive crystal bar with tappable scissor cut-lines between every crystal */}
          <div className="slice-bar" role="group" aria-label={t.slicePrompt}>
            {Array.from({ length: c.b }, (_, i) => (
              <div className="slice-unit" key={i}>
                <span className={`slice-gem ${previewCut !== null && i < previewCut ? 'is-tried' : ''}`} />
                {i < c.b - 1 ? (
                  <button
                    type="button"
                    className={`slice-cut ${isFirst && i + 1 === c.need ? 'is-hint' : ''}`}
                    onClick={() => trySlice(i + 1)}
                    aria-label={`${i + 1} | ${c.b - (i + 1)}`}
                  >
                    ✂️
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="toy-hint">{t.madeTen.replace('{rest}', c.rest)}</p>
          <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. Drop to 10 — Interactive Two-Stage Bubble Popper!
// Child discovers (A) how many to pop to land on 10, AND (B) how many MORE to pop!
// ---------------------------------------------------------------------------
function Drop10Toy({ c, t, isFirst, solved, onAttempt }) {
  const [phase, setPhase] = useState(0) // 0: pick ones to hit 10, 1: pick rest to finish b, 2: pick final answer
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setPhase(0)
    setFeedback('')
  }, [c.id])

  const pickDropToTen = (n) => {
    if (n === c.ones) {
      sound.pairHit(0)
      setFeedback('')
      setPhase(1)
    } else {
      sound.wrong()
      setFeedback(
        t.dropStep1Wrong.replace('{a}', c.a).replace('{pick}', n).replace('{left}', c.a - n),
      )
    }
  }

  const pickRemaining = (n) => {
    if (n === c.rest) {
      sound.pairHit(1)
      setFeedback('')
      setPhase(2)
    } else {
      sound.wrong()
      setFeedback(
        t.dropStep2Wrong
          .replace('{ones}', c.ones)
          .replace('{pick}', n)
          .replace('{sum}', c.ones + n)
          .replace('{b}', c.b),
      )
    }
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {phase < 2 ? (
          <>
            <span className={phase === 1 ? 'gold-num' : 'problem-num'}>{phase === 1 ? 10 : c.a}</span>
            <span className="problem-op">−</span>
            <span className="problem-num">{phase === 1 ? '?' : c.b}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        ) : (
          <>
            <span className="gold-num">10</span>
            <span className="problem-op">−</span>
            <span className="problem-num">{c.rest}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">{solved ? c.answer : '?'}</span>
          </>
        )}
      </div>

      <div className="bridge-stage">
        <div className={`tenframe ${phase >= 1 ? 'tenframe--gold' : ''}`}>
          {Array.from({ length: 10 }, (_, i) => {
            const popped = phase >= 2 && i >= 10 - c.rest
            return (
              <span key={i} className={`tf-cell ${popped ? 'tf-cell--gone' : 'tf-cell--a'}`}>
                {popped ? '×' : <span className="tf-dot" />}
              </span>
            )
          })}
        </div>

        <div className="loose-stack">
          <span className="loose-label">{phase === 0 ? `+${c.ones}` : '0'}</span>
          <div className="loose-dots">
            {Array.from({ length: c.ones }, (_, i) => (
              <span
                key={i}
                className={`loose-dot ${phase >= 1 ? 'is-popped' : isFirst ? 'is-moving' : ''}`}
              />
            ))}
          </div>
        </div>
      </div>

      {phase === 0 ? (
        <>
          <p className="toy-hint">{feedback || t.dropStep1Q}</p>
          <div className="choice-row">
            {c.step1.options.map((n) => (
              <button
                key={n}
                type="button"
                className={`mini-pick ${isFirst && n === c.ones ? 'is-hint' : ''}`}
                onClick={() => pickDropToTen(n)}
              >
                −{n}
              </button>
            ))}
          </div>
        </>
      ) : phase === 1 ? (
        <>
          <p className="toy-hint">
            {feedback || t.dropStep2Q.replace('{ones}', c.ones).replace('{b}', c.b)}
          </p>
          <div className="choice-row">
            {[...new Set([c.rest, Math.max(1, c.rest - 1), c.rest + 1, c.b])]
              .sort((x, y) => x - y)
              .slice(0, 4)
              .map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`mini-pick ${isFirst && n === c.rest ? 'is-hint' : ''}`}
                  onClick={() => pickRemaining(n)}
                >
                  −{n}
                </button>
              ))}
          </div>
        </>
      ) : (
        <>
          <p className="toy-hint">{t.dropFinalQ}</p>
          <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. Mirror Doubles — Child Peels Bees From the Bigger Side Until Equal Twins!
// Then solves the double herself (NOT given away), then adds the stray bee(s)!
// ---------------------------------------------------------------------------
function MirrorDoublesToy({ c, t, isFirst, solved, onAttempt }) {
  const [left, setLeft] = useState(c.a)
  const [right, setRight] = useState(c.b)
  const [peeled, setPeeled] = useState(0)
  const [doubleSolved, setDoubleSolved] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setLeft(c.a)
    setRight(c.b)
    setPeeled(0)
    setDoubleSolved(false)
    setFeedback('')
  }, [c.id, c.a, c.b])

  const matched = left === right && peeled === c.extra

  const peelSide = (side) => {
    if (matched) return
    const mine = side === 'left' ? left : right
    const other = side === 'left' ? right : left
    if (mine <= other) {
      sound.wrong()
      setFeedback(t.mirrorSmallerWarn)
      return
    }
    sound.pairHit(peeled)
    setFeedback('')
    if (side === 'left') setLeft((v) => v - 1)
    else setRight((v) => v - 1)
    setPeeled((v) => v + 1)
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {!matched ? (
          <>
            <span className="problem-num">{c.a}</span>
            <span className="problem-op">+</span>
            <span className="problem-num">{c.b}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        ) : !doubleSolved ? (
          <>
            <span className="gold-num">{left}</span>
            <span className="problem-op">+</span>
            <span className="gold-num">{right}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        ) : (
          <>
            <span className="gold-num">{c.dbl}</span>
            <span className="problem-op">+</span>
            <span className="problem-num">{peeled}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">{solved ? c.answer : '?'}</span>
          </>
        )}
      </div>

      <div className="mirror-stage">
        <button
          type="button"
          className={`mirror-pod ${matched ? 'is-twin' : isFirst && left > right ? 'is-hint' : ''}`}
          disabled={matched}
          onClick={() => peelSide('left')}
        >
          <div className="mirror-bees">
            {Array.from({ length: left }, (_, i) => (
              <span key={i}>🐝</span>
            ))}
          </div>
          <strong>{left}</strong>
        </button>

        <span className="mirror-divider">{matched ? '🪞' : '+'}</span>

        <button
          type="button"
          className={`mirror-pod ${matched ? 'is-twin' : isFirst && right > left ? 'is-hint' : ''}`}
          disabled={matched}
          onClick={() => peelSide('right')}
        >
          <div className="mirror-bees">
            {Array.from({ length: right }, (_, i) => (
              <span key={i}>🐝</span>
            ))}
          </div>
          <strong>{right}</strong>
        </button>

        {peeled > 0 ? (
          <div className="mirror-extra">
            <span>{'🐝'.repeat(peeled)}</span>
            <strong>+{peeled}</strong>
          </div>
        ) : null}
      </div>

      {!matched ? (
        <p className="toy-hint">{feedback || t.mirrorPrompt}</p>
      ) : !doubleSolved ? (
        <>
          <p className="toy-hint">{t.mirrorSolveDouble.replaceAll('{base}', c.base)}</p>
          <OptionBubbles
            options={c.step1.options}
            answer={c.dbl}
            solved={false}
            compact
            onAttempt={(ok) => {
              if (ok) {
                sound.pairHit(2)
                setDoubleSolved(true)
              } else {
                onAttempt(false)
              }
            }}
          />
        </>
      ) : (
        <>
          <p className="toy-hint">
            {t.mirrorAddExtra.replace('{dbl}', c.dbl).replace('{extra}', c.extra)}
          </p>
          <OptionBubbles options={c.step2.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 4 & 5. Cargo Bay — Direct Block Unloading/Loading + Self-Discovered Crack-a-Ten!
// Child taps individual 1-cubes & 10-rods to peel ones & tens (and decides when to crack a 10!).
// On Q2–6, numeric totals are hidden so she reads her own blocks!
// ---------------------------------------------------------------------------
function CargoPeelToy({ c, t, isFirst, solved, onAttempt }) {
  const isSub = c.op === '−'
  const needsCrack = c.trick === 'crack10'

  const [tens, setTens] = useState(c.aTens)
  const [ones, setOnes] = useState(c.aOnes)
  const [cracked, setCracked] = useState(false)
  const [cargoVerified, setCargoVerified] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setTens(c.aTens)
    setOnes(c.aOnes)
    setCracked(false)
    setCargoVerified(false)
    setFeedback('')
  }, [c.id, c.aTens, c.aOnes])

  const currentVal = tens * 10 + ones
  const delta = isSub ? c.a - currentVal : currentVal - c.a

  const tapOne = () => {
    if (cargoVerified) return
    setFeedback('')
    if (isSub) {
      if (ones <= 0) {
        sound.wrong()
        setFeedback(t.cargoCrackHint)
        return
      }
      sound.tap()
      setOnes((v) => v - 1)
    } else {
      if (ones >= 9) return
      sound.tap()
      setOnes((v) => v + 1)
    }
  }

  const tapTen = () => {
    if (cargoVerified) return
    setFeedback('')
    if (isSub) {
      if (tens <= 0) return
      sound.tap()
      setTens((v) => v - 1)
    } else {
      if (tens >= 9) return
      sound.tap()
      setTens((v) => v + 1)
    }
  }

  const crackTen = () => {
    if (cargoVerified || !isSub || tens <= 0 || ones > 12) return
    sound.boom()
    setFeedback('')
    setTens((v) => v - 1)
    setOnes((v) => v + 10)
    setCracked(true)
  }

  const resetCargo = () => {
    sound.tap()
    setTens(c.aTens)
    setOnes(c.aOnes)
    setCracked(false)
    setFeedback('')
  }

  const checkCargo = () => {
    if (currentVal === c.answer) {
      sound.pairHit(2)
      setFeedback('')
      setCargoVerified(true)
    } else {
      sound.wrong()
      setFeedback(
        (isSub ? t.cargoWrongSub : t.cargoWrongAdd).replace('{got}', delta).replace('{want}', c.b),
      )
    }
  }

  const promptText =
    feedback ||
    (needsCrack && !cracked && isFirst
      ? t.cargoCrackHint
      : isFirst
        ? (isSub ? t.cargoFirstTip : t.cargoAddFirstTip).replace('{u}', c.bOnes).replace('{t}', c.bTens)
        : (isSub ? t.cargoUnloadOrder : t.cargoLoadOrder).replace('{b}', c.b))

  return (
    <div className="toy">
      <div className="equation equation--toy">
        <span className="problem-num">{c.a}</span>
        <span className="problem-op">{c.op}</span>
        <span className="problem-num">{c.b}</span>
        <span className="problem-eq">=</span>
        <span className="problem-answer">{solved ? c.answer : '?'}</span>
      </div>

      <p className="toy-hint">{cargoVerified ? t.cargoCountLeft : promptText}</p>

      <div className="cargo-hold">
        {/* Tens Bay */}
        <div className={`cargo-bay ${needsCrack && !cracked && isFirst ? 'is-alert' : ''}`}>
          <div className="cargo-bay-head">
            <span>{t.tensBay}</span>
            {isFirst || cargoVerified ? <strong>{tens * 10}</strong> : null}
          </div>
          <div className="cargo-rods">
            {Array.from({ length: tens }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`stick ${needsCrack && !cracked && isFirst && i === tens - 1 ? 'is-crackable' : ''}`}
                disabled={cargoVerified}
                onClick={isSub ? tapTen : undefined}
                aria-label="10"
              />
            ))}
          </div>
          {!cargoVerified ? (
            <div className="bay-controls">
              <button type="button" className="bay-btn" onClick={tapTen}>
                {isSub ? '− 10' : '+ 10'}
              </button>
              {isSub && needsCrack ? (
                <button
                  type="button"
                  className={`bay-btn bay-btn--crack ${!cracked && isFirst ? 'is-pulse' : ''}`}
                  disabled={tens <= 0 || ones > 12}
                  onClick={crackTen}
                >
                  💥 {t.crackBtn}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Ones Bay */}
        <div className={`cargo-bay ${!cargoVerified && (!needsCrack || cracked) && isFirst ? 'is-guided' : ''}`}>
          <div className="cargo-bay-head">
            <span>{t.onesBay}</span>
            {isFirst || cargoVerified ? <strong>{ones}</strong> : null}
          </div>
          <div className="cargo-cubes">
            {Array.from({ length: ones }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`dot ${cracked && i >= c.aOnes ? 'dot--fresh' : ''}`}
                disabled={cargoVerified}
                onClick={isSub ? tapOne : undefined}
                aria-label="1"
              />
            ))}
          </div>
          {!cargoVerified ? (
            <button
              type="button"
              className={`bay-btn ${isFirst && (!needsCrack || cracked) ? 'is-pulse' : ''}`}
              onClick={tapOne}
            >
              {isSub ? '− 1' : '+ 1'}
            </button>
          ) : null}
        </div>
      </div>

      {!cargoVerified ? (
        <div className="build-actions">
          <button type="button" className="btn btn--soft btn--small" onClick={resetCargo}>
            ↺ {t.cargoUndo}
          </button>
          <button type="button" className="btn btn--trick build-launch" onClick={checkCargo}>
            🚀 {t.checkAnswer}
          </button>
        </div>
      ) : (
        <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 6. Friendly Magnet — Child Chooses Closest Ten, Jumps, Then Picks Boomerang Fix!
// ---------------------------------------------------------------------------
function FriendlyMagnetToy({ c, t, isFirst, solved, onAttempt }) {
  const [stage, setStage] = useState(0) // 0: pick friendly ten, 1: easy jump, 2: choose boomerang adjustment
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setStage(0)
    setFeedback('')
  }, [c.id])

  const tenChoices = [...new Set([Math.max(10, c.friendlyB - 10), c.friendlyB, c.friendlyB + 10])].sort(
    (x, y) => x - y,
  )

  const pickTen = (ten) => {
    if (ten === c.friendlyB) {
      sound.powerup()
      setFeedback('')
      setStage(1)
    } else {
      sound.wrong()
      setFeedback(t.magnetWrongTen.replace('{pick}', ten).replace('{b}', c.b))
    }
  }

  const fixChoices = [
    { op: '+', amt: 1 },
    { op: '−', amt: 1 },
    { op: '+', amt: 2 },
    { op: '−', amt: 2 },
  ]

  const pickFix = (fix) => {
    if (fix.op === c.adjustOp && fix.amt === c.bump) {
      onAttempt(true)
    } else {
      sound.wrong()
      if (fix.op !== c.adjustOp) {
        setFeedback((c.op === '+' ? t.magnetWrongAddDir : t.magnetWrongSubDir).replace('{bump}', c.bump))
      } else {
        setFeedback(t.magnetWrongAmount.replace('{b}', c.b).replace('{fb}', c.friendlyB))
      }
      onAttempt(false)
    }
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {stage === 0 ? (
          <>
            <span className="problem-num">{c.a}</span>
            <span className="problem-op">{c.op}</span>
            <span className="problem-num">{c.b}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        ) : stage === 1 ? (
          <>
            <span className="problem-num">{c.a}</span>
            <span className="problem-op">{c.op}</span>
            <span className="gold-num">{c.friendlyB}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">?</span>
          </>
        ) : (
          <>
            <span className="gold-num">{c.jumpResult}</span>
            <span className="boomerang-chip">{solved ? `${c.adjustOp}${c.bump}` : '🪃 ?'}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">{solved ? c.answer : '?'}</span>
          </>
        )}
      </div>

      {stage === 0 ? (
        <>
          <p className="toy-hint">{feedback || t.magnetPickTenQ.replace('{b}', c.b)}</p>
          <div className="choice-row">
            {tenChoices.map((ten) => (
              <button
                key={ten}
                type="button"
                className={`mini-pick ${isFirst && ten === c.friendlyB ? 'is-hint' : ''}`}
                onClick={() => pickTen(ten)}
              >
                🧲 {ten}
              </button>
            ))}
          </div>
        </>
      ) : stage === 1 ? (
        <>
          <p className="toy-hint">
            {t.magnetJumpQ.replace('{a}', c.a).replace('{op}', c.op).replace('{fb}', c.friendlyB)}
          </p>
          <OptionBubbles
            options={c.step1.options}
            answer={c.step1.answer}
            solved={false}
            compact
            onAttempt={(ok) => {
              if (ok) {
                sound.pairHit(1)
                setFeedback('')
                setStage(2)
              } else {
                onAttempt(false)
              }
            }}
          />
        </>
      ) : (
        <>
          <p className="toy-hint">
            {feedback ||
              t.magnetFixQ
                .replace('{fb}', c.friendlyB)
                .replace('{b}', c.b)
                .replace('{jump}', c.jumpResult)}
          </p>
          <div className="choice-row">
            {fixChoices.map((fix) => {
              const isRight = fix.op === c.adjustOp && fix.amt === c.bump
              return (
                <button
                  key={`${fix.op}${fix.amt}`}
                  type="button"
                  disabled={solved}
                  className={`mini-pick ${isFirst && isRight ? 'is-hint' : ''} ${solved && isRight ? 'is-right' : ''}`}
                  onClick={() => pickFix(fix)}
                >
                  {fix.op}
                  {fix.amt}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 7. Power Arrays — Child Chooses Where to Slice Rows (or Skip-Counts Rows)!
// ---------------------------------------------------------------------------
function ArrayGridToy({ c, t, isFirst, solved, onAttempt }) {
  const [litRows, setLitRows] = useState(0)
  const [splitAt, setSplitAt] = useState(null)

  useEffect(() => {
    setLitRows(0)
    setSplitAt(null)
  }, [c.id])

  const tapRow = (r) => {
    sound.pairHit(r % 4)
    setLitRows(r + 1)
  }

  const cutAt = (rowIndex) => {
    sound.powerup()
    setSplitAt((cur) => (cur === rowIndex ? null : rowIndex))
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        <span className="problem-num">{c.rows}</span>
        <span className="problem-op">×</span>
        <span className="problem-num">{c.cols}</span>
        <span className="problem-eq">=</span>
        <span className="problem-answer">{solved ? c.answer : '?'}</span>
      </div>

      <div className="array-grid">
        {Array.from({ length: c.rows }, (_, r) => {
          const isLit = r < litRows
          const isPart2 = splitAt !== null && r >= splitAt
          return (
            <div key={r} className="array-row-wrap">
              <button
                type="button"
                className={`array-row ${isLit ? 'is-lit' : ''} ${
                  splitAt !== null ? (isPart2 ? 'is-part2' : 'is-part1') : ''
                }`}
                onClick={() => tapRow(r)}
              >
                <span className="array-stars">{c.emoji.repeat(c.cols)}</span>
                <span className="array-count">{isLit ? (r + 1) * c.cols : `+${c.cols}`}</span>
              </button>
              {r < c.rows - 1 ? (
                <button
                  type="button"
                  className={`array-cut ${splitAt === r + 1 ? 'is-active' : ''} ${
                    isFirst && r + 1 === c.anchor && splitAt === null ? 'is-hint' : ''
                  }`}
                  onClick={() => cutAt(r + 1)}
                  aria-label={`split ${r + 1} + ${c.rows - (r + 1)}`}
                >
                  ✂️
                </button>
              ) : null}
            </div>
          )
        })}
      </div>

      <p className="toy-hint">
        {splitAt !== null
          ? t.arraySplitLabel
              .replace('{r1}', splitAt)
              .replace('{r2}', c.rows - splitAt)
              .replaceAll('{cols}', c.cols)
          : t.arrayPrompt}
      </p>

      <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 8. Cookie Fair Share — Child Chooses Smart Dealing Chunks (+1, +2, +5 each)!
// ---------------------------------------------------------------------------
function CookieShareToy({ c, t, isFirst, solved, onAttempt }) {
  const [perShip, setPerShip] = useState(0)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    setPerShip(0)
    setFeedback('')
  }, [c.id])

  const left = c.total - perShip * c.ships
  const done = left <= 0

  const dealChunk = (n) => {
    if (done) return
    const need = n * c.ships
    if (need > left) {
      sound.wrong()
      setFeedback(t.dealChunkTooBig.replace('{n}', n).replace('{need}', need))
      return
    }
    sound.pairHit(n % 4)
    setFeedback('')
    setPerShip((v) => v + n)
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        <span className="problem-num">{c.total}</span>
        <span className="problem-op">÷</span>
        <span className="problem-num">{c.ships}</span>
        <span className="problem-eq">=</span>
        <span className="problem-answer">{solved ? c.answer : '?'}</span>
      </div>

      <div className="cookie-tray">
        <span>{t.leftToDeal.replace('{n}', left)}</span>
        <div className="cookie-pile">{'🍪'.repeat(Math.min(left, 24))}</div>
      </div>

      <div className="share-ships">
        {Array.from({ length: c.ships }, (_, i) => (
          <div key={i} className="share-ship">
            <span className="ship-ufo">🛸</span>
            <span className="ship-cookies">{'🍪'.repeat(perShip)}</span>
            {isFirst || done ? <strong>{perShip}</strong> : null}
          </div>
        ))}
      </div>

      {!done ? (
        <>
          <p className="toy-hint">
            {feedback || t.dealPrompt.replace('{total}', c.total).replace('{ships}', c.ships)}
          </p>
          <div className="choice-row">
            {[1, 2, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`mini-pick ${isFirst && n === 1 ? 'is-hint' : ''}`}
                onClick={() => dealChunk(n)}
              >
                🍪 {t.dealEachBtn.replace('{n}', n)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="toy-hint">{t.allDealt}</p>
          <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

function ConcreteToy({ challenge, t, isFirst, solved, onAttempt }) {
  switch (challenge.trick) {
    case 'bridge10':
      return <Bridge10Toy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'drop10':
      return <Drop10Toy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'doubles':
      return <MirrorDoublesToy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'peel':
    case 'crack10':
      return <CargoPeelToy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'friendly':
      return <FriendlyMagnetToy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'arrays':
      return <ArrayGridToy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    case 'share':
      return <CookieShareToy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
    default:
      return <Bridge10Toy c={challenge} t={t} isFirst={isFirst} solved={solved} onAttempt={onAttempt} />
  }
}

// ---------------------------------------------------------------------------
// Step 2 (Pictorial): Crisp Guided 2-Step Trick Ladder
// ---------------------------------------------------------------------------
function GuidedTwoStep({ challenge, t, solved, onAttempt }) {
  const [step1Done, setStep1Done] = useState(false)

  useEffect(() => {
    setStep1Done(false)
  }, [challenge.id])

  const badge =
    challenge.trick === 'crack10'
      ? `💥 ${challenge.a} = ${challenge.crackedTens * 10} + ${challenge.crackedOnes}`
      : challenge.trick === 'friendly'
        ? `🧲 ${challenge.b} → ${challenge.friendlyB} (${challenge.adjustOp}${challenge.bump})`
        : challenge.trick === 'arrays'
          ? `✂️ ${challenge.rows} × ${challenge.cols} = (${challenge.anchor}×${challenge.cols}) + (${challenge.rest}×${challenge.cols})`
          : challenge.trick === 'peel'
            ? `📦 ${challenge.b} = ${challenge.bOnes} ${t.onesBay} + ${challenge.bTens * 10} ${t.tensBay}`
            : null

  return (
    <div className="guided">
      <div className="equation equation--toy">
        <span className="problem-num">{challenge.equation}</span>
        <span className="problem-eq">=</span>
        <span className="problem-answer">{solved ? challenge.answer : '?'}</span>
      </div>

      {badge ? <span className="guided-chip">{badge}</span> : null}

      <div className="step-ladder">
        <div className={`ladder-card ${step1Done ? 'is-done' : 'is-active'}`}>
          <span className="ladder-tag">{t.step1Prompt}</span>
          <strong>
            {step1Done
              ? challenge.step1.expr.replace('?', challenge.step1.answer)
              : challenge.step1.expr}
          </strong>
          {step1Done ? <span className="ladder-check">✓</span> : null}
        </div>

        {challenge.trick !== 'share' ? (
          <div className={`ladder-card ${solved ? 'is-done' : step1Done ? 'is-active' : 'is-wait'}`}>
            <span className="ladder-tag">{t.step2Prompt}</span>
            <strong>
              {solved
                ? challenge.step2.expr.replace('?', challenge.step2.answer)
                : step1Done
                  ? challenge.step2.expr
                  : '…'}
            </strong>
            {solved ? <span className="ladder-check">✓</span> : null}
          </div>
        ) : null}
      </div>

      {!step1Done ? (
        <OptionBubbles
          options={challenge.step1.options}
          answer={challenge.step1.answer}
          solved={false}
          compact
          onAttempt={(ok) => {
            if (ok) {
              sound.pairHit(1)
              if (challenge.trick === 'share') {
                setStep1Done(true)
                onAttempt(true)
              } else {
                setStep1Done(true)
              }
            } else {
              onAttempt(false)
            }
          }}
        />
      ) : (
        <OptionBubbles
          options={challenge.step2.options}
          answer={challenge.step2.answer}
          solved={solved}
          compact
          onAttempt={onAttempt}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 3 (Abstract): Space Master Mental Solve + Inline `🪄 Use Trick` Wand
// ---------------------------------------------------------------------------
function MasterChallenge({ challenge, t, solved, wandOpen, onToggleWand, onAttempt }) {
  if (wandOpen) {
    return (
      <div className="master-unfolded">
        <ConcreteToy challenge={challenge} t={t} isFirst={false} solved={solved} onAttempt={onAttempt} />
        <button type="button" className="ghost-btn is-open" onClick={onToggleWand}>
          🪄 {t.hideTrickWand}
        </button>
      </div>
    )
  }

  return (
    <div className="master">
      <div className="equation">
        <span className="problem-num">{challenge.equation}</span>
        <span className="problem-eq">=</span>
        <span className={`problem-answer ${solved ? 'is-revealed' : ''}`}>
          {solved ? challenge.answer : '?'}
        </span>
      </div>

      <OptionBubbles options={challenge.options} answer={challenge.answer} solved={solved} onAttempt={onAttempt} />

      <button type="button" className="ghost-btn" onClick={onToggleWand}>
        🪄 {t.useTrickWand}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Unified Challenge Entry Point for PlayScreen
// ---------------------------------------------------------------------------
export default function TrickView({ challenge, questionIndex = 0, t, solved, wandOpen, onToggleWand, onAttempt }) {
  if (challenge.mode === 'concrete') {
    return (
      <ConcreteToy
        challenge={challenge}
        t={t}
        isFirst={questionIndex === 0}
        solved={solved}
        onAttempt={onAttempt}
      />
    )
  }
  if (challenge.mode === 'guided') {
    return <GuidedTwoStep challenge={challenge} t={t} solved={solved} onAttempt={onAttempt} />
  }
  return (
    <MasterChallenge
      challenge={challenge}
      t={t}
      solved={solved}
      wandOpen={wandOpen}
      onToggleWand={onToggleWand}
      onAttempt={onAttempt}
    />
  )
}
