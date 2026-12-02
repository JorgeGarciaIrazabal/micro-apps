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
// 1. Bridge to 10 Toy — Crystal Slicer (8 + 5 -> 10 + 3)
// ---------------------------------------------------------------------------
function Bridge10Toy({ c, t, solved, onAttempt }) {
  const [sliced, setSliced] = useState(false)

  useEffect(() => {
    setSliced(false)
  }, [c.id])

  const doSlice = () => {
    if (sliced) return
    sound.pairHit(1)
    setSliced(true)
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

      <div className="bridge-stage">
        <div className={`tenframe ${sliced ? 'tenframe--gold' : ''}`}>
          {Array.from({ length: 10 }, (_, i) => {
            const isBase = i < c.a
            const isFilled = sliced && !isBase
            return (
              <span
                key={i}
                className={`tf-cell ${isBase ? 'tf-cell--a' : isFilled ? 'tf-cell--b is-pop' : 'tf-cell--ask'}`}
              >
                <span className="tf-dot" />
              </span>
            )
          })}
        </div>

        <div className="loose-stack">
          <span className="loose-label">{sliced ? `+${c.rest}` : `+${c.b}`}</span>
          <div className="loose-dots">
            {Array.from({ length: sliced ? c.rest : c.b }, (_, i) => (
              <span key={i} className={`loose-dot ${!sliced && i < c.need ? 'is-moving' : ''}`} />
            ))}
          </div>
        </div>
      </div>

      {!sliced ? (
        <button type="button" className="btn btn--trick" onClick={doSlice}>
          ✂️ {t.sliceBtn.replace('{need}', c.need)}
        </button>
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
// 2. Drop to 10 Toy — Two-Pop Bubble Dive (13 − 7 -> 10 − 4)
// ---------------------------------------------------------------------------
function Drop10Toy({ c, t, solved, onAttempt }) {
  const [phase, setPhase] = useState(0) // 0: start, 1: dropped to 10, 2: popped rest from 10

  useEffect(() => {
    setPhase(0)
  }, [c.id])

  const popLoose = () => {
    sound.pairHit(0)
    setPhase(1)
  }

  const popRest = () => {
    sound.pairHit(2)
    setPhase(2)
  }

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {phase === 0 ? (
          <>
            <span className="problem-num">{c.a}</span>
            <span className="problem-op">−</span>
            <span className="problem-num">{c.b}</span>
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
              <span key={i} className={`loose-dot ${phase >= 1 ? 'is-popped' : ''}`} />
            ))}
          </div>
        </div>
      </div>

      {phase === 0 ? (
        <button type="button" className="btn btn--trick" onClick={popLoose}>
          🫧 {t.popLooseBtn.replace('{ones}', c.ones)}
        </button>
      ) : phase === 1 ? (
        <>
          <p className="toy-hint">{t.atTen.replace('{rest}', c.rest)}</p>
          <button type="button" className="btn btn--trick" onClick={popRest}>
            🫧 {t.popRestBtn.replace('{rest}', c.rest)}
          </button>
        </>
      ) : (
        <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. Mirror Doubles Toy — Mirror Machine (6 + 7 -> 6 + 6 + 1)
// ---------------------------------------------------------------------------
function MirrorDoublesToy({ c, t, solved, onAttempt }) {
  const [mirrored, setMirrored] = useState(false)

  useEffect(() => {
    setMirrored(false)
  }, [c.id])

  return (
    <div className="toy">
      <div className="equation equation--toy">
        {mirrored ? (
          <>
            <span className="gold-num">{c.dbl}</span>
            <span className="problem-op">+</span>
            <span className="problem-num">{c.extra}</span>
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

      <div className="mirror-stage">
        <div className={`mirror-pod ${mirrored ? 'is-twin' : ''}`}>
          <div className="mirror-bees">
            {Array.from({ length: c.base }, (_, i) => (
              <span key={i}>🐝</span>
            ))}
          </div>
          <strong>{c.base}</strong>
        </div>

        <span className="mirror-divider">{mirrored ? '🪞' : '+'}</span>

        <div className={`mirror-pod ${mirrored ? 'is-twin' : ''}`}>
          <div className="mirror-bees">
            {Array.from({ length: mirrored ? c.base : Math.max(c.a, c.b) }, (_, i) => (
              <span key={i}>🐝</span>
            ))}
          </div>
          <strong>{mirrored ? c.base : Math.max(c.a, c.b)}</strong>
        </div>

        {mirrored ? (
          <div className="mirror-extra">
            <span>{'🐝'.repeat(c.extra)}</span>
            <strong>+{c.extra}</strong>
          </div>
        ) : null}
      </div>

      {!mirrored ? (
        <button
          type="button"
          className="btn btn--trick"
          onClick={() => {
            sound.powerup()
            setMirrored(true)
          }}
        >
          🪞 {t.mirrorBtn.replace('{base}', c.base)}
        </button>
      ) : (
        <>
          <p className="toy-hint">
            {t.mirroredNote
              .replace('{base}', c.base)
              .replace('{dbl}', c.dbl)
              .replace('{extra}', c.extra)}
          </p>
          <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 4 & 5. Cargo Bay Toy — Peel Ones & Tens (World 4) + Crack-a-Ten (World 5)!
// Guides Ones first, then Tens — and celebrates either order!
// ---------------------------------------------------------------------------
function CargoPeelToy({ c, t, solved, onAttempt }) {
  const needsCrack = c.trick === 'crack10'
  const isSub = c.op === '−'

  const [cracked, setCracked] = useState(!needsCrack)
  const [onesDone, setOnesDone] = useState(false)
  const [tensDone, setTensDone] = useState(false)

  useEffect(() => {
    setCracked(!needsCrack)
    setOnesDone(false)
    setTensDone(false)
  }, [c.id, needsCrack])

  const baseTens = cracked && needsCrack ? c.crackedTens : c.aTens
  const baseOnes = cracked && needsCrack ? c.crackedOnes : c.aOnes

  const curTens = tensDone ? (isSub ? baseTens - c.bTens : baseTens + c.bTens) : baseTens
  const curOnes = onesDone ? (isSub ? baseOnes - c.bOnes : baseOnes + c.bOnes) : baseOnes
  const curTotal = curTens * 10 + curOnes

  const crackTen = () => {
    if (cracked) return
    sound.boom()
    setCracked(true)
  }

  const doOnes = () => {
    if (!cracked || onesDone) return
    sound.pairHit(0)
    setOnesDone(true)
  }

  const doTens = () => {
    if (!cracked || tensDone) return
    sound.pairHit(1)
    setTensDone(true)
  }

  const bothDone = onesDone && tensDone

  const hint = !cracked
    ? t.needCrack
    : !onesDone
      ? (isSub ? t.unloadOnes : t.loadOnes).replace('{u}', c.bOnes)
      : !tensDone
        ? (isSub ? t.unloadTens : t.loadTens).replace('{t}', c.bTens)
        : t.doneBay

  return (
    <div className="toy">
      <div className="equation equation--toy">
        <span className="problem-num">{c.a}</span>
        <span className="problem-op">{c.op}</span>
        <span className="problem-num">{c.b}</span>
        <span className="problem-eq">=</span>
        <span className="problem-answer">{solved ? c.answer : '?'}</span>
      </div>

      <p className="toy-hint">{hint}</p>

      <div className="cargo-hold">
        {/* Tens Bay */}
        <div className={`cargo-bay ${!cracked ? 'is-alert' : onesDone && !tensDone ? 'is-guided' : ''}`}>
          <div className="cargo-bay-head">
            <span>{t.tensBay}</span>
            <strong>{curTens * 10}</strong>
          </div>
          <div className="cargo-rods">
            {Array.from({ length: curTens }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`stick ${!cracked && i === curTens - 1 ? 'is-crackable' : ''}`}
                onClick={!cracked ? crackTen : undefined}
                aria-label="10"
              />
            ))}
          </div>
          {!cracked ? (
            <button type="button" className="bay-btn bay-btn--crack" onClick={crackTen}>
              💥 {t.crackBtn}
            </button>
          ) : (
            <button
              type="button"
              className={`bay-btn ${onesDone && !tensDone ? 'is-pulse' : ''}`}
              disabled={tensDone}
              onClick={doTens}
            >
              {tensDone ? '✓' : `${c.op} ${c.bTens * 10}`}
            </button>
          )}
        </div>

        {/* Ones Bay — Guided FIRST once cracked! */}
        <div className={`cargo-bay ${cracked && !onesDone ? 'is-guided' : ''}`}>
          <div className="cargo-bay-head">
            <span>{t.onesBay}</span>
            <strong>{curOnes}</strong>
          </div>
          <div className="cargo-cubes">
            {Array.from({ length: curOnes }, (_, i) => (
              <span key={i} className={`dot ${cracked && needsCrack && i >= c.aOnes ? 'dot--fresh' : ''}`} />
            ))}
          </div>
          <button
            type="button"
            className={`bay-btn ${cracked && !onesDone ? 'is-pulse' : ''}`}
            disabled={!cracked || onesDone}
            onClick={doOnes}
          >
            {onesDone ? '✓' : `${c.op} ${c.bOnes}`}
          </button>
        </div>
      </div>

      {onesDone || tensDone ? (
        <div className="cargo-running">
          {onesDone && !tensDone ? (
            <span>
              {c.a} {c.op} {c.bOnes} = <b>{curTotal}</b> → {c.op} {c.bTens * 10}
            </span>
          ) : tensDone && !onesDone ? (
            <span>
              {c.a} {c.op} {c.bTens * 10} = <b>{curTotal}</b> → {c.op} {c.bOnes}
            </span>
          ) : (
            <span>
              {curTens * 10} + {curOnes} = <b>?</b>
            </span>
          )}
        </div>
      ) : null}

      {bothDone ? (
        <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 6. Friendly Magnet Toy — Magic 9 & Friendly Tens (63 − 19 -> 63 − 20 + 1)
// ---------------------------------------------------------------------------
function FriendlyMagnetToy({ c, t, solved, onAttempt }) {
  const [stage, setStage] = useState(0) // 0: snap magnet, 1: easy jump, 2: boomerang pay-back

  useEffect(() => {
    setStage(0)
  }, [c.id])

  const snap = () => {
    sound.powerup()
    setStage(1)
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
            <span className="problem-op">{c.adjustOp}</span>
            <span className="boomerang-chip">{c.bump}</span>
            <span className="problem-eq">=</span>
            <span className="problem-answer">{solved ? c.answer : '?'}</span>
          </>
        )}
      </div>

      {stage === 0 ? (
        <button type="button" className="btn btn--trick" onClick={snap}>
          🧲 {t.snapFriendlyBtn.replace('{b}', c.b).replace('{fb}', c.friendlyB)}
        </button>
      ) : stage === 1 ? (
        <>
          <div className="boomerang-reminder">
            🪃 {c.adjustOp}
            {c.bump}
          </div>
          <OptionBubbles
            options={c.step1.options}
            answer={c.step1.answer}
            solved={false}
            compact
            onAttempt={(ok) => {
              if (ok) {
                sound.pairHit(1)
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
            {(c.op === '+' ? t.payBackAdd : t.payBackSub).replaceAll('{bump}', c.bump)}
          </p>
          <OptionBubbles options={c.step2.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 7. Power Arrays Toy — Interactive Skip-Count Rows & Friendly Split!
// ---------------------------------------------------------------------------
function ArrayGridToy({ c, t, solved, onAttempt }) {
  const [litRows, setLitRows] = useState(0)
  const [split, setSplit] = useState(false)

  useEffect(() => {
    setLitRows(0)
    setSplit(false)
  }, [c.id])

  const tapRow = (r) => {
    sound.pairHit(r % 4)
    setLitRows(r + 1)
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
          const isPart2 = split && r >= c.anchor
          return (
            <button
              key={r}
              type="button"
              className={`array-row ${isLit ? 'is-lit' : ''} ${isPart2 ? 'is-part2' : split ? 'is-part1' : ''}`}
              onClick={() => tapRow(r)}
            >
              <span className="array-stars">{c.emoji.repeat(c.cols)}</span>
              <span className="array-count">{isLit ? (r + 1) * c.cols : `+${c.cols}`}</span>
            </button>
          )
        })}
      </div>

      {c.rows >= 4 && !split ? (
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            sound.powerup()
            setSplit(true)
            setLitRows(c.rows)
          }}
        >
          ✂️ {t.splitArrayBtn.replace('{r1}', c.anchor).replace('{r2}', c.rest).replaceAll('{cols}', c.cols)}
        </button>
      ) : (
        <p className="toy-hint">
          {split
            ? `(${c.anchor} × ${c.cols} = ${c.part1}) + (${c.rest} × ${c.cols} = ${c.part2})`
            : t.tapRows.replace('{cols}', c.cols)}
        </p>
      )}

      <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
    </div>
  )
}

// ---------------------------------------------------------------------------
// 8. Cookie Share Toy — Deal Space Cookies Equally Across UFO Ships!
// ---------------------------------------------------------------------------
function CookieShareToy({ c, t, solved, onAttempt }) {
  const [rounds, setRounds] = useState(0)

  useEffect(() => {
    setRounds(0)
  }, [c.id])

  const left = c.total - rounds * c.ships
  const done = left <= 0

  const dealRound = () => {
    if (done) return
    sound.pairHit(rounds % 4)
    setRounds((r) => r + 1)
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
          <button key={i} type="button" className="share-ship" onClick={dealRound}>
            <span className="ship-ufo">🛸</span>
            <span className="ship-cookies">{'🍪'.repeat(rounds)}</span>
            <strong>{rounds}</strong>
          </button>
        ))}
      </div>

      {!done ? (
        <button type="button" className="btn btn--trick" onClick={dealRound}>
          🍪 {t.dealRoundBtn}
        </button>
      ) : (
        <>
          <p className="toy-hint">{t.allDealt}</p>
          <OptionBubbles options={c.options} answer={c.answer} solved={solved} onAttempt={onAttempt} compact />
        </>
      )}
    </div>
  )
}

function ConcreteToy({ challenge, t, solved, onAttempt }) {
  switch (challenge.trick) {
    case 'bridge10':
      return <Bridge10Toy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'drop10':
      return <Drop10Toy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'doubles':
      return <MirrorDoublesToy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'peel':
    case 'crack10':
      return <CargoPeelToy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'friendly':
      return <FriendlyMagnetToy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'arrays':
      return <ArrayGridToy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    case 'share':
      return <CookieShareToy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
    default:
      return <Bridge10Toy c={challenge} t={t} solved={solved} onAttempt={onAttempt} />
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
        <ConcreteToy challenge={challenge} t={t} solved={solved} onAttempt={onAttempt} />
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
export default function TrickView({ challenge, t, solved, wandOpen, onToggleWand, onAttempt }) {
  if (challenge.mode === 'concrete') {
    return <ConcreteToy challenge={challenge} t={t} solved={solved} onAttempt={onAttempt} />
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
