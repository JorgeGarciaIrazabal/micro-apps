import { plural } from './data.js'
import { Art } from './Cooking.jsx'

export function Lineup({order, items, change}) {
  return <div className="counter lineup">
    <p className="note">{order.instructions}</p>
    <div className="guestLine">
      <div>
        {order.choices.map((_,i) => items[i]
          ? <button key={i} aria-label={'Remove ' + items[i]} onClick={() => change(items.filter((_,j) => j !== i))}><Art name={items[i]}/></button>
          : <span key={i}>{i+1}</span>)}
      </div>
      <div>
        {order.choices.map(id => <button key={id} disabled={items.includes(id)}
          onClick={() => change([...items,id])}><Art name={id}/>{id}</button>)}
      </div>
    </div>
  </div>
}

export function Deals({order, items, change}) {
  return <div className="counter deals">
    {order.offers.map(({count,price},i) => <button key={i} aria-pressed={items[0] === i}
      onClick={() => change([i])}>
      <div>{Array.from({length:count}, (_,j) => <Art key={j} name={order.food}/>)}</div>
      <span>{count} {plural(order.food,count)}</span>
      <strong>{price}¢</strong>
    </button>)}
  </div>
}
