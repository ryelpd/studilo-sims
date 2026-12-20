import { PencilLine, Volume2 } from 'lucide-react'
import { art, tellStory, words } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { MiniFrame, Tape } from '../common/PlayPieces'

export function Inspector() {
  const { g, math, ready, write, say, success, muted, toggleMute } = useGame()
  const { a, b, total, sign } = math
  const story = g.module === 'story' ? tellStory(g.story) : null
  const storyIcon = g.story.scene === 'bus' ? 'anak0' : g.story.scene === 'warung' ? g.story.food : 'bebek'
  const sub = g.module === 'sub'
  const counting = g.module === 'count' || (g.combined && g.counted.length > 0)
  const value = counting ? g.counted.length : total
  const label = counting ? 'Terhitung' : sub ? 'Sisa' : story && !ready ? 'Mula-mula' : 'Jumlah'
  return <aside className={'inspector sheet' + (story && ready ? ' narrative' : '')}>
    <Tape color="blue"/>
    <div className="note-bg" aria-hidden/>
    {story && ready ? <div className="sentences">
      <h2><img src={art(storyIcon)} alt=""/>Ceritaku</h2>
      {story.lines.slice(0, 2).map((line, index) => <p key={index}>{line}</p>)}
      <p>Sekarang ada <b>{total}</b> {story.item}.</p>
    </div> : <>
      <div className="reader" aria-live="polite">
        <h2>{label}</h2>
        <strong className="numeral" key={value}>{value}</strong>
        <button className="spelling" aria-label={'Bacakan ' + words(value)}
          onClick={() => muted ? toggleMute(value) : say(value)}>{words(value)}<Volume2/></button>
      </div>
      {g.module === 'count' && value > 10 && <span className="decomposition">10 + {value - 10}</span>}
      {!ready && <MiniFrame value={value} split={g.module === 'add' ? g.blue : undefined}/>}
    </>}
    {ready && <div className="formula">
      <button className="equation" onClick={() => say(a, sign === '+' ? 'plus' : 'minus', b, 'equals', total)}
        aria-label={`Dengar ${a} ${sign} ${b} = ${total}`}>
        <span>{a}</span> {sign} <span>{b}</span> =
      </button>
      <button className="answer" aria-label="Isi hasil" onClick={write}>
        {g.answer ? 'ink' in g.answer ? <img alt="Tulisan tangan" src={g.answer.ink}/> : g.answer.card : success ? total : '?'}
      </button>
      <button className="write" onClick={write}><PencilLine/>Tulis hasil</button>
    </div>}
    {sub && g.target != null && <button className="order" onClick={() => say('order', g.target!, g.theme)}>
      <img src={art(g.theme)} alt=""/>Sisakan {g.target}<Volume2/>
    </button>}
    {g.module === 'add' && !ready && total === g.limit && <div className="order">Sudah pas {total}!</div>}
  </aside>
}
