import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Minus, Plus, Shuffle, Undo2 } from 'lucide-react'
import { art, moveStory, newStory, scenes, sequence, storyItem, tellStory, type Operator, type Scene } from '../../math/game'
import { useGame } from '../../store/GameContext'
import { Stepper } from '../common/PlayPieces'

export function SceneTabs() {
  const { g: { story }, patch, say } = useGame()
  return <div className="options scene-tabs">
    {(Object.keys(scenes) as Scene[]).map(key =>
      <button key={key} aria-pressed={key === story.scene} onClick={() => {
        if (story.scene === key) return
        const next = newStory(key, story.custom, key === 'food' || key === 'toy')
        patch({ story: next, answer: null })
        say(...tellStory(next, true).speech)
      }}><img src={art(scenes[key].item)} alt=""/>{scenes[key].title}</button>)}
  </div>
}

export function StoryScene() {
  const { g, math, patch, say, replay, boundary, write } = useGame()
  const { story } = g
  const { scene, step, action, custom, change } = story
  const [x,y,w,h] = scenes[scene].area
  function choose(sign: Operator) {
    patch({ story: { ...story, action: sign, change: 0 }, answer: null })
    say(sign === '+' ? 'increase' : 'decrease')
  }
  function move(delta: 1 | -1) {
    const next = moveStory(story, delta)
    if (next === story) return boundary(action === '+')
    patch({ story: next, answer: null })
    const { total } = tellStory(next)
    if (total === 0) boundary(false)
    else say(total, scene)
  }
  function go(next: 1 | 2 | 3) {
    const revised = { ...story, step: next }
    if (next === 1) { revised.action = null; revised.change = 0 }
    patch({ story: revised, answer: null })
    if (next === 3) say(...tellStory(revised).speech, 'write')
    else if (next === 2) say('act')
    else say(...tellStory(revised,true).speech)
  }
  const active = step === 2 && !!action
  return <>
    <button className={'scene ' + scene} key={scene}
      aria-label={active ? (action === '+' ? 'Tambahkan satu' : 'Ambil satu') : 'Dengar cerita'}
      onClick={() => active ? move(1) : replay(...tellStory(story, step !== 3).speech)}>
      <img src={art(scenes[scene].image)} alt=""/>
      <span className="players" style={{ left:x+'%', top:y+'%', width:w+'%', height:h+'%' }}>
        <AnimatePresence>
          {sequence(math.total).map(i => <motion.img key={i} style={scene === 'bird' ? { gridRow: i < 5 ? 2 : 1, gridColumn: i % 5 + 1 } : undefined} src={art(storyItem(scene,i))} alt=""
            initial={{ x: -22, y: -16, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }}
            exit={{ x: 22, y: -44, opacity: 0 }}/>
          )}
        </AnimatePresence>
      </span>
    </button>
    <div className="options story-actions">
      {step === 1 && <>
        {custom ? <Stepper label="jumlah awal" value={story.first} onStep={s => {
          if (story.first + s > 10) return boundary(true)
          patch({ story: { ...story, first: story.first + s } })
          say(story.first + s,scene)
        }}/> : <button onClick={() => {
          const next = newStory(scene, false, !story.subtract)
          patch({ story: next })
          say(...tellStory(next,true).speech)
        }}><Shuffle/>Cerita lain</button>}
        <button className="primary" onClick={() => go(2)}>Peragakan <ArrowRight/></button>
      </>}
      {step === 2 && <>
        <button title="Kembali ke awal cerita" onClick={() => go(1)}><ArrowLeft/></button>
        <button aria-pressed={action === '+'} onClick={() => action === '+' ? move(1) : choose('+')}><Plus/>{action === '+' ? 'Tambah 1' : 'Bertambah'}</button>
        <button aria-pressed={action === '−'} onClick={() => action === '−' ? move(1) : choose('−')}><Minus/>{action === '−' ? 'Ambil 1' : 'Berkurang'}</button>
        <button title="Batalkan satu" disabled={!change} onClick={() => move(-1)}><Undo2/></button>
        <button className="primary" disabled={!action} onClick={() => go(3)}>Rakit <ArrowRight/></button>
      </>}
      {step === 3 && <>
        <button onClick={() => go(2)}><ArrowLeft/>Ubah aksi</button>
        <button className="primary" onClick={write}>Tulis hasil</button>
        <button onClick={() => go(1)}>Ulangi</button>
      </>}
    </div>
  </>
}
