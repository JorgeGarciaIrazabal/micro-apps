import { useState } from 'react'
import { LOOKS, PLANETS } from './data.js'
import { Cosmo } from './Cosmo.jsx'
import { sound } from './sound.js'

export default function ClubhouseScreen({
  save,
  t,
  onBack,
  onBuy,
  onEquip,
  onToggleSound,
  onReset,
}) {
  const [tab, setTab] = useState('outfits')
  const [confirmReset, setConfirmReset] = useState(false)
  const [activePet, setActivePet] = useState(null)
  const [petSay, setPetSay] = useState('')

  const equipped = LOOKS.find((l) => l.id === save.equipped) || null
  const isRescued = (p) => (save.stepBest?.[`${p.id}:3`] || 0) > 0 || (save.best?.[p.id] || 0) > 0
  const rescuedPlanets = PLANETS.filter(isRescued)

  const pokePet = (planet) => {
    sound.pet()
    setActivePet(planet.id)
    const cheers = t.petCheers
    setPetSay(`${planet.pet.name[save.lang]}: ${cheers[Math.floor(Math.random() * cheers.length)]}`)
    setTimeout(() => setActivePet((cur) => (cur === planet.id ? null : cur)), 700)
  }

  return (
    <div className="screen screen--clubhouse">
      <header className="top-bar">
        <div className="bar-left">
          <button type="button" className="icon-btn" onClick={onBack} aria-label={t.map}>
            ←
          </button>
          <h1 className="bar-title">🛸 {t.clubhouseTitle}</h1>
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

      <div className="clubhouse-body">
        <section className="ship-stage">
          {petSay ? <div className="speech speech--happy ship-speech">{petSay}</div> : null}
          <div className="ship-cast">
            <Cosmo look={equipped} mood={activePet ? 'happy' : 'idle'} size="clamp(120px, 21vh, 175px)" />
            <div className="ship-pets">
              {rescuedPlanets.length ? (
                rescuedPlanets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`pet-bubble ${activePet === p.id ? 'is-bouncing' : ''}`}
                    onClick={() => pokePet(p)}
                    title={p.pet.name[save.lang]}
                    aria-label={p.pet.name[save.lang]}
                  >
                    {p.pet.emoji}
                  </button>
                ))
              ) : (
                <span className="pet-egg-hint">🥚</span>
              )}
            </div>
          </div>
          <p className="ship-caption">{rescuedPlanets.length ? t.petTapHint : t.clubhouseHint}</p>
        </section>

        <div className="seg-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'outfits'}
            className={`seg-tab ${tab === 'outfits' ? 'is-active' : ''}`}
            onClick={() => {
              sound.tap()
              setTab('outfits')
            }}
          >
            👗 {t.outfitsTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pets'}
            className={`seg-tab ${tab === 'pets' ? 'is-active' : ''}`}
            onClick={() => {
              sound.tap()
              setTab('pets')
            }}
          >
            🐾 {t.petsTab} ({rescuedPlanets.length}/{PLANETS.length})
          </button>
        </div>

        {tab === 'outfits' ? (
          <div className="outfit-grid">
            <button
              type="button"
              className={`look look--none ${!equipped ? 'is-on' : ''}`}
              onClick={() => onEquip('none')}
            >
              <span className="look-emoji">👽</span>
              <span className="look-name">{t.none}</span>
              <span className="look-cost is-owned">{!equipped ? t.wearing : ''}</span>
            </button>

            {LOOKS.map((item) => {
              const owned = save.owned.includes(item.id)
              const isOn = save.equipped === item.id
              const affordable = save.dust >= item.price
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`look ${owned ? 'is-owned' : ''} ${isOn ? 'is-on' : ''} ${
                    owned || affordable ? '' : 'is-short'
                  }`}
                  onClick={() => (owned ? onEquip(item.id) : onBuy(item))}
                >
                  <span className="look-emoji">{item.emoji}</span>
                  <span className="look-name">{item.name[save.lang]}</span>
                  <span className={`look-cost ${owned ? 'is-owned' : ''}`}>
                    {owned ? (isOn ? `✓ ${t.wearing}` : t.owned) : `✨ ${item.price}`}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="crew-grid">
            {PLANETS.map((planet) => {
              const rescued = isRescued(planet)
              return (
                <button
                  key={planet.id}
                  type="button"
                  className={`crew-card ${rescued ? 'is-earned' : 'is-locked'}`}
                  onClick={() => {
                    if (rescued) pokePet(planet)
                    else sound.wrong()
                  }}
                >
                  <span className={`crew-emoji ${activePet === planet.id ? 'is-bouncing' : ''}`}>
                    {rescued ? planet.pet.emoji : '🥚'}
                  </span>
                  <strong>{planet.pet.name[save.lang]}</strong>
                  <small>
                    {rescued ? '✓ ' : '🔒 '}
                    {planet.name[save.lang]}
                  </small>
                </button>
              )
            })}
          </div>
        )}

        <button
          type="button"
          className={`reset-btn ${confirmReset ? 'is-confirming' : ''}`}
          onClick={() => {
            if (confirmReset) onReset()
            else setConfirmReset(true)
          }}
        >
          {confirmReset ? t.resetConfirm : t.reset}
        </button>
      </div>
    </div>
  )
}
