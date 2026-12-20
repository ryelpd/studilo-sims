import { MotionConfig } from 'framer-motion'
import { GameProvider, useGame } from './store/GameContext'
import { art } from './math/game'
import { Tape } from './components/common/PlayPieces'
import { Guide, Toolbar, Dock } from './components/hud/Hud'
import { Inspector } from './components/hud/Inspector'
import { CountScene } from './components/scenes/Count'
import { AdditionScene } from './components/scenes/Addition'
import { SubtractionScene } from './components/scenes/Subtraction'
import { StoryScene } from './components/scenes/Story'
import { Dialog } from './components/modals/Dialog'

const scenes = { count: CountScene, add: AdditionScene, sub: SubtractionScene, story: StoryScene }

function Garden() {
  return <div className="landscape" aria-hidden>
    <img className="garden" src={art('kebun')} alt=""/>
    <img className="sun" src={art('matahari')} alt=""/>
    <img className="cloud" src={art('awan')} alt=""/>
    <img className="cloud far" src={art('awan')} alt=""/>
    <img className="butterfly" src={art('kupu')} alt=""/>
    <div className="bee">
      <img src={art('lebah')} alt=""/>
      <svg viewBox="0 0 175 90" fill="none">
        <path d="M1 25C42 7 97 9 92 41C89 65 44 46 76 29Q130 3 171 68" stroke="#648887" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5 7"/>
      </svg>
    </div>
  </div>
}

function Stage() {
  const { g, hidden, notice, modal } = useGame()
  const Scene = scenes[g.module]
  return <div className={'app mode-' + g.module + (hidden ? ' demo' : '')}>
    <Garden/>
    <Toolbar/>
    {!hidden && <Guide/>}
    <main>
      <section className="board sheet" key={g.module} aria-label="Meja bermain">
        <div className="mat" aria-hidden/>
        <Tape/><Tape color="mint"/>
        <Scene/>
      </section>
      {!hidden && <Inspector/>}
    </main>
    {!hidden && <Dock/>}
    {notice && <output className="notice paper" key={notice}>{notice}</output>}
    {modal && <Dialog/>}
  </div>
}

export default function App() {
  return <MotionConfig reducedMotion="user"><GameProvider><Stage/></GameProvider></MotionConfig>
}
