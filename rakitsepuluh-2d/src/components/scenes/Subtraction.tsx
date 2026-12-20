import { motion } from 'framer-motion'
import { Undo2 } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { art, sequence } from '../../math/game'
import { Frames, Stepper, Token } from '../common/PlayPieces'

export function Take() {
  const { g, patch, adjust, say, boundary } = useGame()
  const { a, taken, theme } = g
  function move(id: number) {
    const next = taken.includes(id) ? taken.filter(item => item !== id) : [...taken, id]
    patch({ taken: next, answer: null })
    if (a === next.length) boundary(false)
    else say(a - next.length)
  }
  return <>
    <Frames filled={a} removed={taken}>
      {i => i < a && !taken.includes(i) &&
        <Token name={theme} id={'sub' + i} label={'Ambil ' + theme + ' ' + (i + 1)} onTap={() => move(i)} drop=".basket"/>}
    </Frames>
    {a === taken.length && <strong className="zero">0</strong>}
    <div className="sub-controls">
      <div className="initial">Awal<Stepper label="jumlah awal" min={1} value={a} onStep={step => adjust('a',step)}/></div>
      <button className="basket" disabled={!taken.length} aria-label={'Kembalikan satu, diambil ' + taken.length}
        onClick={() => move(taken[taken.length - 1])}>
        <img src={art('keranjang')} alt=""/>
        {taken.length > 0 && <motion.img key={taken.at(-1)} layoutId={'sub' + taken.at(-1)} className="inside" src={art(theme)} alt=""/>}
        Diambil {taken.length} {taken.length > 0 && <Undo2/>}
      </button>
    </div>
  </>
}

export function Compare() {
  const { g, adjust, say } = useGame()
  const paired = Math.min(g.a, g.b)
  const gap = Math.abs(g.a - g.b)
  return <div className="compare">
    <div className="sub-controls">
      <div className="initial">Atas<Stepper label="baris atas" value={g.a} onStep={step => adjust('a',step)}/></div>
      <div className="initial">Bawah<Stepper label="baris bawah" value={g.b} onStep={step => adjust('b',step)}/></div>
    </div>
    <button className="pairs" onClick={() => say('gap', gap)} aria-label={'Dengar selisih ' + gap}>
      {sequence(10).map(i => <span key={i} className={i < paired ? 'pair linked' : i < paired + gap ? 'pair extra' : 'pair'}>
        {(['a','b'] as const).map(key => <span key={key}>{i < g[key] && <img src={art(g.theme + (key === 'b' ? '-b' : ''))} alt=""/>}</span>)}
      </span>)}
    </button>
    <strong>{paired} pasang · Selisih {gap}</strong>
  </div>
}
