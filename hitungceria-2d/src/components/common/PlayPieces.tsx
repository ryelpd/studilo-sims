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

export function Frames({ slots, filled, children, removed = [] }: {
  slots: number, filled: number, removed?: number[], children: (i: number) => ReactNode
}) {
  const double = slots > 10
  return <div className={'frames' + (double ? ' double' : '')}>
    {sequence(double ? 2 : 1).map(frame =>
      <div className={'ten' + (filled >= (frame + 1) * 10 && !removed.some(i => Math.floor(i / 10) === frame) ? ' golden' : '')} key={frame} aria-label={'Bingkai sepuluh ' + (frame + 1)}>
        {sequence(10).map(i => <div className="slot" key={i}>
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
            <rect x="2" y="2" width="96" height="96" rx="14" fill="currentColor" fillOpacity=".04"
              stroke="currentColor" strokeWidth="2" strokeDasharray="6 4"/>
          </svg>
          {children(10 * frame + i)}
        </div>)}
      </div>)}
  </div>
}

export function MiniFrame({ value, split }: { value: number, split?: number }) {
  return <div className="mini-frame" aria-hidden>
    {sequence(value > 10 ? 2 : 1).map(frame => <svg key={frame} viewBox="0 0 160 64">
      {sequence(10).map(i => {
        const at = i + frame * 10
        const color = split == null ? '#229873' : at < split ? '#4385d9' : '#ecaa26'
        return <g key={i} transform={`translate(${(i % 5) * 32}, ${Math.floor(i / 5) * 32})`}>
          <rect x="2" y="2" width="28" height="28" rx="6" stroke={value >= 10 && frame === 0 ? '#e9b647' : '#a8c2bd'} strokeWidth="1.8" fill="#f7fcfa"/>
          {at < value && <circle cx="16" cy="16" r="10" fill={color}/>}
        </g>
      })}
    </svg>)}
  </div>
}
