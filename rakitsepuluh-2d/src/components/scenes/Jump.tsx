import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Undo2 } from 'lucide-react'
import { art, sequence } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { Stepper } from '../common/PlayPieces'

export function Jump() {
  const { g, adjust, patch, say, notify } = useGame()
  const back = g.mode === 'back'
  const direction = back ? -1 : 1
  const position = g.a + direction * g.b
  const [jumping, setJumping] = useState(false)
  const reduce = useReducedMotion()
  const river = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const area = river.current!
    const follow = () => area.scrollTo({
      left: area.scrollWidth * (position + 0.5) / 11 - area.clientWidth / 2,
      behavior: reduce ? 'instant' : 'smooth',
    })
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(area)
    return () => observer.disconnect()
  }, [position, reduce])
  useEffect(() => {
    if (!g.b || reduce) { setJumping(false); return }
    setJumping(true)
    const timer = setTimeout(() => setJumping(false), 380)
    return () => clearTimeout(timer)
  }, [g.b, reduce])
  function jump() {
    if (position === (back ? 0 : 10)) {
      notify('Sudah di batu ' + position + '!', position)
      return
    }
    adjust('b', 1)
  }
  return <div className="jump">
    <div className="initial">Batu awal<Stepper label="batu awal" value={g.a} onStep={s => adjust('a', s)}/></div>
    <div className="river-scroll" ref={river}><div className="river">
      <svg viewBox="0 0 1100 220" preserveAspectRatio="none" aria-hidden>
        <path d="M5 168Q153 110 360 151T740 152T1095 159Q1123 226 820 208T388 211T5 168" fill="#99dfed"/>
        <path d="M60 184q50 23 100 0M490 186q30 18 92 0M916 173q45 21 123 0" fill="none" stroke="#effcfe" strokeWidth="6"/>
        {sequence(g.b).map(j => {
          const x = 50 + (g.a + direction * j) * 100
          return <g key={j} transform={`translate(${x},0) scale(${direction},1)`} stroke="#218367" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M0 105 Q50 19 94 100 M74 93 L94 100 L97 78"/>
          </g>
        })}
      </svg>
      <div className="stones">
        {sequence(11).map(n => <button key={n} aria-label={'Mulai di batu ' + n} aria-pressed={n === position}
          className={n === g.a ? 'origin' : ''} onClick={() => { patch({ a: n, b: 0, answer: null }); say(n) }}>{n}</button>)}
      </div>
      <motion.div className="frog" animate={{ x: position * 100 + '%' }} initial={false} transition={{ duration: reduce ? 0 : .38 }}>
        <img className={jumping ? 'leap' : ''} style={{scale: back ? '-1 1' : '1'}} src={art(jumping ? 'lompat' : 'katak')} alt="Katak"/>
      </motion.div>
    </div></div>
    <div className="options">
      <button disabled={!g.b} onClick={() => adjust('b',-1)}><Undo2/>Kembali</button>
      <button className="primary" onClick={jump}>{back ? '−1 Mundur' : '+1 Maju'}</button>
    </div>
  </div>
}
