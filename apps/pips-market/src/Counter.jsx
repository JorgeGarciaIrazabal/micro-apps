import { Lineup, Deals } from './Challenges.jsx'
import ExtendedCounter, { BarModel } from './ExtendedCounter.jsx'
import { useRef, useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { countFruit, extraSkills, fruitKind, fruitQty, fruits, plural, sum, totalFruit } from './data.js'
import { picture } from './words.js'

import { Art, Cooking } from './Cooking.jsx'

function Coin({ value }) {
  return <span className={'coin coin-' + value}>{value}</span>
}

// Pointer capture keeps a dragged piece under a finger even outside the crate.
// A normal click (including keyboard activation) gives the same result.
function Supply({ item, add, children, label, target = 'tray', disabled }) {
  const [drag, setDrag] = useState(null)
  const start = useRef(null)

  function down(e) {
    if (!e.isPrimary || e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e) {
    const p = start.current
    if (!p || !e.isPrimary) return
    if (Math.hypot(p.x - e.clientX, p.y - e.clientY) > 7) p.moved = true
    if (p.moved) setDrag({ left: e.clientX, top: e.clientY })
  }
  function up(e) {
    if (!start.current || !e.isPrimary) return
    if (start.current.moved) {
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]')
      if (target !== 'plate' && over?.dataset.drop === target) add(item)
      if (target === 'plate' && over?.dataset.drop === 'plate') add(Number(over.dataset.plate))
    }
    setDrag(null)
  }
  return <>
    <button className="supply" aria-label={label} disabled={disabled}
      onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onPointerCancel={() => { start.current = null; setDrag(null) }}
      onClick={e => {
        if (!e.detail || !start.current?.moved) add(item)
        start.current = null
      }}>
      {children}
    </button>
    {drag && <div className="drag" style={drag}>
      {typeof item === 'number' ? <Coin value={item}/> : <Art name={item}/>}
    </div>}
  </>
}

function Crates({add, full, crates10 = false}) {
  return <div className="crates">
    {fruits.map(type => crates10 ? (
      <div key={type} className="crates10Group">
        <Supply item={type} add={add} label={'Add ' + type} disabled={full}>
          <Art name={plural(type)}/>
          <span className="tag">{plural(type)}</span>
        </Supply>
        <button type="button" className="crate10Supply" disabled={full}
          aria-label={'Add box of 10 ' + plural(type)} onClick={() => add(`${type}:10`)}>
          <Art name={type} icon/>×10
        </button>
      </div>
    ) : (
      <Supply key={type} item={type} add={add} label={'Add ' + type} disabled={full}>
        <Art name={plural(type)}/>
        <span className="tag">{plural(type)}</span>
      </Supply>
    ))}
  </div>
}

function Basket({items, remove, change, order, visualHint, storyLevel = 1}) {
  const showFrame = storyLevel >= 2 && !order?.crates10 && ((order?.level ?? 5) <= 2 || visualHint)
  const bundleType = order?.crates10 && fruits.find(f => items.filter(x => x === f).length >= 10)
  const firstBoxIdx = order?.crates10 ? items.findIndex(x => fruitQty(x) === 10) : -1

  function bundleTen() {
    if (!bundleType || !change) return
    let removed = 0
    const next = items.filter(item => {
      if (item === bundleType && removed < 10) { removed++; return false }
      return true
    })
    change([...next, `${bundleType}:10`])
  }

  function unpackTen() {
    if (firstBoxIdx < 0 || !change) return
    const kind = fruitKind(items[firstBoxIdx])
    const next = [...items.slice(0, firstBoxIdx), ...items.slice(firstBoxIdx + 1), ...Array(10).fill(kind)]
    change(next)
  }

  return <div className="basket" data-drop="tray" role="group" aria-label="Fruit basket">
    <Art name="basket"/>
    {!items.length && <span className="empty"><Plus /></span>}
    {showFrame && <div className="subitizeFrame" aria-hidden="true">
      {Array.from({length: 10}, (_, i) => <i key={i}/>)}
    </div>}
    <div className={'packed' + (items.length <= 6 ? ' few' : '')} style={{'--columns': items.length <= 6 ? 3 : items.length <= 8 ? 4 : 5}}>
      {items.map((item, i) => {
        const isBox = fruitQty(item) === 10
        const kind = fruitKind(item)
        return <button key={item + i} className={isBox ? 'crateBundleBtn' : ''}
          onClick={() => remove(i)} aria-label={'Remove ' + (isBox ? '10 ' + plural(kind) : kind)}>
          <Art name={kind}/>
          {isBox && <span className="x10Badge">×10</span>}
        </button>
      })}
    </div>
    {order?.crates10 && (bundleType || firstBoxIdx >= 0 || visualHint) && (
      <div className="basketTools">
        {bundleType && <button type="button" onClick={bundleTen}>Bundle 10</button>}
        {firstBoxIdx >= 0 && items.length <= 15 && <button type="button" onClick={unpackTen}>Unpack ×10</button>}
        {visualHint && <button type="button" disabled>Total: {totalFruit(items)}</button>}
      </div>
    )}
  </div>
}

function Skewer({order, items, add, remove}) {
  const blanks = order.target.length - order.prefix.filter(type => !type).length
  const pattern = [...order.prefix, ...Array(blanks).fill(null)]
  let slot = 0
  return <>
    <div className="skewer" data-drop="tray" role="group" aria-label="Fruit pattern">
      {pattern.map((type, i) => {
        if (type) return <Art name={type} key={i} alt={type}/>
        const pos = slot++
        return items[pos]
          ? <button key={i} aria-label={'Remove ' + items[pos]} onClick={() => remove(pos)}><Art name={items[pos]}/></button>
          : <span key={i}>?</span>
      })}
    </div>
    <Crates add={add} full={items.length === order.target.length}/>
  </>
}

function Share({order, items, add, remove}) {
  const { plates, food, target } = order
  const [chosen, setChosen] = useState(false)
  const left = target - items.length
  return <>
    <div className={'bakes' + (chosen && left ? ' chosen' : '')}>
      {left ? <Supply label={'Pick up ' + food} item={food} target="plate" add={value => {
        if (value === food) setChosen(!chosen)
        else { add(value); setChosen(false) }
      }}>
        {Array.from({length: left}, (_, i) => <Art key={i} name={food}/>)}
      </Supply> : <span>All shared!</span>}
      {left > 0 && <span className="tag">{chosen ? 'Tap a plate' : left + ' left'}</span>}
    </div>
    {Array.from({length: plates}, (_, i) => {
      const stack = items.map((plate, pos) => plate === i ? pos : -1).filter(pos => pos >= 0)
      return <div key={i} className="plate" data-drop="plate" data-plate={i}>
        <button className="give" aria-label={'Give to plate ' + (i + 1)} disabled={!left}
          onClick={() => { add(i); setChosen(false) }} />
        <div className={'stack' + (stack.length > 6 ? ' dense' : '')}>
          {stack.map(pos => <Art key={pos} name={food} alt={food}/>)}
        </div>
        {stack.length > 0 && <button className="take" aria-label={'Take back from plate ' + (i + 1)}
          onClick={() => remove(stack.at(-1))}><Minus/></button>}
        <span className="tag">Plate {i + 1}</span>
      </div>
    })}
  </>
}

function Pay({order, items, add, remove, visualHint}) {
  const denoms = order.denominations ?? [1, 2, 5]
  const remaining = Math.max(0, order.target - sum(items))
  const suggested = visualHint ? [...denoms].sort((a, b) => b - a).find(v => v <= remaining) : null
  const limit = denoms.includes(10) ? Math.min(20, Math.max(order.target, 12)) : order.target
  return <>
    <div className="price"><Art name={order.food}/><span className="tag">{order.price ?? order.target} cents</span></div>
    <div className={'wallet' + (denoms.length === 4 ? ' four' : '')}>
      {denoms.map(value => <Supply key={value} label={'Pay ' + value} item={value} add={add} disabled={items.length >= limit}>
        <span className={suggested === value ? 'coinGlow' : ''}><Coin value={value}/></span>
      </Supply>)}
    </div>
    <div className="till" data-drop="tray" role="group" aria-label="Payment">
      {!items.length && <span>{order.price ? 'Change' : 'Pay here'}</span>}
      {items.map((value, i) => <button key={i} onClick={() => remove(i)} aria-label={'Remove ' + value}><Coin value={value}/></button>)}
    </div>
  </>
}

function Sign({order, items, change}) {
  const {word, letters} = order
  const empty = items.indexOf(null)
  const full = empty < 0 && items.length === word.length
  function place(tile) {
    change(empty < 0 ? [...items, tile] : items.with(empty, tile))
  }
  return <>
    <Art name={order.art ?? picture(word)} alt={word} className="signPicture"/>
    <div className="letterBoard">
      <div className="sign" role="group" aria-label="Shop sign">
        {[...word].map((_, i) => items[i] == null
          ? <span key={i} className="space"/>
          : <button key={i} aria-label={'Remove letter ' + letters[items[i]]}
              onClick={() => change(items.with(i, null))}>{letters[items[i]]}</button>)}
      </div>
      <div className="letters" role="group" aria-label="Letter tiles">
        {letters.map((letter, i) => <button key={i} disabled={items.includes(i) || full}
          aria-label={'Add letter ' + letter} onClick={() => place(i)}>{letter}</button>)}
      </div>
    </div>
  </>
}

function Pictures({order, items, change}) {
  return order.choices.map(word => {
    const selected = items[0] === word
    return <button className="choice" key={word} aria-pressed={selected}
      onClick={() => change(selected ? [] : [word])}>
      <Art name={picture(word)} alt={word}/>
      {selected && <Check/>}
    </button>
  })
}

function Choices({options, items, change}) {
  return <div className="answers">
    {options.map(option => {
      const selected = items[0] === option
      return <button key={option} aria-pressed={selected}
        onClick={() => change(selected ? [] : [option])}>{option}</button>
    })}
  </div>
}

export default function Counter({order, items, change, matching, solved, visualHint = false, storyLevel = 1}) {
  const [showBar, setShowBar] = useState(false)
  if (Object.hasOwn(extraSkills, order.skill)) return <ExtendedCounter {...{order, items, change, visualHint, solved}}/>
  if (order.skill === 'lineup') return <Lineup {...{order,items,change}}/>
  if (order.skill === 'deal') return <Deals {...{order,items,change}}/>
  if (['shop','mix','timer'].includes(order.skill)) return <Cooking {...{order,items,change,solved,visualHint}}/>
  if (matching) {
    const modelVisible = order.equation?.barModel && (visualHint || showBar)
    return <div className="counter equations">
      <Art name={order.food ?? order.x} className="storyArt"/>
      <div className="eqWrap">
        {modelVisible && <BarModel model={order.equation.barModel}/>}
        {order.equation?.barModel && storyLevel >= 5 && !visualHint && (
          <button type="button" className="barToggle" onClick={() => setShowBar(v => !v)}>
            {showBar ? 'Hide bar picture' : 'Show bar picture'}
          </button>
        )}
        <Choices options={order.equation.choices} items={items} change={change}/>
      </div>
    </div>
  }
  if (order.passage) return <div className="counter reading">
    <p className="note">{order.passage}</p>
    <Choices options={order.choices} items={items} change={change}/>
  </div>
  const add = value => change([...items, value])
  const remove = at => change(items.filter((_, i) => i !== at))
  const props = {order, items, add, remove, visualHint}
  const basketFull = order.crates10 ? items.length >= 16 : items.length >= 10
  return <div className={'counter ' + order.skill}>
    {order.skill === 'share' ? <Share {...props}/>
      : order.skill === 'spell' ? <Sign order={order} items={items} change={change}/>
      : order.skill === 'read' ? <Pictures order={order} items={items} change={change}/>
      : order.skill === 'pay' ? <Pay {...props}/>
      : order.skill === 'pattern' ? <Skewer {...props}/>
      : <><Crates add={add} full={basketFull} crates10={Boolean(order.crates10)}/><Basket items={items} remove={remove} change={change} order={order} visualHint={visualHint} storyLevel={storyLevel}/></>}
  </div>
}
