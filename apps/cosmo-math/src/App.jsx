import { useEffect, useMemo, useRef, useState } from 'react'
import { FIRST_BONUS, LOOKS, MEDAL_BONUS, PLANETS, RUN_SIZE, STEPS, STRINGS } from './data.js'
import { makeRun } from './game.js'
import { gameById, rewardChoices } from './arcade/catalog.js'
import { Confetti, Cosmo, StarField } from './Cosmo.jsx'
import TrickView, { TrickDemoCard } from './TrickToys.jsx'
import BreakScreen from './BreakScreen.jsx'
import ClubhouseScreen from './Clubhouse.jsx'
import ArcadeHubScreen from './ArcadeHub.jsx'
import { sound, stopSpeaking } from './sound.js'

const SAVE_KEY = 'cosmo-math-v2'
const DEFAULT_SAVE = {
  dust: 0,
  best: {},
  stepBest: {}, // "planetId:stepNum" -> 1..3 stars
  seenDemo: {}, // "planetId" -> true
  owned: [],
  equipped: 'none',
  muted: false,
  lang: 'en',
  arcadeBest: {},
  arcadeStars: {},
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return DEFAULT_SAVE
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      lang: parsed.lang === 'es' ? 'es' : 'en',
      best: parsed.best && typeof parsed.best === 'object' ? parsed.best : {},
      stepBest: parsed.stepBest && typeof parsed.stepBest === 'object' ? parsed.stepBest : {},
      seenDemo: parsed.seenDemo && typeof parsed.seenDemo === 'object' ? parsed.seenDemo : {},
      owned: Array.isArray(parsed.owned) ? parsed.owned : [],
      arcadeBest: parsed.arcadeBest && typeof parsed.arcadeBest === 'object' ? parsed.arcadeBest : {},
      arcadeStars: parsed.arcadeStars && typeof parsed.arcadeStars === 'object' ? parsed.arcadeStars : {},
    }
  } catch {
    return DEFAULT_SAVE
  }
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const starsFor = (n) => [1, 2, 3].map((i) => i <= n)

export function worldMastered(planetId, save) {
  return (save.stepBest?.[`${planetId}:3`] || 0) > 0 || (save.best?.[planetId] || 0) > 0
}

export function stepStars(planetId, stepNum, save) {
  return save.stepBest?.[`${planetId}:${stepNum}`] || 0
}

export function isWorldUnlocked(index, save) {
  if (index === 0) return true
  return worldMastered(PLANETS[index - 1].id, save)
}

export function isStepUnlocked(planetIndex, stepNum, save) {
  if (!isWorldUnlocked(planetIndex, save)) return false
  const planet = PLANETS[planetIndex]
  if (stepNum === 1 || worldMastered(planet.id, save)) return true
  return stepStars(planet.id, stepNum - 1, save) > 0
}

export function findNextMission(save) {
  for (let i = 0; i < PLANETS.length; i += 1) {
    const p = PLANETS[i]
    if (!isWorldUnlocked(i, save)) break
    for (const s of STEPS) {
      if (isStepUnlocked(i, s.num, save) && stepStars(p.id, s.num, save) === 0) {
        return { planet: p, step: s }
      }
    }
  }
  return null
}

function DustChip({ amount, label }) {
  return (
    <span className="dust-chip" aria-label={`${amount} ${label}`}>
      <span className="dust-glyph">✨</span>
      <strong>{amount}</strong>
    </span>
  )
}

function Medals({ count, size = 'normal' }) {
  return (
    <span className={`medals medals--${size}`} aria-label={`${count} of 3`}>
      {starsFor(count).map((on, i) => (
        <span key={i} className={`medal ${on ? 'is-on' : ''}`} style={{ animationDelay: `${i * 110}ms` }}>
          ★
        </span>
      ))}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Galaxy Map — 8 Trick Worlds × 3 CPA Steps (24 missions)
// ---------------------------------------------------------------------------
function MapScreen({ save, t, onPlay, onClubhouse, onArcade, onToggleSound, onToggleLang }) {
  const look = LOOKS.find((l) => l.id === save.equipped) || null
  const nextMission = findNextMission(save)

  return (
    <div className="screen screen--map">
      <header className="map-header">
        <div className="brand">
          <Cosmo look={look} size="clamp(54px, 8.5vh, 74px)" />
          <div className="brand-text">
            <h1 className="title">{t.title}</h1>
            <p className="subtitle">{t.subtitle}</p>
          </div>
        </div>
        <div className="top-controls">
          <DustChip amount={save.dust} label={t.dust} />
          <button type="button" className="nav-pill" onClick={onClubhouse}>
            🛸 <span>{t.clubhouse}</span>
          </button>
          <button type="button" className="nav-pill nav-pill--arcade" onClick={onArcade}>
            🕹️ <span>{t.arcade}</span>
          </button>
          <button
            type="button"
            className="icon-btn lang-btn"
            onClick={onToggleLang}
            aria-label={save.lang === 'en' ? 'Cambiar a español' : 'Switch to English'}
          >
            {save.lang === 'en' ? 'EN' : 'ES'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            aria-label={save.muted ? t.soundOff : t.soundOn}
          >
            {save.muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      <main className="map-body">
        {nextMission ? (
          <button
            type="button"
            className="hero-continue"
            style={{ '--accent': nextMission.planet.accent, '--accent2': nextMission.planet.accent2 }}
            onClick={() => onPlay(nextMission.planet.id, nextMission.step.num)}
          >
            <span className="planet-orb">{nextMission.planet.emoji}</span>
            <span className="hero-continue-copy">
              <small>
                {t.continueWorld} · {nextMission.step.icon} {nextMission.step.name[save.lang]}
              </small>
              <strong>
                {nextMission.planet.name[save.lang]} — {nextMission.planet.trickName[save.lang]}
              </strong>
              <span>{nextMission.planet.blurb[save.lang]}</span>
            </span>
            <span className="planet-go is-live">▶</span>
          </button>
        ) : (
          <div className="hero-done">
            <h2>🏆 {t.allDone}</h2>
            <p>{t.keepPractising}</p>
          </div>
        )}

        <h2 className="section-label">{t.choosePlanet}</h2>

        <ol className="path">
          {PLANETS.map((planet, i) => {
            const open = isWorldUnlocked(i, save)
            const mastered = worldMastered(planet.id, save)
            const isNextWorld = nextMission?.planet.id === planet.id
            const prev = PLANETS[i - 1]
            return (
              <li className="path-item" key={planet.id}>
                <article
                  className={`world-card ${open ? '' : 'is-locked'} ${isNextWorld ? 'is-next' : ''}`}
                  style={{ '--accent': planet.accent, '--accent2': planet.accent2 }}
                >
                  <div className="world-card-top">
                    <span className="planet-orb" aria-hidden="true">
                      {planet.emoji}
                    </span>
                    <div className="planet-info">
                      <span className="planet-name">
                        {planet.name[save.lang]}
                        <span className="planet-pet-badge" title={planet.pet.name[save.lang]}>
                          {mastered ? planet.pet.emoji : '🥚'}
                        </span>
                      </span>
                      <span className="trick-pill">
                        {planet.trickIcon} {planet.trickName[save.lang]}
                      </span>
                      <span className="planet-blurb">
                        {open
                          ? planet.blurb[save.lang]
                          : t.finishPrev.replace('{planet}', prev.name[save.lang])}
                      </span>
                    </div>
                  </div>

                  {open ? (
                    <div className="step-row">
                      {STEPS.map((s) => {
                        const stepOpen = isStepUnlocked(i, s.num, save)
                        const stars = stepStars(planet.id, s.num, save)
                        const isLive = isNextWorld && nextMission?.step.num === s.num
                        return (
                          <button
                            key={s.num}
                            type="button"
                            className={`step-pill ${stepOpen ? '' : 'is-locked'} ${stars > 0 ? 'is-done' : ''} ${
                              isLive ? 'is-live' : ''
                            }`}
                            onClick={() => {
                              if (!stepOpen) {
                                sound.wrong()
                                return
                              }
                              onPlay(planet.id, s.num)
                            }}
                          >
                            <span className="step-pill-label">
                              {stepOpen ? s.icon : '🔒'} {s.short[save.lang]}
                            </span>
                            <span className="step-pill-stars">
                              {[1, 2, 3].map((n) => (
                                <i key={n} className={n <= stars ? 'is-on' : ''}>
                                  ★
                                </i>
                              ))}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </article>
              </li>
            )
          })}
        </ol>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Play Screen — Animated Trick Intro + 6 Strategy-First Challenges
// ---------------------------------------------------------------------------
function PlayScreen({ planet, stepNum, save, t, onSeenDemo, onFinish, onExit, onToggleSound }) {
  const stepMeta = STEPS.find((s) => s.num === stepNum) || STEPS[0]
  const [run] = useState(() => makeRun(planet, stepNum))
  const [showDemo, setShowDemo] = useState(() => stepNum === 1 && !save.seenDemo?.[planet.id])
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState(false)
  const [missed, setMissed] = useState(false)
  const [wandOpen, setWandOpen] = useState(false)
  const [mood, setMood] = useState('idle')
  const [speech, setSpeech] = useState(t.letsGo)
  const [combo, setCombo] = useState(0)
  const [comboFlash, setComboFlash] = useState(false)
  const [floaters, setFloaters] = useState([])

  const dustRef = useRef(0)
  const firstTryRef = useRef(0)
  const missedRef = useRef(false)
  const solvedRef = useRef(false)
  const timers = useRef([])

  const challenge = run[index]
  const look = LOOKS.find((l) => l.id === save.equipped) || null

  useEffect(
    () => () => {
      timers.current.forEach((id) => clearTimeout(id))
      stopSpeaking()
    },
    [],
  )

  const later = (fn, ms) => {
    const id = setTimeout(fn, ms)
    timers.current.push(id)
    return id
  }

  const resetMood = () => {
    if (solvedRef.current) return
    setMood('idle')
    setSpeech(t.letsGo)
  }

  const handleAttempt = (ok) => {
    if (solvedRef.current) return

    if (ok) {
      solvedRef.current = true
      setSolved(true)
      setMood('happy')
      setSpeech(pick(t.correctSpeech))
      sound.pop()

      const firstTry = !missedRef.current
      const nextCombo = firstTry ? combo + 1 : 0
      const comboBonus = firstTry && nextCombo % 3 === 0 ? 2 : 0
      const gained = (firstTry ? 3 : 2) + comboBonus
      dustRef.current += gained
      if (firstTry) firstTryRef.current += 1

      setCombo(nextCombo)
      if (comboBonus) {
        setComboFlash(true)
        later(() => setComboFlash(false), 950)
        setFloaters([{ id: Date.now(), text: `+${gained} ✨ ${t.combo}`, tone: 'combo' }])
      } else {
        setFloaters([{ id: Date.now(), text: `+${gained} ✨`, tone: 'ok' }])
      }
      later(() => setFloaters([]), 900)
      sound.correct(comboBonus)

      later(() => {
        if (index + 1 >= run.length) {
          onFinish({
            dust: dustRef.current,
            firstTry: firstTryRef.current,
            total: run.length,
          })
          return
        }
        solvedRef.current = false
        missedRef.current = false
        setIndex(index + 1)
        setSolved(false)
        setMissed(false)
        setWandOpen(false)
        setMood('idle')
        setSpeech(t.letsGo)
      }, 1000)
      return
    }

    missedRef.current = true
    setMissed(true)
    if (stepNum === 3) setWandOpen(true)
    setMood('oops')
    setSpeech(pick(t.wrongSpeech))
    sound.wrong()
    later(resetMood, 1150)
  }

  return (
    <div className="screen screen--play">
      <header className="top-bar">
        <div className="bar-left">
          <button type="button" className="icon-btn" onClick={() => onExit(dustRef.current)} aria-label={t.map}>
            🏠
          </button>
          <span className="play-planet" style={{ '--accent': planet.accent }}>
            <span>{planet.emoji}</span>
            <strong>
              {planet.trickName[save.lang]} · {stepMeta.icon} {stepNum}/3
            </strong>
          </span>
        </div>
        <div className="bar-right">
          <button
            type="button"
            className="nav-pill"
            onClick={() => {
              sound.tap()
              setShowDemo((v) => !v)
            }}
          >
            💡 <span>{t.showTrick}</span>
          </button>
          <DustChip amount={save.dust + dustRef.current} label={t.dust} />
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            aria-label={save.muted ? t.soundOff : t.soundOn}
          >
            {save.muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      <div className="round-strip">
        <div className="round-pips" aria-label={`${index + 1} ${t.of} ${run.length}`}>
          {run.map((item, i) => (
            <span
              key={item.id + i}
              className={`pip ${i < index || (i === index && solved) ? 'pip--done' : ''} ${
                i === index && !solved ? 'pip--now' : ''
              }`}
            />
          ))}
          <span className="pip-reward" aria-hidden="true">
            🕹️
          </span>
        </div>
        {combo >= 2 ? <span className="combo-pill">🔥 ×{combo}</span> : null}
      </div>

      <div className="play-body">
        <div className="cosmo-stage">
          <div className={`speech ${mood === 'happy' ? 'speech--happy' : ''}`}>{speech}</div>
          <Cosmo mood={mood} look={look} size="clamp(105px, 20vh, 180px)" />
        </div>

        <section
          className="challenge-card"
          style={{ '--accent': planet.accent, '--accent2': planet.accent2 }}
        >
          {showDemo ? (
            <TrickDemoCard
              planet={planet}
              lang={save.lang}
              t={t}
              onStart={() => {
                onSeenDemo(planet.id)
                setShowDemo(false)
              }}
            />
          ) : (
            <>
              <TrickView
                key={`${challenge.id}-${index}`}
                challenge={challenge}
                questionIndex={index}
                t={t}
                solved={solved}
                wandOpen={wandOpen}
                onToggleWand={() => {
                  sound.tap()
                  setWandOpen((v) => !v)
                }}
                onAttempt={handleAttempt}
              />
              {missed && !solved ? <p className="encourage">{pick(t.almost)}</p> : null}
            </>
          )}
        </section>
      </div>

      {floaters.map((f) => (
        <div key={f.id} className={`floater floater--${f.tone}`}>
          {f.text}
        </div>
      ))}

      {comboFlash ? <Confetti /> : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Streamlined Results + Reward Arcade Choice + Next Step CTA
// ---------------------------------------------------------------------------
function ResultsScreen({
  planet,
  result,
  save,
  t,
  onPlayReward,
  onNextMission,
  onAgain,
  onMap,
}) {
  const look = LOOKS.find((l) => l.id === save.equipped) || null
  const choices = useMemo(() => rewardChoices(planet, save.stepBest, save.best), [planet, save.stepBest, save.best])
  const unlockedGame = result.unlockedGame ? gameById(result.unlockedGame) : null
  const stepMeta = STEPS.find((s) => s.num === result.stepNum) || STEPS[0]

  return (
    <div className="screen screen--results">
      <Confetti />
      <div className="results-card">
        <div className="results-hero">
          <Cosmo mood="happy" look={look} size="clamp(100px, 16vh, 145px)" />
          <div>
            <h1 className="results-title">{t.resultsTitle}</h1>
            <p className="results-planet">
              {planet.emoji} {planet.name[save.lang]} · {stepMeta.icon} {stepMeta.name[save.lang]} ({result.firstTry}/
              {result.total} {t.firstTry})
            </p>
          </div>
        </div>

        <div className="results-summary-row">
          <Medals count={result.medal} size="large" />
          <span className="dust-chip dust-chip--lg">✨ +{result.gained}</span>
        </div>

        {result.rescuedPet || unlockedGame ? (
          <div className="celebrate-banner">
            {result.rescuedPet ? (
              <span>
                {planet.pet.emoji} <strong>{t.rescuedPet}</strong> {planet.pet.name[save.lang]}
              </span>
            ) : null}
            {unlockedGame ? (
              <span>
                {unlockedGame.emoji} <strong>{t.unlockedGame}</strong> {unlockedGame.name[save.lang]}
              </span>
            ) : null}
          </div>
        ) : null}

        {!result.playedReward ? (
          <div className="reward-picker">
            <h2>🕹️ {t.pickReward}</h2>
            <div className="reward-picker-grid">
              {choices.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  className="reward-game-btn"
                  style={{ '--accent': game.color }}
                  onClick={() => onPlayReward(game)}
                >
                  <span className="reward-game-emoji">{game.emoji}</span>
                  <strong>{game.name[save.lang]}</strong>
                  <small>{game.goal[save.lang]}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="results-actions">
          {result.nextMission ? (
            <button type="button" className="btn btn--primary" onClick={() => onNextMission(result.nextMission)}>
              {result.nextMission.planet.emoji} {t.nextMission}: {result.nextMission.step.icon}{' '}
              {result.nextMission.step.name[save.lang]} →
            </button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={onAgain}>
              ▶ {t.replay}
            </button>
          )}
          <button type="button" className="btn btn--soft" onClick={onMap}>
            🏠 {t.toMap}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// App Root
// ---------------------------------------------------------------------------
export default function App() {
  const [save, setSave] = useState(loadSave)
  const [screen, setScreen] = useState('map')
  const [planetId, setPlanetId] = useState(PLANETS[0].id)
  const [stepNum, setStepNum] = useState(1)
  const [runKey, setRunKey] = useState(0)
  const [result, setResult] = useState(null)
  const [activeGame, setActiveGame] = useState(null)
  const [arcadeReturnTo, setArcadeReturnTo] = useState('arcade-hub')
  const [toast, setToast] = useState(null)
  const [toastKey, setToastKey] = useState(0)

  const t = STRINGS[save.lang] || STRINGS.en
  const planet = PLANETS.find((p) => p.id === planetId) || PLANETS[0]
  const look = LOOKS.find((l) => l.id === save.equipped) || null

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save))
    } catch {
      /* private mode */
    }
    sound.muted = save.muted
  }, [save])

  useEffect(() => {
    document.documentElement.lang = save.lang
  }, [save.lang])

  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast, toastKey])

  const showToast = (message) => {
    setToast(message)
    setToastKey((k) => k + 1)
  }

  const startMission = (id, step = 1) => {
    sound.ready()
    sound.tap()
    setPlanetId(id)
    setStepNum(step)
    setRunKey((k) => k + 1)
    setScreen('play')
  }

  const markSeenDemo = (id) => {
    setSave((prev) => ({ ...prev, seenDemo: { ...prev.seenDemo, [id]: true } }))
  }

  const finishRun = (run) => {
    const key = `${planet.id}:${stepNum}`
    const prevStepBest = save.stepBest?.[key] || 0
    const medal = run.firstTry >= RUN_SIZE ? 3 : run.firstTry >= 4 ? 2 : 1
    const firstStepClear = prevStepBest === 0
    const wasMastered = worldMastered(planet.id, save)
    const rescuedPet = stepNum === 3 && !wasMastered
    const unlockedGame = stepNum === 1 && firstStepClear && planet.unlocksGame ? planet.unlocksGame : null
    const bonus = (firstStepClear ? FIRST_BONUS : 0) + MEDAL_BONUS[medal] + (rescuedPet ? 10 : 0)
    const gained = run.dust + bonus

    const nextStepBest = { ...save.stepBest, [key]: Math.max(prevStepBest, medal) }
    const nextBest = stepNum === 3 ? { ...save.best, [planet.id]: Math.max(save.best[planet.id] || 0, medal) } : save.best

    const updatedSave = {
      ...save,
      dust: save.dust + gained,
      best: nextBest,
      stepBest: nextStepBest,
    }
    setSave(updatedSave)

    // Determine next mission (next step in this world, or Step 1 of next world)
    let nextMission = null
    if (stepNum < 3) {
      nextMission = { planet, step: STEPS[stepNum] }
    } else {
      const idx = PLANETS.findIndex((p) => p.id === planet.id)
      if (PLANETS[idx + 1]) nextMission = { planet: PLANETS[idx + 1], step: STEPS[0] }
    }

    setResult({
      stepNum,
      medal,
      gained,
      total: run.total,
      firstTry: run.firstTry,
      rescuedPet,
      unlockedGame,
      nextMission,
      playedReward: false,
    })
    setScreen('results')
    sound.fanfare()
  }

  const exitRun = (dust) => {
    if (dust > 0) setSave((prev) => ({ ...prev, dust: prev.dust + dust }))
    setScreen('map')
  }

  const launchArcade = (game, returnScreen) => {
    sound.ready()
    sound.tap()
    setActiveGame(game)
    setArcadeReturnTo(returnScreen)
    setScreen('arcade-play')
  }

  const bankArcade = ({ id, score, stars, dust }) => {
    setSave((prev) => ({
      ...prev,
      dust: prev.dust + dust,
      arcadeBest: { ...prev.arcadeBest, [id]: Math.max(prev.arcadeBest[id] || 0, score) },
      arcadeStars: { ...prev.arcadeStars, [id]: Math.max(prev.arcadeStars[id] || 0, stars) },
    }))
    if (arcadeReturnTo === 'results') {
      setResult((prev) => (prev ? { ...prev, playedReward: true } : prev))
    }
  }

  const buyLook = (item) => {
    if (save.owned.includes(item.id)) {
      setSave((prev) => ({ ...prev, equipped: item.id }))
      sound.pop()
      return
    }
    if (save.dust < item.price) {
      sound.wrong()
      showToast(t.needMore.replace('{n}', item.price - save.dust))
      return
    }
    setSave((prev) => ({
      ...prev,
      dust: prev.dust - item.price,
      owned: [...prev.owned, item.id],
      equipped: item.id,
    }))
    sound.coin()
    sound.fanfare()
    showToast(`✨ −${item.price} · ${item.name[save.lang]}`)
  }

  const equipLook = (id) => {
    sound.pop()
    setSave((prev) => ({ ...prev, equipped: id }))
  }

  const toggleSound = () => {
    const nextMuted = !save.muted
    sound.muted = nextMuted
    if (!nextMuted) sound.tap()
    setSave((prev) => ({ ...prev, muted: nextMuted }))
  }

  const toggleLang = () => {
    setSave((prev) => ({ ...prev, lang: prev.lang === 'en' ? 'es' : 'en' }))
  }

  const resetProgress = () => {
    try {
      localStorage.removeItem(SAVE_KEY)
    } catch {
      /* ignore */
    }
    setSave(DEFAULT_SAVE)
    setScreen('map')
  }

  return (
    <div className="app">
      <StarField />

      {screen === 'map' ? (
        <MapScreen
          save={save}
          t={t}
          onPlay={startMission}
          onClubhouse={() => {
            sound.tap()
            setScreen('clubhouse')
          }}
          onArcade={() => {
            sound.tap()
            setScreen('arcade-hub')
          }}
          onToggleSound={toggleSound}
          onToggleLang={toggleLang}
        />
      ) : null}

      {screen === 'play' ? (
        <PlayScreen
          key={runKey}
          planet={planet}
          stepNum={stepNum}
          save={save}
          t={t}
          onSeenDemo={markSeenDemo}
          onFinish={finishRun}
          onExit={exitRun}
          onToggleSound={toggleSound}
        />
      ) : null}

      {screen === 'results' && result ? (
        <ResultsScreen
          planet={planet}
          result={result}
          save={save}
          t={t}
          onPlayReward={(game) => launchArcade(game, 'results')}
          onNextMission={(m) => startMission(m.planet.id, m.step.num)}
          onAgain={() => startMission(planet.id, stepNum)}
          onMap={() => setScreen('map')}
        />
      ) : null}

      {screen === 'clubhouse' ? (
        <ClubhouseScreen
          save={save}
          t={t}
          onBack={() => setScreen('map')}
          onBuy={buyLook}
          onEquip={equipLook}
          onToggleSound={toggleSound}
          onReset={resetProgress}
        />
      ) : null}

      {screen === 'arcade-hub' ? (
        <ArcadeHubScreen
          save={save}
          t={t}
          onBack={() => setScreen('map')}
          onLaunchGame={(game) => launchArcade(game, 'arcade-hub')}
          onToggleSound={toggleSound}
        />
      ) : null}

      {screen === 'arcade-play' && activeGame ? (
        <BreakScreen
          key={activeGame.id}
          game={activeGame}
          lang={save.lang}
          look={look}
          record={save.arcadeBest[activeGame.id] || 0}
          canReplay={arcadeReturnTo === 'arcade-hub'}
          onBank={bankArcade}
          onDone={() => setScreen(arcadeReturnTo)}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
