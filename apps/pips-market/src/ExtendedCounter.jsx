import { Minus, Plus, RotateCcw } from 'lucide-react'
import { Art } from './Cooking.jsx'
import { plural } from './data.js'
import { balanceLeftWeight, balanceRightWeight } from './extensions.js'
import './ExtendedCounter.css'

function Balance({ order, items, change, visualHint }) {
  const leftW = balanceLeftWeight(order, items)
  const rightW = balanceRightWeight(order, items)
  const diff = rightW - leftW
  const angle = Math.max(-13, Math.min(13, diff * 3.2))
  const balanced = diff === 0 && (!order.mystery || items.length > 0)
  const addUnit = () => {
    if (items.length < 12) change([...items, order.unit])
  }
  const removeAt = idx => change(items.filter((_, i) => i !== idx))

  return (
    <div className="counter balance">
      <div className="scaleStage">
        {order.heavy && (
          <div className="scaleLegend">
            <span>1</span>
            <Art name={order.heavy} icon />
            <span>=</span>
            <strong>{order.heavyWeight}</strong>
            <Art name={order.unit} icon />
          </div>
        )}
        <div className={'scaleRig' + (balanced ? ' level' : '')}>
          <div className="scaleBeam" style={{ transform: `rotate(${angle}deg)` }}>
            <div className="scalePan leftPan" style={{ transform: `rotate(${-angle}deg)` }}>
              <div className="panItems">
                {order.mystery ? (
                  <>
                    {Array.from({ length: order.mysteryCount }, (_, i) => (
                      <span key={'m' + i} className="mysteryBox">
                        <Art name="gift" />
                        <b>?</b>
                      </span>
                    ))}
                    {Array.from({ length: order.leftExtra }, (_, i) => (
                      <Art key={'e' + i} name={order.unit} />
                    ))}
                  </>
                ) : (
                  order.leftItems.map((id, i) => <Art key={i} name={id} />)
                )}
              </div>
              <div className="panDish" />
              {visualHint && <span className="weightBadge">{leftW}</span>}
            </div>

            <div className="scalePan rightPan" style={{ transform: `rotate(${-angle}deg)` }}>
              <div className="panItems">
                {order.mystery
                  ? Array.from({ length: order.rightTotal }, (_, i) => <Art key={i} name={order.unit} />)
                  : items.map((id, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={'Remove ' + id}
                        onClick={() => removeAt(i)}
                      >
                        <Art name={id} />
                      </button>
                    ))}
              </div>
              <div className="panDish" />
              {visualHint && <span className="weightBadge">{rightW}</span>}
            </div>
          </div>
          <div className="scalePivot">{balanced ? '=' : '▲'}</div>
          <div className="scaleBase" />
        </div>
      </div>

      <div className="scaleControls">
        {order.mystery ? (
          <div className="mysteryTray">
            <span className="trayTitle">Inside 1 mystery box</span>
            <div className="traySlots">
              {!items.length && <span className="trayEmpty">Tap + to test</span>}
              {items.map((id, i) => (
                <button key={i} type="button" aria-label={'Remove ' + id} onClick={() => removeAt(i)}>
                  <Art name={id} />
                </button>
              ))}
            </div>
            <div className="trayBtns">
              <button type="button" className="soft" disabled={!items.length} onClick={() => removeAt(items.length - 1)} aria-label="Remove one">
                <Minus />
              </button>
              <strong>{items.length}</strong>
              <button type="button" className="soft" disabled={items.length >= 10} onClick={addUnit} aria-label={'Add ' + order.unit}>
                <Plus />
                <Art name={order.unit} icon />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="scaleCrate"
            disabled={items.length >= 12}
            onClick={addUnit}
            aria-label={'Add ' + order.unit + ' to right pan'}
          >
            <Art name={plural(order.unit)} />
            <span className="tag">+1 {order.unit}</span>
          </button>
        )}
      </div>
    </div>
  )
}

const dishPalette = {
  pie: { fill: '#f2b163', active: '#d96f32', rim: '#c77c3b', stroke: '#8c4b1a' },
  tart: { fill: '#f094a3', active: '#c94362', rim: '#c98849', stroke: '#7a2c40' },
  shortcake: { fill: '#ffe1cc', active: '#e05858', rim: '#e39e68', stroke: '#8f392d' },
}

function wedgePath(cx, cy, r, startDeg, endDeg) {
  const rad = d => (d * Math.PI) / 180
  const x1 = cx + r * Math.cos(rad(startDeg))
  const y1 = cy + r * Math.sin(rad(startDeg))
  const x2 = cx + r * Math.cos(rad(endDeg))
  const y2 = cy + r * Math.sin(rad(endDeg))
  const large = endDeg - startDeg > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
}

function Fraction({ order, items, change, visualHint, solved }) {
  const { denom, dishArt, dishName } = order
  const colors = dishPalette[dishArt] ?? dishPalette.pie
  const selectedSet = new Set(items)
  const step = 360 / denom

  function toggleSlice(i) {
    const next = selectedSet.has(i)
      ? items.filter(x => x !== i)
      : [...items, i].sort((a, b) => a - b)
    change(next)
  }

  return (
    <div className="counter fraction">
      <div className="pieWrap">
        <svg viewBox="0 0 220 220" className="pieSvg" role="group" aria-label={dishName + ' with ' + denom + ' slices'}>
          <circle cx="110" cy="110" r="102" fill={colors.rim} stroke="#7d471d" strokeWidth="3" />
          <circle cx="110" cy="110" r="92" fill="#fff4df" />
          {Array.from({ length: denom }, (_, i) => {
            const start = -90 + i * step
            const end = start + step
            const mid = ((start + end) / 2) * (Math.PI / 180)
            const picked = selectedSet.has(i)
            const offset = picked ? 8 : 0
            const tx = Math.cos(mid) * offset
            const ty = Math.sin(mid) * offset
            const lx = 110 + Math.cos(mid) * 56
            const ly = 110 + Math.sin(mid) * 56
            return (
              <g
                key={i}
                role="button"
                tabIndex={0}
                aria-pressed={picked}
                aria-label={`Slice ${i + 1} of ${denom}${picked ? ', selected' : ''}`}
                className={'pieSlice' + (picked ? ' picked' : '')}
                transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`}
                onClick={() => toggleSlice(i)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleSlice(i)
                  }
                }}
              >
                <path
                  d={wedgePath(110, 110, 88, start, end)}
                  fill={picked ? colors.active : colors.fill}
                  stroke={colors.stroke}
                  strokeWidth="2.5"
                />
                {(visualHint || solved) && (
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="sliceLabel"
                    fill={picked ? '#fffdf6' : '#503326'}
                  >
                    1/{denom}
                  </text>
                )}
              </g>
            )
          })}
          <circle cx="110" cy="110" r="14" fill="#fffaf0" stroke={colors.stroke} strokeWidth="2" pointerEvents="none" />
        </svg>
      </div>

      <div className="fractionCard">
        <Art name={dishArt} className="fractionArt" />
        <div className="fractionReadout">
          <strong>{items.length} / {denom}</strong>
          <span>{items.length === 1 ? 'slice served' : 'slices served'}</span>
          {order.equivalent && visualHint && <small>Goal: {order.equivalent}</small>}
          {order.parts && visualHint && <small>{order.parts[0]} + {order.parts[1]}</small>}
        </div>
      </div>
    </div>
  )
}

function ArrayBake({ order, items, change, visualHint, solved }) {
  const { gridRows, gridCols, food } = order
  const active = new Set(items)
  const rowFillCount = order.mode === 'multiply' ? order.cols : order.cols ?? Math.min(gridCols, Math.ceil(order.target / 3))

  function toggleCell(r, c) {
    const key = `${r}-${c}`
    if (active.has(key)) change(items.filter(k => k !== key))
    else change([...items, key])
  }

  function toggleRow(r) {
    const rowKeys = Array.from({ length: gridCols }, (_, c) => `${r}-${c}`)
    const existing = rowKeys.filter(k => active.has(k))
    if (existing.length > 0) {
      change(items.filter(k => !k.startsWith(`${r}-`)))
    } else {
      const toAdd = Array.from({ length: rowFillCount }, (_, c) => `${r}-${c}`)
      change([...items, ...toAdd])
    }
  }

  const rowCounts = Array.from({ length: gridRows }, (_, r) =>
    Array.from({ length: gridCols }, (_, c) => (active.has(`${r}-${c}`) ? 1 : 0)).reduce((a, b) => a + b, 0),
  )
  const nonEmpty = rowCounts.filter(n => n > 0)
  const isRect = nonEmpty.length > 0 && nonEmpty.every(n => n === nonEmpty[0])

  return (
    <div className="counter arrayBake">
      <div className={'bakeSheet' + (visualHint ? ' hinted' : '')}>
        {visualHint && (
          <div className="colHeaders" style={{ gridTemplateColumns: `auto repeat(${gridCols}, 1fr)` }}>
            <span />
            {Array.from({ length: gridCols }, (_, c) => (
              <span key={c} className="axisNum">{c + 1}</span>
            ))}
          </div>
        )}
        <div className="sheetRows">
          {Array.from({ length: gridRows }, (_, r) => (
            <div key={r} className="sheetRow" style={{ gridTemplateColumns: `auto repeat(${gridCols}, 1fr)` }}>
              <button
                type="button"
                className={'rowToggle' + (rowCounts[r] > 0 ? ' filled' : '')}
                aria-label={(rowCounts[r] > 0 ? 'Clear' : 'Fill') + ' row ' + (r + 1)}
                onClick={() => toggleRow(r)}
              >
                {visualHint ? `R${r + 1}` : rowCounts[r] > 0 ? '−' : '+'}
              </button>
              {Array.from({ length: gridCols }, (_, c) => {
                const key = `${r}-${c}`
                const filled = active.has(key)
                return (
                  <button
                    key={key}
                    type="button"
                    className={'bakeCell' + (filled ? ' filled' : '')}
                    aria-pressed={filled}
                    aria-label={`Row ${r + 1}, spot ${c + 1}${filled ? ', ' + food : ', empty'}`}
                    onClick={() => toggleCell(r, c)}
                  >
                    {filled ? <Art name={food} /> : <span className="cellDot" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="arraySummary">
        <Art name={food} className="arrayIcon" />
        <strong>{items.length}{order.mode !== 'multiply' ? ` / ${order.target}` : ''}</strong>
        <span>{plural(food, items.length)}</span>
        {(solved || (visualHint && isRect)) && isRect && (
          <em className="arrayEq">{nonEmpty.length} × {nonEmpty[0]} = {items.length}</em>
        )}
        {items.length > 0 && !solved && (
          <button type="button" className="clearSheet" onClick={() => change([])}>
            <RotateCcw /> Clear
          </button>
        )}
      </div>
    </div>
  )
}

function Chart({ order, items, change, visualHint }) {
  const { bars, scale, choices, highlight = [] } = order
  const maxIcons = Math.max(...bars.map(b => b.icons), 5)

  return (
    <div className="counter chart">
      <div className="tallyBoard">
        <div className="tallyHead">
          <strong>Stall Tally</strong>
          {scale > 1 && <span className="scaleKey">1 picture = {scale}</span>}
        </div>
        <div className="tallyCols">
          {bars.map(bar => {
            const lit = visualHint && highlight.includes(bar.id)
            return (
              <div key={bar.id} className={'tallyCol' + (lit ? ' lit' : '')}>
                {visualHint && <span className="barVal">{bar.value}</span>}
                <div className="barStack" style={{ '--max': maxIcons }}>
                  {Array.from({ length: bar.icons }, (_, i) => (
                    <Art key={i} name={bar.id} icon />
                  ))}
                </div>
                <span className="barName">{bar.label}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="answers">
        {choices.map(option => {
          const selected = items[0] === option
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => change(selected ? [] : [option])}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Hop({ order, items, change, visualHint }) {
  const { stalls, options, step, target } = order
  const full = items.length >= target.length
  let gapCursor = 0

  return (
    <div className="counter hop">
      <div className="hopTrack">
        <div className="hopBike">
          <Art name="bike" />
          <span className="stepPill">{step > 0 ? `+${step}` : `−${Math.abs(step)}`}</span>
        </div>
        <div className="hopStalls">
          {stalls.map((val, i) => {
            const isGap = val == null
            const pos = isGap ? gapCursor++ : -1
            const placed = isGap ? items[pos] : null
            return (
              <div key={i} className="hopNode">
                {i > 0 && (
                  <div className={'hopArc' + (visualHint ? ' showStep' : '')}>
                    <span>{step > 0 ? `+${step}` : `−${Math.abs(step)}`}</span>
                  </div>
                )}
                {!isGap ? (
                  <span className="stallSign">{val}</span>
                ) : placed != null ? (
                  <button
                    type="button"
                    className="stallSign filled"
                    aria-label={'Remove ' + placed}
                    onClick={() => change(items.filter((_, idx) => idx !== pos))}
                  >
                    {placed}
                  </button>
                ) : (
                  <span className="stallSign empty">?</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="hopChoices">
        {options.map(val => {
          const used = items.includes(val)
          return (
            <button
              key={val}
              type="button"
              disabled={used || full}
              onClick={() => change([...items, val])}
            >
              {val}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function BarModel({ model }) {
  if (!model) return null
  return (
    <div className="barModel" aria-label="Visual bar model">
      <div className="barSeg start">
        <small>{model.startLabel}</small>
        <strong>{model.start}</strong>
      </div>
      {model.steps.map((s, i) => (
        <div key={i} className={'barSeg ' + (s.sign === '+' ? 'add' : 'sub')}>
          <small>{s.label}</small>
          <strong>{s.sign} {s.value}</strong>
        </div>
      ))}
      <div className="barSeg goal">
        <small>Answer</small>
        <strong>?</strong>
      </div>
    </div>
  )
}

export function AnalogClock({ order, items, change, visualHint, solved }) {
  const { clock } = order
  const minutes = items[0] ?? clock.startMin
  const hourAngle = ((clock.hour % 12) + minutes / 60) * 30
  const minAngle = minutes * 6
  const startDeg = -90 + clock.startMin * 6
  const endDeg = -90 + minutes * 6
  const showArc = minutes > clock.startMin && minutes - clock.startMin < 60
  const formatted = `${clock.hour}:${String(minutes).padStart(2, '0')}`

  return (
    <div className="counter timing clockMode">
      <Art className={solved ? 'reveal' : 'bowl'} name={solved ? order.recipe.id : 'bowl'} />
      <div className="timerBlock">
        <div className="analogClockWrap">
          <svg viewBox="0 0 180 180" className="analogClock" aria-label={'Clock set to ' + formatted}>
            <circle cx="90" cy="90" r="84" fill="#fffaf0" stroke="#b56a30" strokeWidth="7" />
            {showArc && (
              <path
                d={wedgePath(90, 90, 72, startDeg, endDeg)}
                fill={visualHint ? '#57bc9066' : '#57bc9038'}
              />
            )}
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * 30 - 90) * (Math.PI / 180)
              const x1 = 90 + Math.cos(a) * 66
              const y1 = 90 + Math.sin(a) * 66
              const x2 = 90 + Math.cos(a) * 75
              const y2 = 90 + Math.sin(a) * 75
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7d4a26" strokeWidth={i % 3 === 0 ? 3.2 : 1.8} strokeLinecap="round" />
            })}
            <text x="90" y="34" textAnchor="middle" className="clockNum">12</text>
            <text x="150" y="95" textAnchor="middle" className="clockNum">3</text>
            <text x="90" y="156" textAnchor="middle" className="clockNum">6</text>
            <text x="30" y="95" textAnchor="middle" className="clockNum">9</text>
            {visualHint && (
              <line
                x1="90"
                y1="90"
                x2={90 + Math.cos((clock.startMin * 6 - 90) * Math.PI / 180) * 62}
                y2={90 + Math.sin((clock.startMin * 6 - 90) * Math.PI / 180) * 62}
                stroke="#d98a36"
                strokeWidth="3"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            )}
            <line
              x1="90"
              y1="90"
              x2={90 + Math.cos((hourAngle - 90) * Math.PI / 180) * 40}
              y2={90 + Math.sin((hourAngle - 90) * Math.PI / 180) * 40}
              stroke="#503326"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1="90"
              y1="90"
              x2={90 + Math.cos((minAngle - 90) * Math.PI / 180) * 60}
              y2={90 + Math.sin((minAngle - 90) * Math.PI / 180) * 60}
              stroke="#246b62"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <circle cx="90" cy="90" r="6" fill="#b56a30" />
          </svg>
          <strong className="clockDigital">{formatted}</strong>
        </div>
        <div className="clockKeys">
          {[-5, -1, 1, 5].map(n => (
            <button
              key={n}
              type="button"
              disabled={minutes + n < 0 || minutes + n > 60}
              onClick={() => change([minutes + n])}
            >
              {n > 0 ? '+' : '−'}{Math.abs(n)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ExtendedCounter(props) {
  const Component = {
    balance: Balance,
    fraction: Fraction,
    array: ArrayBake,
    chart: Chart,
    hop: Hop,
  }[props.order.skill]
  return Component ? <Component {...props} /> : null
}
