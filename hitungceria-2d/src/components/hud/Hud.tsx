import { SceneTabs } from '../scenes/Story'
import { useStickerDrag } from '../common/useStickerDrag'
import { useEffect, useState } from 'react'
import {
  BookOpen, CircleMinus, CirclePlus, Eye, EyeOff, Grid2x2, Hand, Maximize, Ellipsis, X,
  Minimize, PencilLine, Pointer, RotateCcw, Save, Volume2, VolumeX, AudioLines, Plus,
} from 'lucide-react'
import { art, fillTray, tellStory, themes, type Module, type Theme } from '../../math/game'
import voice from '../../math/voice.json'
import { useGame } from '../../store/GameContext'
import { Tape } from '../common/PlayPieces'

const modules = [
  { id: 'count', name: 'Hitung', icon: Pointer },
  { id: 'add', name: 'Tambah', icon: CirclePlus },
  { id: 'sub', name: 'Kurang', icon: CircleMinus },
  { id: 'story', name: 'Main Cerita', icon: BookOpen },
] as const

export function Toolbar() {
  const { g, reset, hidden, setHidden, muted, toggleMute, changeLimit, notify } = useGame()
  const [expanded, setExpanded] = useState(false)
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { notify('Layar penuh belum tersedia di peramban ini.') }
  }
  if (hidden) return <button className="paper show" aria-label="Tampilkan kontrol" onClick={() => setHidden(false)}><Eye/></button>
  return <header>
    <nav className="paper" aria-label="Pilih kegiatan">
      {modules.map(({ id, name, icon: Icon }) =>
        <button className={'tab ' + id} key={id} aria-pressed={id === g.module}
          onClick={() => { if (id !== g.module) reset(id) }}><Icon/>{name}</button>)}
    </nav>
    <div className="paper ranges" role="group" aria-label="Rentang bilangan">
      {([10, 20] as const).map(n => <button key={n} aria-pressed={g.limit === n}
        onClick={() => changeLimit(n)}>1–{n}</button>)}
    </div>
    <div className={'paper tools' + (expanded ? ' expanded' : '')}>
      <button title={muted ? 'Nyalakan suara' : 'Matikan suara'} onClick={() => toggleMute()}>{muted ? <VolumeX/> : <Volume2/>}</button>
      <button className="more" title="Alat lainnya" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <X/> : <Ellipsis/>}</button>
      <button title="Ulangi meja" onClick={() => reset()}><RotateCcw/></button>
      <button title={full ? 'Keluar dari layar penuh' : 'Layar penuh'} onClick={toggleFull}>{full ? <Minimize/> : <Maximize/>}</button>
      <button title="Sembunyikan kontrol" onClick={() => { setExpanded(false); setHidden(true) }}><EyeOff/></button>
    </div>
  </header>
}

export function Guide() {
  const { g, success, instruct, muted, toggleMute } = useGame()
  const item = voice[g.theme]
  const text: Record<Module, [string, string]> = {
    count: ['Kebun Hitung', g.framed ? `Ketuk atau seret ${item} ke bingkai!` : `Ketuk ${item} satu per satu, yuk!`],
    add: ['Susun Tambah', g.combined ? 'Hitung semua benda, lalu tulis hasilnya!' : 'Isi kedua baki, lalu gabungkan!'],
    sub: ['Ambil Kurang', success ? 'Hore, pesananmu sudah pas!' : g.target == null ?
      `Ketuk ${item} untuk mengambilnya!` : `Sisakan ${g.target} ${item} di meja, ya!`],
    story: ['Main Cerita', g.story.started ? 'Tambah atau kurangi, lalu tulis hasilnya!' : 'Tentukan jumlah awal, lalu lanjutkan!'],
  }
  const [title, hint] = text[g.module]
  return <section className="guide">
    <img className={'friend' + (success ? ' cheering' : '')} src={art(success ? 'tepuk' : 'teman')} alt=""/>
    <div>
      <h1>{title}
        <svg viewBox="0 0 48 44" fill="none" aria-hidden>
          <path d="M5 21L13 5M18 28L37 14M24 39L42 36" stroke="#ffa92b" strokeWidth="7" strokeLinecap="round"/>
        </svg>
      </h1>
      <button className="instruction" aria-label={'Dengarkan petunjuk. ' + hint} onClick={muted ? () => toggleMute() : instruct}>
        {hint}<span><Volume2/></span>
      </button>
    </div>
  </section>
}

function ObjectChoice({ name }: { name: Theme }) {
  const { g, patch, say, boundary } = useGame()
  const draggable = g.module === 'add' && !g.combined
  const select = () => {
    if (name !== g.theme) patch({ theme: name, counted: [], answer: null })
    say(name)
  }
  const gestures = useStickerDrag(draggable ? '.tray' : undefined, target => {
    const tray = target.classList.contains('blue') ? 'blue' : 'yellow'
    const next = fillTray(g, tray, 1)
    if (next === g) return boundary(true)
    patch({ ...next, theme: name })
    say(next[tray], name)
  }, select)
  return <button title={voice[name]} aria-label={voice[name]} aria-pressed={g.theme === name}
    style={{ touchAction: draggable ? 'none' : 'manipulation' }} {...gestures}>
    <img src={art(name)} alt="" draggable={false}/>
  </button>
}

export function Dock() {
  const { g, ready, patch, say, setModal, write, math } = useGame()
  if (g.module === 'story') {
    return <footer className="paper dock story-dock">
      <SceneTabs/>
      <div className="divider"/>
      <button disabled={!ready} onClick={() => setModal('save')}><Save/>Kartu cerita</button>
      <button className="primary" onClick={() => ready ? say(...tellStory(g.story).speech) : say(math.total, tellStory(g.story).item)}>
        <AudioLines/>{ready ? 'Bacakan Ceritaku' : 'Bacakan jumlah'}
      </button>
    </footer>
  }
  return <footer className="paper dock">
    <Tape color="mint"/>
    <div className="objects" role="group" aria-label="Pilih benda">
      {themes.map(name => <ObjectChoice key={name} name={name}/>)}
    </div>
    <div className="divider"/>
    {g.module === 'count' && <button className="primary" onClick={() => {
      patch({ framed: !g.framed })
      say(g.framed ? 'count' : 'sort')
    }}>{g.framed ? <><Hand/>Hitung Bebas</> : <><Grid2x2/>Susun ke Bingkai</>}</button>}
    {g.module === 'add' && !g.combined && <button className="primary" onClick={() => {
      patch({ combined: true, counted: [] })
      say(g.blue, 'plus', g.yellow, 'equals', math.total)
    }}><Plus/>Gabungkan</button>}
    {ready && <button className="primary" onClick={write}><PencilLine/>Tulis Hasil</button>}
  </footer>
}
