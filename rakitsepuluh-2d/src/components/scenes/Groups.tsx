import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Plus, Undo2 } from 'lucide-react'
import { art, sequence } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { Frames, Stepper, Token } from '../common/PlayPieces'

function Pile({ side, size }: { side: 'a' | 'b', size: number }) {
  const { g } = useGame()
  const theme = g.theme + (side === 'b' ? '-b' : '')
  return <span className={'pile size-' + (size <= 4 ? 'few' : size <= 8 ? 'some' : 'many')}>
    {sequence(size).map(i => <motion.img key={i} layoutId={g.mode === 'tree' ? 'branch' + (side === 'a' ? i : g.a - 1 - i) : side + i} src={art(theme)} alt=""
      style={{ rotate: [-9, 7, -5, 9][i % 4] + 'deg' }} draggable={false}/>)}
  </span>
}

export function Join() {
  const { g, math, patch, say, adjust } = useGame()
  const first = g.flipped ? 'b' : 'a'
  const second = g.flipped ? 'a' : 'b'
  if (g.combined) return <>
    <Frames filled={math.total}>{i => {
      const side = i < g[first] ? first : second
      const id = side + (side === first ? i : i - g[first])
      return i < math.total && <Token name={g.theme + (side === 'b' ? '-b' : '')} id={id} key={id}
        label={g.theme + ' ' + (i + 1)} onTap={() => say(i + 1)} number={i + 1}/>
    }}</Frames>
    <div className="options"><button onClick={() => { patch({ combined: false }); say('join') }}>
      <Undo2/>Ubah isi keranjang</button></div>
  </>
  return <div className="baskets">
    {([first, second] as const).map((side, index) =>
      <motion.div layout="position" className={'basket-group ' + side} key={side} data-side={side}>
        <button className="basket-picture" onClick={() => adjust(side, 1)}
          aria-label={'Isi keranjang ' + (index ? 'kanan' : 'kiri')}>
          <Pile side={side} size={g[side]}/>
          <img className="wicker" src={art('basket-' + side)} alt=""/>
        </button>
        <Stepper value={g[side]} label={'keranjang ' + (index ? 'kanan' : 'kiri')} onStep={step => adjust(side, step)}/>
      </motion.div>
    )}
    <Plus className="big-plus"/>
  </div>
}

export function Tree() {
  const { g, adjust } = useGame()
  return <div className="tree">
    <svg viewBox="0 0 760 340" preserveAspectRatio="none" aria-hidden>
      <path fill="#c8ebaa" d="M147 294C20 300 -23 184 74 148Q34 45 223 67C255 -9 488 -27 542 71C658 32 728 99 686 166C789 215 703 313 589 294Z"/>
      <path fill="#af7046" d="M321 336Q373 253 327 172L208 118Q231 87 380 160Q485 90 562 106Q460 143 416 187Q403 276 443 336Z"/>
      <path fill="none" stroke="#e9a874" strokeWidth="9" strokeLinecap="round" d="M367 289Q389 193 344 171M397 180L445 141"/>
    </svg>
    <div className="crown">
      <Stepper label="jumlah di pohon" min={1} value={g.a} onStep={step => adjust('a',step)}/>
    </div>
    <div className="branches">
      {(['a','b'] as const).map((side,index) => {
        const n = index ? g.a - g.b : g.b
        return <button className={'branch ' + side} key={side} disabled={!n}
          aria-label={index ? 'Pindah ke kiri' : 'Pindah ke kanan'}
          onClick={() => adjust('b', index ? 1 : -1)}>
          <Pile size={n} side={side}/><strong>{n}</strong>
        </button>
      })}
    </div>
    <div className="options">
      <button disabled={g.b === g.a} onClick={() => adjust('b', 1)}><ArrowLeft/> Ke kiri</button>
      <button disabled={!g.b} onClick={() => adjust('b', -1)}>Ke kanan <ArrowRight/></button>
    </div>
  </div>
}
