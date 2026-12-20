import { motion } from 'framer-motion'
import { ArrowRight, Plus, Undo2 } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { art, fillTray, sequence } from '../../math/game'
import { Frames, Stepper, Token } from '../common/PlayPieces'

export function AdditionScene() {
  const { g, math, count, patch, say, boundary } = useGame()
  function change(color: 'blue' | 'yellow', step: 1 | -1) {
    const next = fillTray(g, color, step)
    if (g === next) return boundary(true)
    patch(next)
    if (math.total + step === g.limit) say('full', g.limit)
    else say(next[color])
  }
  function item(blue: boolean, idx: number) {
    const i = blue ? idx : g.blue + idx
    const color = blue ? 'blue' : 'yellow'
    return <Token key={idx} name={g.theme + (blue ? '' : '-b')} id={color + idx}
      label={`${g.theme} ${blue ? 'biru' : 'kuning'} ${idx + 1}`}
      onTap={() => count(i)} number={g.counted.indexOf(i) + 1}/>
  }
  if (g.combined) {
    return <>
      <Frames slots={math.total} filled={math.total}>{i => i < math.total && item(i < g.blue, i < g.blue ? i : i - g.blue)}</Frames>
      <div className="options">
        <button onClick={() => { patch({ combined: false, counted: [] }); say('add') }}><Undo2/>Ubah baki</button>
        <button onClick={() => { patch({ counted: [] }); say('count') }}>Dari 1</button>
        {g.blue > 0 && g.yellow > 0 && <button onClick={() => { patch({ counted: sequence(g.blue) }); say(g.blue) }}>
          Lanjut dari {g.blue}<ArrowRight/>
        </button>}
      </div>
    </>
  }
  return <div className="trays">
    {(['blue', 'yellow'] as const).map(color => <div className={'tray ' + color} key={color}>
      <h2>Baki {color === 'blue' ? 'biru' : 'kuning'}</h2>
      <button className={'tray-items' + (g[color] > 9 ? ' many' : '')}
        aria-label={'Ambil satu dari baki ' + (color === 'blue' ? 'biru' : 'kuning')}
        disabled={!g[color]} onClick={() => change(color, -1)}>
        {sequence(g[color]).map(idx => <motion.img key={idx} layoutId={color + idx}
          src={art(g.theme + (color === 'blue' ? '' : '-b'))} alt="" draggable={false}/>)}
      </button>
      <Stepper label={'baki ' + (color === 'blue' ? 'biru' : 'kuning')} value={g[color]} onStep={step => change(color, step)}/>
    </div>)}
    <Plus className="sum-sign"/>
  </div>
}
