import './Cooking.css'
import { Check, LockKeyhole, Minus, Plus } from 'lucide-react'
import { AnalogClock } from './ExtendedCounter.jsx'
import { labels, recipeFor, recipes, unlocked } from './recipes.js'

export function Art({ name, icon = false, compact = false, ...props }) {
  const path = folder => `${import.meta.env.BASE_URL}optimized/${folder}/${name}.webp`
  const image = <img src={path(icon ? 'icons' : 'large')} alt="" draggable={false} {...props} />
  return compact ? <picture><source media="(max-width: 540px)" srcSet={path('icons')}/>{image}</picture> : image
}

export function Cookbook({game, pick, choosing = false}) {
  const count = unlocked(game.results)
  const active = recipeFor(game.trip)
  return <>
    <h2>{choosing ? 'Pick a recipe' : 'My cookbook'}</h2>
    <p className="fine">{choosing ? 'You earned 30 cents! What shall we cook for the picnic?' :
      'Serve a dish at the picnic to unlock another recipe.'}</p>
    <div className="dishes">
      {recipes.map((r,i) => {
        const served = game.results.some(result => result.dish === r.id)
        return <button key={r.id} aria-pressed={active.id === r.id} disabled={i >= count || !pick} onClick={() => pick(r.id)}>
          <Art name={r.id}/>
          {i >= count ? <LockKeyhole/> : served && <Check/>}
          {r.name}
        </button>
      })}
    </div>
    <div className="recipeInfo">
      <b>{active.name}</b>
      <p>One batch · {active.parts.map((part,i) => labels[part] + ' × ' + active.units[i]).join(' · ')}</p>
      {!choosing && !pick && <p>{game.trip.cash}¢ in your purse · {game.trip.baked ? 'Ready for the picnic'
        : game.trip.mixed ? 'Ingredients mixed' : game.trip.paid ? 'Shopping done'
        : game.trip.bag ? 'Ready for checkout' : 'Time to shop'}</p>}
      {!choosing && game.index < 5 && <p>Save 30¢ to go shopping. You have {game.trip.cash}¢.</p>}
    </div>
  </>
}

function Shop({order, items, change}) {
  const {recipe, cash, prices, pantry, amounts} = order
  const cost = items.reduce((total,id) => total + prices[recipe.parts.indexOf(id)], 0)
  return <div className="counter shopping">
    <div className="shoppingList">
      <b>One batch</b>
      {recipe.parts.map((id,i) => <div key={id}>{labels[id]} <strong>× {recipe.units[i]}</strong></div>)}
      {pantry > 0 && <em>At home · 1 × {labels[recipe.parts[2]]}</em>}
    </div>
    <div className="goods">
      <div className="walletLine"><Art name="purse"/>{cash}¢ budget <span>Bag · {cost}¢</span></div>
      <div className="shelf">
        {recipe.parts.map((id,i) => {
          const n = items.filter(key => key === id).length
          const label = labels[id]
          const add = () => change([...items,id])
          const full = cost + prices[i] > cash || n >= Math.max(...amounts) + 3
          return <div key={id} className="product">
            <button aria-label={'Buy ' + label} onClick={add} disabled={full}>
              <Art name={id}/>{label} · {prices[i]}¢
            </button>
            <div>
              <button aria-label={'Return ' + label} disabled={!n} onClick={() => change(items.filter((_,j) => j !== items.lastIndexOf(id)))}><Minus/></button>
              <strong>{n}</strong>
              <button aria-label={'Add ' + label} disabled={full} onClick={add}><Plus/></button>
            </div>
          </div>
        })}
      </div>
    </div>
  </div>
}

function Mix({order, items, change, solved}) {
  const {recipe, bag, pantry} = order
  return <div className="counter mixing">
    <div className="mixGuide">
      <p>{order.instructions}</p>
      <div className="steps">
        {recipe.parts.map((_,i) => items[i]
          ? <button key={i} aria-label={'Take out ' + labels[items[i]]} onClick={() => change(items.filter((_,j) => i !== j))}><Art name={items[i]}/></button>
          : <span key={i}>{i+1}</span>)}
      </div>
    </div>
    <div className="mixWork">
      <Art name="bowl" key={items.length} className={solved ? 'bowl stirring' : 'bowl'}/>
      {items.length > 0 && !solved && <Art key={items.join('-')} name={items.at(-1)} className="toss"/>}
      <div className="mixRow">
        {order.layout.map(i => {
          const id = recipe.parts[i]
          return <button key={id} disabled={items.includes(id)} aria-label={'Mix ' + labels[id]} onClick={() => change([...items,id])}>
            <Art name={id}/>{labels[id]} × {bag[i] + (i === 2 ? pantry : 0)}
          </button>
        })}
      </div>
    </div>
  </div>
}

function Timer({order, items, change, solved, visualHint}) {
  if (order.clock) return <AnalogClock {...{order, items, change, solved, visualHint}}/>
  const minutes = items[0] ?? 0
  return <div className="counter timing">
    <Art className={solved ? 'reveal' : 'bowl'} name={solved ? order.recipe.id : 'bowl'}/>
    <div className="timerBlock">
      <div className="timerDial" style={{'--angle': minutes * 6 + 'deg'}}><strong>{minutes} min</strong></div>
      <div className="clockKeys">
        {[-5,-1,1,5].map(n => <button key={n} disabled={minutes+n < 0 || minutes+n > 60}
          onClick={() => change([minutes+n])}>{n>0 ? '+' : '−'}{Math.abs(n)}</button>)}
      </div>
    </div>
  </div>
}

export function Cooking(props) {
  const Component = {shop:Shop, mix:Mix, timer:Timer}[props.order.skill]
  return <Component {...props}/>
}
