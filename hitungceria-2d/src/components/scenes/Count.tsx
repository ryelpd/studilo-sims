import { RotateCcw } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { sequence } from '../../math/game'
import { Frames, Stepper, Token } from '../common/PlayPieces'
import voice from '../../math/voice.json'

export function CountScene() {
  const { g, count, patch, boundary, say } = useGame()
  const { counted, amount, framed, theme } = g
  const items = sequence(amount)
  const left = items.filter(i => !counted.includes(i))
  function change(step: 1 | -1) {
    const value = amount + step
    if (value > g.limit) return boundary(true)
    patch({ amount: value, counted: counted.filter(i => i < value) })
    say(value, theme)
  }
  function token(i: number, isSource = false) {
    return <Token key={i} name={theme} id={'object' + i} label={voice[theme] + ' ' + (i + 1)}
      number={counted.indexOf(i) + 1} onTap={() => count(i)} drop={isSource ? '.frames' : undefined}
      angle={framed ? 0 : [-10, 8, -5, 12, 7, -8, 9][i % 7]}/>
  }
  const columns = amount < 4 ? amount : amount > 8 ? 5 : Math.ceil(amount / 2)
  const rows = Math.ceil(amount / columns)
  return <>
    {framed ? <Frames slots={counted.length} filled={counted.length}>
      {index => counted[index] != null && token(counted[index])}
    </Frames> : <div className={'scatter rows-' + rows}>
      {sequence(rows).map(row => <div className="object-row" key={row}>
        {items.slice(row * columns, (row + 1) * columns).map(i =>
          <div className="fruit" key={i}>{token(i)}</div>)}
      </div>)}
    </div>}
    <div className="board-controls">
      {framed && left.length > 0 && <div className="source">{token(left[0], true)}<span>Sisa {left.length}</span></div>}
      {!framed && <span>Jumlah benda</span>}
      <Stepper label="jumlah benda" value={amount} min={1} onStep={change}/>
      {counted.length > 0 && <button className="again" aria-label="Hitung lagi" title="Hitung lagi" onClick={() => {
        patch({ counted: [] })
        say(framed ? 'sort' : 'count')
      }}><RotateCcw/></button>}
    </div>
  </>
}
