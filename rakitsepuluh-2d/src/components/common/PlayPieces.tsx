import { type ReactNode } from 'react'
import { useStickerDrag } from './useStickerDrag'
import { motion, useReducedMotion } from 'framer-motion'
import { Minus, Plus, Sparkles } from 'lucide-react'
import { art, sequence } from '../../math/game'

export function Tape({ color = 'yellow' }: { color?: string }) {
  return <span aria-hidden className={'tape ' + color}/>
}

export function Stepper({ label, value, min = 0, onStep }: {
  label: string, value: number, min?: number, onStep: (step: 1 | -1) => void
}) {
  return <div className="stepper">
    <button aria-label={'Kurangi ' + label} disabled={value <= min} onClick={() => onStep(-1)}><Minus/></button>
    <strong>{value}</strong>
    <button aria-label={'Tambah ' + label} onClick={() => onStep(1)}><Plus/></button>
  </div>
}

type TokenProps = {
  name: string
  label: string
  id?: string
  number?: number
  onTap: () => void
  drop?: string
  angle?: number
}

export function Token({ name, id, label, onTap, number, drop, angle = 0 }: TokenProps) {
  const gestures = useStickerDrag(drop, onTap, onTap)
  const reduce = useReducedMotion()
  return <motion.button className={'token' + (number ? ' counted' : '')}
    layoutId={reduce ? undefined : id} transition={{ type: 'spring', stiffness: 350, damping: 26 }}
    aria-label={label + (number ? ', hitungan ' + number : '')}
    style={{ touchAction: drop ? 'none' : 'manipulation' }}
    {...gestures}>
    <img key={number ? 'tapped' : 'plain'} className="sticker" style={{ rotate: angle + 'deg' }} src={art(name)} draggable={false} alt=""/>
    {number ? <><span className="bubble">{number}</span><Sparkles className="spark"/></> : null}
  </motion.button>
}

export function Frames({ filled, children, removed = [] }: {
  filled: number, removed?: number[], children: (i: number) => ReactNode
}) {
  return <div className="frames">
    <div className={'ten' + (filled === 10 && !removed.length ? ' golden' : '')} aria-label="Bingkai sepuluh">
        {sequence(10).map(i => <div className="slot" key={i}>
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
            <rect x="2" y="2" width="96" height="96" rx="14" fill="currentColor" fillOpacity=".04"
              stroke="currentColor" strokeWidth="2" strokeDasharray="6 4"/>
          </svg>
          {children(i)}
        </div>)}
    </div>
  </div>
}

