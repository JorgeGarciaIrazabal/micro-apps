import { useEffect, useRef, useState } from 'react'
import { ArcadeEngine, H, MAX_HEARTS, W } from './arcade/engine.js'
import { draw } from './arcade/draw.js'
import { flavorText, SHOT_INFO } from './arcade/flavor.js'
import { sound } from './sound.js'
import './arcade/Arcade.css'

const COPY = {
  en: {
    play: 'Let’s Play!',
    back: 'Back',
    paused: 'Paused',
    resume: 'Keep playing',
    exit: 'Exit & keep stars',
    won: 'You did it!',
    niceTry: 'Great try!',
    again: 'Play again',
    done: 'Continue',
    score: 'Score',
    best: 'Best',
    pauseLabel: 'Pause game',
  },
  es: {
    play: '¡A jugar!',
    back: 'Volver',
    paused: 'En pausa',
    resume: 'Seguir jugando',
    exit: 'Salir y guardar ✨',
    won: '¡Lo lograste!',
    niceTry: '¡Buen intento!',
    again: 'Jugar otra vez',
    done: 'Seguir',
    score: 'Puntos',
    best: 'Récord',
    pauseLabel: 'Pausar juego',
  },
}

export default function BreakScreen({
  game,
  lang = 'en',
  look = null,
  record = 0,
  canReplay = false,
  onDone,
  onBank,
}) {
  const t = COPY[lang] || COPY.en
  const [runId, setRunId] = useState(0)
  const engineRef = useRef(null)
  if (!engineRef.current) engineRef.current = new ArcadeEngine(game, Math.random, look)

  const canvasRef = useRef(null)
  const gestureRef = useRef(null)
  const bankedRef = useRef(false)
  const onBankRef = useRef(onBank)
  onBankRef.current = onBank

  const [phase, setPhase] = useState('ready') // ready | playing | paused | complete
  const [hud, setHud] = useState({
    score: 0,
    hearts: MAX_HEARTS,
    progress: 0,
    goalLabel: engineRef.current.goalStatus(lang),
    combo: 1,
    banner: '',
    won: false,
    stars: 0,
    dust: 0,
  })

  const bankOnce = () => {
    if (bankedRef.current) return
    bankedRef.current = true
    const e = engineRef.current
    onBankRef.current?.({
      id: game.id,
      score: e.score,
      stars: e.starsEarned(),
      dust: e.stardustEarned(),
      won: e.won,
    })
  }

  const restart = () => {
    sound.tap()
    engineRef.current = new ArcadeEngine(game, Math.random, look)
    bankedRef.current = false
    setRunId((n) => n + 1)
    setPhase('playing')
  }

  const exitNow = () => {
    sound.tap()
    bankOnce()
    onDone()
  }

  // Main animation loop
  useEffect(() => {
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!ctx) return undefined
    let raf = 0
    let last = performance.now()
    let lastHud = 0
    let lastScoreSfx = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = W * dpr
    c.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const tick = (now) => {
      const e = engineRef.current
      if (phase === 'playing') {
        e.update(Math.min((now - last) / 1000, 0.05))
        if (e.events.length) {
          for (const ev of e.events) {
            if (ev === 'score') {
              if (now - lastScoreSfx > 95) {
                sound.playArcade('score')
                lastScoreSfx = now
              }
            } else {
              sound.playArcade(ev)
            }
          }
          e.events = []
        }
        if (e.completed) {
          bankOnce()
          setPhase('complete')
        }
      }
      last = now
      draw(ctx, e)

      if (now - lastHud > 90 || e.completed) {
        const banner = e.notice
          ? flavorText(e.notice.type, lang, e.notice.data)
          : e.power
            ? flavorText(e.power, lang)
            : game.kind === 'sling'
              ? SHOT_INFO[e.projectile?.type || e.sling?.nextShot || 'heavy'][lang]
              : game.cue[lang]
        setHud({
          score: e.score,
          hearts: e.hearts,
          progress: e.goalProgress(),
          goalLabel: e.goalStatus(lang),
          combo: e.combo,
          banner,
          won: e.won,
          stars: e.starsEarned(),
          dust: e.stardustEarned(),
        })
        lastHud = now
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, game.id, lang, runId])

  // Keyboard & tab-blur safety
  useEffect(() => {
    const pauseIfPlaying = () => {
      if (phase === 'playing') setPhase('paused')
    }
    const keyMap = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
      a: 'left',
      d: 'right',
      w: 'up',
      s: 'down',
    }
    const onKeyDown = (event) => {
      if (phase !== 'playing') return
      const key = keyMap[event.key]
      if (key) {
        event.preventDefault()
        engineRef.current.input[key] = true
        if (!event.repeat) {
          engineRef.current.steer(key === 'left' ? -1 : key === 'right' ? 1 : 0, key === 'up' ? -1 : key === 'down' ? 1 : 0)
        }
      }
      if (event.code === 'Space') {
        event.preventDefault()
        if (!event.repeat) engineRef.current.action()
      }
      if (event.key === 'Escape') setPhase('paused')
    }
    const onKeyUp = (event) => {
      const key = keyMap[event.key]
      if (key) engineRef.current.input[key] = false
    }
    const onVis = () => {
      if (document.hidden) pauseIfPlaying()
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', pauseIfPlaying)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', pauseIfPlaying)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [phase])

  const toCanvas = (event) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) * W) / rect.width,
      y: ((event.clientY - rect.top) * H) / rect.height,
    }
  }

  const handlePointer = (event, type) => {
    if (phase !== 'playing') return
    event.preventDefault()
    const pt = toCanvas(event)
    if (type === 'down') {
      canvasRef.current.setPointerCapture(event.pointerId)
      gestureRef.current = pt
    }
    if (type === 'move' && !gestureRef.current) return
    if (game.kind === 'snake' && gestureRef.current) {
      const dx = pt.x - gestureRef.current.x
      const dy = pt.y - gestureRef.current.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
        if (Math.abs(dx) > Math.abs(dy)) engineRef.current.steer(Math.sign(dx), 0)
        else engineRef.current.steer(0, Math.sign(dy))
        gestureRef.current = pt
      }
    }
    engineRef.current.pointer(pt.x, pt.y, type)
    if (type === 'up') gestureRef.current = null
  }

  const bestScore = Math.max(record, hud.score)

  return (
    <div className={`screen screen--arcade arcade--${game.kind}`} style={{ '--game-color': game.color }}>
      <div className="arcade-shell">
        <header className="arcade-topbar">
          <div className="arcade-title-wrap">
            <span style={{ fontSize: 26 }}>{game.emoji}</span>
            <h1>{game.name[lang]}</h1>
          </div>
          <button
            type="button"
            className="arcade-pause"
            aria-label={t.pauseLabel}
            disabled={phase !== 'playing'}
            onClick={() => {
              sound.tap()
              setPhase('paused')
            }}
          >
            Ⅱ
          </button>
        </header>

        <div className="arcade-hud">
          <div className="arcade-hearts" aria-label={`${hud.hearts} of ${MAX_HEARTS}`}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => (
              <span key={i} className={i < hud.hearts ? '' : 'is-lost'}>
                ❤️
              </span>
            ))}
          </div>

          <div className="arcade-goal">
            <span className="arcade-goal-label">{hud.goalLabel}</span>
            <div className="arcade-goal-track">
              <span style={{ width: `${Math.round(hud.progress * 100)}%` }} />
            </div>
          </div>

          <span className="arcade-score">{hud.score}</span>
        </div>

        <div className="arcade-banner" aria-live="polite">
          <span>{hud.banner}</span>
          {hud.combo > 1 ? <strong>×{hud.combo}</strong> : null}
        </div>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            data-game={game.id}
            data-kind={game.kind}
            aria-label={game.name[lang]}
            onPointerDown={(e) => handlePointer(e, 'down')}
            onPointerMove={(e) => handlePointer(e, 'move')}
            onPointerUp={(e) => handlePointer(e, 'up')}
            onPointerCancel={() => {
              gestureRef.current = null
              engineRef.current.dragging = false
            }}
          />

          {phase === 'ready' ? (
            <div className="arcade-overlay">
              <div className="arcade-card">
                <div className="arcade-hero-icon">{game.emoji}</div>
                <h2>{game.name[lang]}</h2>
                <span className="arcade-goal-chip">{game.goal[lang]}</span>
                <p className="arcade-cue">{game.cue[lang]}</p>
                <button
                  type="button"
                  className="arcade-primary"
                  onClick={() => {
                    sound.tap()
                    setPhase('playing')
                  }}
                >
                  ▶ {t.play}
                </button>
                <button type="button" className="arcade-secondary" onClick={exitNow}>
                  {t.back}
                </button>
              </div>
            </div>
          ) : null}

          {phase === 'paused' ? (
            <div className="arcade-overlay">
              <div className="arcade-card">
                <div className="arcade-hero-icon">🌙</div>
                <h2>{t.paused}</h2>
                <p className="arcade-cue">{game.cue[lang]}</p>
                <button
                  type="button"
                  className="arcade-primary"
                  onClick={() => {
                    sound.tap()
                    setPhase('playing')
                  }}
                >
                  ▶ {t.resume}
                </button>
                <button type="button" className="arcade-secondary" onClick={exitNow}>
                  {t.exit}
                </button>
              </div>
            </div>
          ) : null}

          {phase === 'complete' ? (
            <div className="arcade-overlay">
              <div className="arcade-card">
                <div className="arcade-hero-icon">{hud.won ? '🏆' : '🌟'}</div>
                <h2>{hud.won ? t.won : t.niceTry}</h2>
                <div className="arcade-stars">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={n <= hud.stars ? 'is-on' : ''}>
                      ★
                    </span>
                  ))}
                </div>
                <div className="arcade-score-summary">
                  <span>
                    {t.score}: <strong>{hud.score}</strong>
                  </span>
                  <span>
                    {t.best}: <strong>{bestScore}</strong>
                  </span>
                </div>
                <span className="arcade-goal-chip">✨ +{hud.dust}</span>
                <button type="button" className="arcade-primary" onClick={exitNow}>
                  {t.done} →
                </button>
                {canReplay ? (
                  <button type="button" className="arcade-secondary" onClick={restart}>
                    ↺ {t.again}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {game.kind === 'snake' && phase === 'playing' ? (
          <div className="snake-pad">
            <button type="button" className="snake-btn" onPointerDown={(e) => { e.preventDefault(); engineRef.current.steer(-1, 0) }}>
              ←
            </button>
            <button type="button" className="snake-btn" onPointerDown={(e) => { e.preventDefault(); engineRef.current.steer(0, -1) }}>
              ↑
            </button>
            <button type="button" className="snake-btn" onPointerDown={(e) => { e.preventDefault(); engineRef.current.steer(0, 1) }}>
              ↓
            </button>
            <button type="button" className="snake-btn" onPointerDown={(e) => { e.preventDefault(); engineRef.current.steer(1, 0) }}>
              →
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
