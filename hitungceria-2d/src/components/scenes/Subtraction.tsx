import { motion } from 'framer-motion'
import { RefreshCw, Undo2 } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { art, takeOne } from '../../math/game'
import { Frames, Stepper, Token } from '../common/PlayPieces'

export function SubtractionScene() {
  const { g, math, patch, say, notify, boundary, success } = useGame()
  const { amount, taken, theme, target } = g
  function act(id: number) {
    const next = takeOne(g, id)
    patch(next)
    const remain = amount - next.taken.length
    if (remain === target) notify('Pesananmu pas!', 'success', amount, 'minus', next.taken.length, 'equals', remain)
    else if (!remain) boundary(false)
    else say(remain)
  }
  function order(newOrder: boolean) {
    const next = newOrder ? ((target ?? Math.ceil(amount * 0.6)) + 1) % amount : Math.floor(amount * 0.6)
    patch({ target: next, taken: [], answer: null })
    say('order', next, theme)
  }
  return <>
    <div className="options sub-mode">
      <button aria-pressed={target === null} onClick={() => { patch({ target: null }); say('sub') }}>Ambil bebas</button>
      <button aria-pressed={target !== null} onClick={() => order(false)}>Pesanan</button>
      {target != null && <button onClick={() => order(true)} aria-label="Pesanan baru"><RefreshCw/></button>}
    </div>
    <Frames slots={amount} filled={amount} removed={taken}>
      {i => i < amount && !taken.includes(i) &&
        <Token name={theme} id={'sub' + i} label={'Ambil ' + theme + ' ' + (i + 1)} onTap={() => act(i)} drop=".basket"/>}
    </Frames>
    {math.total === 0 && <strong className="zero">0</strong>}
    <div className="sub-controls">
      <div className="initial">Awal<Stepper label="jumlah awal" min={1} value={amount} onStep={step => {
        const next = amount + step
        if (next > g.limit) return boundary(true)
        patch({ amount: next, taken: [], answer: null, target: target === null ? null : Math.floor(next * 0.6) })
        say(next, theme)
      }}/></div>
      <button className={'basket' + (success ? ' success' : '')} disabled={!taken.length} aria-label={'Kembalikan dari keranjang, diambil ' + taken.length}
        onClick={() => act(taken[taken.length - 1])}>
        <img src={art('keranjang')} alt=""/>
        {taken.length > 0 && <motion.img key={taken.at(-1)} layoutId={'sub' + taken.at(-1)} className="inside" src={art(theme)} alt=""/>}
        Diambil {taken.length} {taken.length > 0 && <Undo2/>}
      </button>
    </div>
  </>
}
