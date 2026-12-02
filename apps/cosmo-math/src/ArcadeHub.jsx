import { PLANETS } from './data.js'
import { ARCADE_GAMES, isGameUnlocked } from './arcade/catalog.js'
import { sound } from './sound.js'

export default function ArcadeHubScreen({ save, t, onBack, onLaunchGame, onToggleSound }) {
  return (
    <div className="screen screen--arcade-hub">
      <header className="top-bar">
        <div className="bar-left">
          <button type="button" className="icon-btn" onClick={onBack} aria-label={t.map}>
            ←
          </button>
          <h1 className="bar-title">🕹️ {t.arcadeTitle}</h1>
        </div>
        <div className="bar-right">
          <span className="dust-chip">
            <span className="dust-glyph">✨</span>
            <strong>{save.dust}</strong>
          </span>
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

      <div className="hub-body">
        <p className="hub-sub">{t.arcadeSub}</p>
        <div className="hub-grid">
          {ARCADE_GAMES.map((game) => {
            const open = isGameUnlocked(game, save.stepBest, save.best)
            const stars = save.arcadeStars?.[game.id] || 0
            const best = save.arcadeBest?.[game.id] || 0
            const unlockWorld = PLANETS.find((p) => p.id === game.unlockPlanet)
            return (
              <article
                key={game.id}
                className={`hub-card ${open ? '' : 'is-locked'}`}
                style={{ '--accent': game.color }}
              >
                <div className="hub-card-top">
                  <span className="hub-emoji">{open ? game.emoji : '🔒'}</span>
                  <div className="hub-stars">
                    {[1, 2, 3].map((n) => (
                      <span key={n} className={n <= stars ? 'is-on' : ''}>
                        ★
                      </span>
                    ))}
                  </div>
                </div>
                <h2>{game.name[save.lang]}</h2>
                <p className="hub-goal">
                  {open
                    ? game.goal[save.lang]
                    : t.lockedGame.replace('{planet}', unlockWorld?.name[save.lang] || '')}
                </p>
                {open && best > 0 ? (
                  <span className="hub-best">
                    {t.bestScore}: <strong>{best}</strong>
                  </span>
                ) : null}
                <button
                  type="button"
                  className="btn btn--primary hub-play-btn"
                  disabled={!open}
                  onClick={() => {
                    sound.tap()
                    onLaunchGame(game)
                  }}
                >
                  {open ? `▶ ${t.playNow}` : `🔒 ${t.locked}`}
                </button>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
