import { PencilLine, Volume2 } from 'lucide-react'
import { expression, speakPan, tellStory, value, words } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { Tape } from '../common/PlayPieces'
import { BalanceGraphic } from '../scenes/Balance'

function Triangle() {
  const { math: { a,b,total,sign }, replay } = useGame()
  const [whole, part] = sign === '+' ? [total,a] : [a,total]
  return <button className="triangle" aria-label={`${whole} sama dengan ${part} tambah ${b}`}
    onClick={() => replay(whole,'equals',part,'plus',b)}>
    <svg viewBox="0 0 240 136">
      <path d="M49 98L120 35 191 98" stroke="#88a995" strokeWidth="7" fill="none"/>
      {[whole,part,b].map((n,i) => <g key={i} transform={`translate(${[120,49,191][i]},${[34,100,100][i]})`}>
        <circle r="32" fill={['#168568','#db504a','#ffce46'][i]}/>
        <text textAnchor="middle" y="12" fontSize="34" fontWeight="900" fill={i === 2 ? '#533a12' : 'white'}>{n}</text>
      </g>)}
    </svg>
  </button>
}

function Formula() {
  const { math, g, replay, write } = useGame()
  const { a, b, sign, total } = math
  const result = g.answer
  const match = !result || result.card === total
  return <div className={'formula' + (g.flipped ? ' flipped' : '')}>
    <button className="equation" onClick={() => replay(...speakPan(math), 'equals', total)}
      aria-label={`Dengar ${a} ${sign} ${b} = ${total}`}><span>{a}</span> {sign} <span>{b}</span> {match ? '=' : '?'}</button>
    <button className="answer" aria-label="Tulis angka hasil" onClick={write}>
      {result?.ink ? <img alt={'Tulisan ' + result.card} src={result.ink}/> : result?.card ?? (g.mode === 'story' ? '?' : total)}
    </button>
  </div>
}

function StoryNote() {
  const { g, math, replay } = useGame()
  const { story, answer } = g
  const { lines, speech } = tellStory(story, story.step !== 3)
  return <>
    <button className="story-copy" onClick={() => replay(...speech)}>
      <h2>{story.step}. {story.step === 1 ? 'Dengarkan' : story.step === 2 ? 'Peragakan' : 'Ceritaku'} <Volume2/></h2>
      {lines.map(line => <span key={line}>{line}</span>)}
    </button>
    {story.step === 2 && story.action && <b className="working">{story.first} {story.action} {story.change} = {math.total}</b>}
    {story.step === 3 && <div className="story-result">
      <Formula/>
      {answer && <button className="mini-scale" onClick={() => replay(math.total === answer.card ? 'level' : 'uneven')}>
        <BalanceGraphic left={math.total} right={answer.card} theme={g.theme} mini/>
      </button>}
    </div>}
  </>
}

export function Inspector() {
  const { g, module, math, write, balanced, checkBalance, replay } = useGame()
  const triangle = g.inverse || g.mode === 'tree'
  const label = g.mode === 'compare' && !g.inverse ? 'Selisih' : module === 'sub' && !g.inverse ? 'Sisa' : 'Jumlah'
  return <aside className={'inspector sheet' + (module === 'story' ? ' narrative' : '')}>
    <Tape color="blue"/><div className="note-bg" aria-hidden/>
    {module === 'story' ? <StoryNote/> : module === 'scale' ? <>
      <button className="scale-note" onClick={checkBalance}>
        <h2>{balanced ? 'Seimbang!' : 'Belum seimbang'}</h2>
        <strong className={'badge' + (balanced ? ' equal' : '')}>=</strong>
        <span>{expression(g.left)} {balanced ? '=' : 'dan'} {expression(g.right)}</span>
        <small>{balanced ? 'Kedua sisi sama banyak.' : value(g.left) > value(g.right) ? 'Kiri lebih banyak.' : 'Kanan lebih banyak.'} <Volume2/></small>
      </button>
    </> : <>
      {triangle ? <Triangle/> : <div className="reader" aria-live="polite">
        <h2>{label}</h2>
        <strong className="numeral" key={math.total}>{math.total}</strong>
        <button className="spelling" onClick={() => replay(math.total)}>{words(math.total)}<Volume2/></button>
      </div>}
      <Formula/>
      <button className="write" aria-label="Tulis hasil" onClick={write}><PencilLine/>Tulis hasil</button>
    </>}
  </aside>
}
