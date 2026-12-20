import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, Undo2 } from 'lucide-react'
import { art, moveStory, newStory, scenes, sequence, type Scene } from '../../math/game'
import { useGame } from '../../store/GameContext'

export function SceneTabs() {
  const { g: { story: { scene } }, patch, say } = useGame()
  return (
    <div className="options scene-tabs">
      {(Object.keys(scenes) as Scene[]).map(key =>
        <button key={key} aria-pressed={key === scene} onClick={() => {
          if (scene !== key) patch({ story: newStory(key), answer: null })
          say(key)
        }}>{scenes[key].title}</button>)}
    </div>
  )
}

export function StoryScene() {
  const { g, math, say, patch, boundary } = useGame()
  const { story, limit } = g
  const { scene, started, food } = story
  const info = scenes[scene]
  function move(step: 1 | -1) {
    const next = moveStory(story, step, limit)
    if (next === story) return boundary(step > 0)
    patch({ story: next, answer: null })
    const number = next.first + next.change
    if (!number) boundary(false)
    else say(number, scene === 'warung' ? food : info.noun)
  }
  return <>
    <div className={'scene ' + scene} key={scene}>
      <img src={art(info.image)} alt="" draggable={false}/>
      <div className={'seats capacity-' + limit}>
        {sequence(limit).map(i => {
          const occupied = i < math.total
          const item = scene === 'bus' ? 'anak' + (i % 4) : scene === 'warung' ? food : 'bebek'
          return <button key={i}
            style={{ gridColumn: Math.floor(i / 10) * 5 + i % 5 + 1, gridRow: Math.floor((i % 10) / 5) + 1 }}
            aria-label={(occupied ? info.sub : info.add) + ' ' + (i + 1)}
            onClick={() => move(occupied ? -1 : 1)}>
            <AnimatePresence>
              {occupied && <motion.img src={art(item)} alt="" draggable={false}
                initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                exit={{ x: scene === 'kolam' ? 65 : 0, y: 40, opacity: 0 }}/>}
            </AnimatePresence>
          </button>
        })}
      </div>
      {scene === 'warung' && <img className="shopping" src={art('keranjang')} alt="Keranjang belanja"/>}
      {story.change < 0 && scene !== 'bus' && <div className={'away ' + (scene === 'warung' ? 'plate' : 'land')}>
        <img src={art(scene === 'warung' ? food : 'bebek')} alt=""/>
        × {Math.abs(story.change)}
      </div>}
      {scene === 'warung' && <button className="food" onClick={() => {
        const next = food === 'apel' ? 'donat' : 'apel'
        patch({ story: { ...story, food: next } })
        say(next)
      }}><img src={art(food === 'apel' ? 'donat' : 'apel')} alt=""/>Ganti ke {food === 'apel' ? 'donat' : 'apel'}</button>}
    </div>
    <div className="options story-controls">
      <button onClick={() => move(-1)}><Minus/>{started ? info.sub : 'Kurangi'}</button>
      <button onClick={() => move(1)}><Plus/>{info.add}</button>
      <button className="advance" onClick={() => {
        patch({ story: { ...story, started: !started, change: 0 }, answer: null })
        say(started ? scene : 'next')
      }}>{started ? <><Undo2/>Ubah awal</> : <>{scene === 'bus' ? 'Ke halte 2' : 'Lanjut cerita'}<ArrowRight/></>}</button>
    </div>
  </>
}
