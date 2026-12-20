import { motion, useReducedMotion } from 'framer-motion'
import { art, changePan, sequence, switchSign, tilt, value, type Pan } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { Stepper } from '../common/PlayPieces'

const spring = { type: 'spring', stiffness: 145, damping: 11 } as const
export function BalanceGraphic({ left, right, theme, split = [10,10], mini = false, onPan }: {
  left: number, right: number, theme: string, split?: number[], mini?: boolean, onPan?: (side: 'left' | 'right') => void
}) {
  const angle = tilt(left, right)
  const radians = angle * Math.PI / 180
  const transition = useReducedMotion() ? { duration: 0 } : spring
  const label = !angle ? 'Seimbang' : angle < 0 ? 'Kiri lebih banyak' : 'Kanan lebih banyak'
  return <svg className={'scale-art' + (angle ? '' : ' level')} data-angle={angle} role="img"
    aria-label={`${label}. Kiri ${left}, kanan ${right}`} viewBox="0 0 760 315">
    <ellipse cx="380" cy="300" rx="159" ry="12" fill="#29445a" opacity=".11"/>
    <path d="M306 287L362 176Q380 145 398 176L454 287" fill="#ea9145" stroke="white" strokeWidth="9"/>
    <rect x="269" y="274" width="222" height="27" rx="13" fill="#20657c"/>
    <rect x="274" y="274" width="212" height="12" rx="6" fill="#358fa2"/>
    <motion.g initial={false} animate={{ rotate: angle }} style={{ transformOrigin: '380px 190px' }} transition={transition}>
      <rect x="96" y="175" width="568" height="30" rx="14" fill="#a26336"/>
      <rect x="96" y="175" width="568" height="20" rx="10" fill="#e9a761"/>
      <path d="M140 184h110m245 0h123" stroke="#ffda8d" strokeWidth="5" strokeLinecap="round"/>
    </motion.g>
    {[left,right].map((amount,side) => {
      const offset = side ? 236 : -236
      const color = side ? '#edaa28' : '#3888c8'
      const add = () => onPan?.(side ? 'right' : 'left')
      return <motion.g key={side} initial={false} transition={transition}
        animate={{ x: 380 + offset * Math.cos(radians), y: 190 + offset * Math.sin(radians) }}>
        {onPan && <rect x="-138" y="-153" width="276" height="170" role="button" tabIndex={0} fill="transparent"
          aria-label={'Tambah satu di piring ' + (side ? 'kanan' : 'kiri')} className="pan-hit"
          onClick={add} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); add() } }}/>}
        <rect x="-12" y="-45" width="24" height="45" rx="8" fill="#436879"/>
        <circle r="12" fill="#f2d793" stroke="#5d4638" strokeWidth="4"/>
        <path d="M-130 -45Q-125 -12 -68 -12H68Q125 -12 130 -45Z" fill={color} stroke="white" strokeWidth="5"/>
        <rect x="-132" y="-51" width="264" height="13" rx="6" fill={color}/>
        {mini ? <text x="0" y="-63" fontSize="125" textAnchor="middle" fontWeight="900" fill="#29445a">{amount}</text> :
          sequence(amount).map(i => {
            const row = Math.floor(i / 5)
            const columns = Math.min(5, amount - row * 5)
            return <image key={i} href={art(theme + (i >= split[side] ? '-b' : ''))}
              x={(i % 5 - columns / 2) * 49} y={-98 - row * 48} width="49" height="49"/>
          })}
      </motion.g>
    })}
    <circle cx="380" cy="190" r="54" fill="white"/>
    <circle cx="380" cy="190" r="48" fill={angle ? '#acbac0' : '#149775'}/>
    <path d="M358 179h44m-44 22h44" fill="none" stroke="white" opacity={angle ? .5 : 1} strokeWidth="11" strokeLinecap="round"/>
    {!angle && <path className="shine" d="M320 115l-16 -18M380 93V67M440 115l17 -18" stroke="#f7b329" strokeWidth="11" strokeLinecap="round"/>}
  </svg>
}

export function Balance() {
  const { g, patch, say, notify } = useGame()
  const left = value(g.left)
  const right = value(g.right)
  function update(side: 'left' | 'right', next: Pan) {
    if (next === g[side]) {
      if (value(next) === 0) notify('Sudah nol.', 0)
      else notify('Batasnya 10.', 10)
      return
    }
    patch({ [side]: next, answer: null })
    if (value(next) === (side === 'left' ? right : left)) say('level')
    else say(side, value(next), 'uneven')
  }
  return <>
    <BalanceGraphic left={left} right={right} theme={g.theme}
      onPan={side => {
        const pan = g[side]
        const next = pan.sign === '−' && pan.b ? changePan(pan, 'b', -1) : changePan(pan, 'a', 1)
        update(side,next)
      }}
      split={[g.left.sign === '+' ? g.left.a : 10, g.right.sign === '+' ? g.right.a : 10]}/>
    <div className="pan-controls">
      {(['left','right'] as const).map(side => {
        const pan = g[side]
        const name = side === 'left' ? 'kiri' : 'kanan'
        return <div className={'operands ' + side} key={side}>
          <Stepper label={'angka pertama ' + name} value={pan.a} onStep={step => update(side, changePan(pan, 'a', step))}/>
          {pan.sign && <>
            <button className="operator" title={'Ganti operasi ' + name} onClick={() => update(side, switchSign(pan))}>{pan.sign}</button>
            <Stepper label={'angka kedua ' + name} value={pan.b} onStep={step => update(side, changePan(pan, 'b', step))}/>
          </>}
        </div>
      })}
    </div>
  </>
}
