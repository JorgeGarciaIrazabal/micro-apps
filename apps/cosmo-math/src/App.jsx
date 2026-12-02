import { useEffect, useMemo, useRef, useState } from 'react'
import { FIRST_BONUS, LOOKS, MEDAL_BONUS, PLANETS, RUN_SIZE, STRINGS } from './data.js'
import { makeRun } from './game.js'
import { gameById, rewardChoices } from './arcade/catalog.js'
import { Confetti, Cosmo, StarField } from './Cosmo.jsx'
import ChallengeView from './Challenges.jsx'
import BreakScreen from './BreakScreen.jsx'
import ClubhouseScreen from './Clubhouse.jsx'
import ArcadeHubScreen from './ArcadeHub.jsx'
import { sound, stopSpeaking } from './sound.js'

const SAVE_KEY = 'cosmo-math-v2'
const DEFAULT_SAVE = {
  dust: 0,
  best: {},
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
// Galaxy Map (Simplified 6-world hub with 1-tap Continue + Cosmo + Arcade)
// ---------------------------------------------------------------------------
function MapScreen({ save, t, onPlay, onClubhouse, onArcade, onToggleSound, onToggleLang }) {
  const look = LOOKS.find((l) => l.id === save.equipped) || null
  const completed = (id) => (save.best[id] || 0) > 0
  const unlocked = (index) => index === 0 || completed(PLANETS[index - 1].id)
  const nextPlanet = PLANETS.find((p, i) => unlocked(i) && !completed(p.id))
  const allDone = PLANETS.every((p) => completed(p.id))

  return (
    <div className="screen screen--map">
      <header className="map-header">
        <div className="brand">
          <Cosmo look={look} size="clamp(54px, 8.5vh, 76px)" />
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
        {nextPlanet ? (
          <button
            type="button"
            className="hero-continue"
            style={{ '--accent': nextPlanet.accent, '--accent2': nextPlanet.accent2 }}
            onClick={() => onPlay(nextPlanet.id)}
          >
            <span className="planet-orb">{nextPlanet.emoji}</span>
            <span className="hero-continue-copy">
              <small>{t.continueWorld}</small>
              <strong>{nextPlanet.name[save.lang]}</strong>
              <span>{nextPlanet.blurb[save.lang]}</span>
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
            const open = unlocked(i)
            const medals = save.best[planet.id] || 0
            const isNext = nextPlanet?.id === planet.id
            const prev = PLANETS[i - 1]
            const rescued = medals > 0
            return (
              <li className="path-item" key={planet.id}>
                <button
                  type="button"
                  className={`planet-card ${open ? '' : 'is-locked'} ${isNext ? 'is-next' : ''}`}
                  style={{ '--accent': planet.accent, '--accent2': planet.accent2 }}
                  onClick={() => {
                    if (!open) {
                      sound.wrong()
                      return
                    }
                    onPlay(planet.id)
                  }}
                  aria-disabled={!open}
                >
                  <span className="planet-orb" aria-hidden="true">
                    {planet.emoji}
                  </span>
                  <span className="planet-info">
                    <span className="planet-name">
                      {planet.name[save.lang]}
                      <span className="planet-pet-badge" title={planet.pet.name[save.lang]}>
                        {rescued ? planet.pet.emoji : '🥚'}
                      </span>
                    </span>
                    <span className="planet-blurb">
                      {open
                        ? planet.blurb[save.lang]
                        : t.finishToUnlock.replace('{planet}', prev.name[save.lang])}
                    </span>
                    {open ? <Medals count={medals} /> : <span className="lock-row">🔒 {t.locked}</span>}
                  </span>
                  <span className={`planet-go ${isNext ? 'is-live' : ''}`}>{open ? '▶' : '🔒'}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Math Lesson Screen (6 snappy challenges -> arcade reward at the finish!)
// ---------------------------------------------------------------------------
function PlayScreen({ planet, save, t, forcedType, onFinish, onExit, onToggleSound }) {
  const [run] = useState(() => makeRun(planet, forcedType))
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState(false)
  const [missed, setMissed] = useState(false)
  const [helperOpen, setHelperOpen] = useState(false)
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
        later(() => setComboFlash(false), 1000)
        setFloaters([{ id: Date.now(), text: `+${gained} ✨ ${t.combo}`, tone: 'combo' }])
      } else {
        setFloaters([{ id: Date.now(), text: `+${gained} ✨`, tone: 'ok' }])
      }
      later(() => setFloaters([]), 950)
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
        setHelperOpen(false)
        setMood('idle')
        setSpeech(t.letsGo)
      }, 1050)
      return
    }

    missedRef.current = true
    setMissed(true)
    setHelperOpen(true)
    setMood('oops')
    setSpeech(pick(t.wrongSpeech))
    sound.wrong()
    later(resetMood, 1200)
  }

  return (
    <div className="screen screen--play">
      <header className="top-bar">
        <div className="bar-left">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onExit(dustRef.current)}
            aria-label={t.map}
          >
            🏠
          </button>
          <span className="play-planet" style={{ '--accent': planet.accent }}>
            <span>{planet.emoji}</span>
            <strong>{planet.name[save.lang]}</strong>
          </span>
        </div>
        <div className="bar-right">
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
          <Cosmo mood={mood} look={look} size="clamp(110px, 22vh, 190px)" />
        </div>

        <section
          className="challenge-card"
          style={{ '--accent': planet.accent, '--accent2': planet.accent2 }}
        >
          <ChallengeView
            key={`${challenge.id}-${index}`}
            challenge={challenge}
            t={t}
            lang={save.lang}
            solved={solved}
            helperOpen={helperOpen}
            onHelperToggle={() => {
              sound.tap()
              setHelperOpen((v) => !v)
            }}
            onAttempt={handleAttempt}
          />
          {missed && !solved && challenge.type !== 'build' ? (
            <p className="encourage">{pick(t.almost)}</p>
          ) : null}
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
// Streamlined Results + Optional Reward Game Picker
// ---------------------------------------------------------------------------
function ResultsScreen({
  planet,
  result,
  save,
  t,
  onPlayReward,
  onNextWorld,
  onAgain,
  onMap,
}) {
  const look = LOOKS.find((l) => l.id === save.equipped) || null
  const choices = useMemo(() => rewardChoices(planet, save.best), [planet, save.best])
  const unlockedGame = result.unlockedGame ? gameById(result.unlockedGame) : null

  return (
    <div className="screen screen--results">
      <Confetti />
      <div className="results-card">
        <div className="results-hero">
          <Cosmo mood="happy" look={look} size="clamp(100px, 17vh, 150px)" />
          <div>
            <h1 className="results-title">{t.resultsTitle}</h1>
            <p className="results-planet">
              {planet.emoji} {planet.name[save.lang]} · {result.firstTry}/{result.total} {t.firstTry}
            </p>
          </div>
        </div>

        <div className="results-summary-row">
          <Medals count={result.medal} size="large" />
          <span className="dust-chip dust-chip--lg">✨ +{result.gained}</span>
        </div>

        {result.firstClear ? (
          <div className="celebrate-banner">
            <span>
              {planet.pet.emoji} <strong>{t.rescuedPet}</strong> {planet.pet.name[save.lang]}
            </span>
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
          {result.unlocked ? (
            <button type="button" className="btn btn--primary" onClick={onNextWorld}>
              {result.unlocked.emoji} {t.nextWorld}: {result.unlocked.name[save.lang]} →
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
const FORCED_TYPES = ['choice', 'missing', 'groups', 'pair', 'compare', 'sequence', 'build', 'word']

export default function App() {
  const [save, setSave] = useState(loadSave)
  const [screen, setScreen] = useState('map') // map | play | results | clubhouse | arcade-hub | arcade-play
  const [planetId, setPlanetId] = useState(PLANETS[0].id)
  const [runKey, setRunKey] = useState(0)
  const [result, setResult] = useState(null)
  const [activeGame, setActiveGame] = useState(null)
  const [arcadeReturnTo, setArcadeReturnTo] = useState('arcade-hub')
  const [toast, setToast] = useState(null)
  const [toastKey, setToastKey] = useState(0)

  const t = STRINGS[save.lang] || STRINGS.en
  const planet = PLANETS.find((p) => p.id === planetId) || PLANETS[0]
  const look = LOOKS.find((l) => l.id === save.equipped) || null

  const forcedType = useMemo(() => {
    if (!import.meta.env.DEV) return null
    const value = new URLSearchParams(window.location.search).get('type')
    return FORCED_TYPES.includes(value) ? value : null
  }, [])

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

  const startPlanet = (id) => {
    sound.ready()
    sound.tap()
    setPlanetId(id)
    setRunKey((k) => k + 1)
    setScreen('play')
  }

  const finishRun = (run) => {
    const prevBest = save.best[planet.id] || 0
    const medal = run.firstTry >= RUN_SIZE ? 3 : run.firstTry >= 4 ? 2 : 1
    const best = Math.max(prevBest, medal)
    const firstClear = prevBest === 0
    const bonus = (firstClear ? FIRST_BONUS : 0) + MEDAL_BONUS[medal]
    const gained = run.dust + bonus
    const idx = PLANETS.findIndex((p) => p.id === planet.id)
    const next = PLANETS[idx + 1] || null

    setSave((prev) => ({
      ...prev,
      dust: prev.dust + gained,
      best: { ...prev.best, [planet.id]: best },
    }))
    setResult({
      medal,
      best,
      firstClear,
      gained,
      total: run.total,
      firstTry: run.firstTry,
      unlocked: firstClear ? next : null,
      unlockedGame: firstClear ? planet.unlocksGame : null,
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
          onPlay={startPlanet}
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
          save={save}
          t={t}
          forcedType={forcedType}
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
          onNextWorld={() => startPlanet(result.unlocked.id)}
          onAgain={() => startPlanet(planet.id)}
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
