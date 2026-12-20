import { SceneTabs } from '../scenes/Story'
import { useStickerDrag } from '../common/useStickerDrag'
import { useEffect, useState } from 'react'
import {
  ArrowLeftRight, BookOpen, CircleMinus, CirclePlus, Eye, EyeOff, Grid2x2, Maximize, Ellipsis, X,
  Minimize, PencilLine, Scale, RotateCcw, Save, Volume2, VolumeX, AudioLines, Plus, Trees,
  ChevronUp, ArrowRight, ArrowLeft, ChevronsLeftRight, Equal, Rows2, ShoppingBasket,
} from 'lucide-react'
import { art, modes, newStory, tellStory, themes, type Mode, type Theme } from '../../math/game'
import voice from '../../math/voice.json'
import { useGame } from '../../store/GameContext'
import { Tape } from '../common/PlayPieces'

const modules = [
  { id: 'add', name: 'Tambah', icon: CirclePlus },
  { id: 'scale', name: 'Timbang', icon: Scale },
  { id: 'sub', name: 'Kurang', icon: CircleMinus },
  { id: 'story', name: 'Cerita', icon: BookOpen },
] as const

export function Toolbar() {
  const { module, reset, hidden, setHidden, muted, toggleMute, notify } = useGame()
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
        <button className={'tab ' + id} key={id} aria-pressed={id === module}
          onClick={() => { if (id !== module) reset(modes[id][0]) }}><Icon/>{name}</button>)}
    </nav>
    <div className={'paper tools' + (expanded ? ' expanded' : '')}>
      <button title={muted ? 'Nyalakan suara' : 'Matikan suara'} onClick={() => toggleMute()}>{muted ? <VolumeX/> : <Volume2/>}</button>
      <button className="more" title="Alat lainnya" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <X/> : <Ellipsis/>}</button>
      <button title="Ulangi meja" onClick={() => reset()}><RotateCcw/></button>
      <button title={full ? 'Keluar dari layar penuh' : 'Layar penuh'} onClick={toggleFull}>{full ? <Minimize/> : <Maximize/>}</button>
      <button title="Sembunyikan kontrol" onClick={() => { setExpanded(false); setHidden(true) }}><EyeOff/></button>
    </div>
  </header>
}

const captions: Record<Mode, [string, string]> = {
  join: ['Taman Tambah', 'Isi dua keranjang, lalu gabungkan!'],
  tree: ['Pohon Pasangan', 'Ketuk dahan untuk memindahkan benda.'],
  forward: ['Lompat Maju', 'Pilih batu awal, lalu lompat ke kanan!'],
  back: ['Lompat Mundur', 'Pilih batu awal, lalu lompat ke kiri!'],
  take: ['Petik & Ambil', 'Pindahkan benda ke keranjang!'],
  compare: ['Cari Selisih', 'Berapa benda yang tidak berpasangan?'],
  standard: ['Timbang Bersama', 'Buat kedua sisi sama banyak!'],
  reverse: ['Timbang Terbalik', 'Susun operasi di sisi kanan.'],
  both: ['Dua Operasi', 'Buat dua operasi yang sama banyak!'],
  story: ['Panggung Cerita', 'Dengarkan cerita, lalu peragakan!'],
}

export function Guide() {
  const { g, instruct, balanced, module } = useGame()
  const [title, intro] = captions[g.mode]
  let hint = intro
  if (g.combined) hint = 'Tukar urutannya. Berapa jumlahnya?'
  if (g.inverse) hint = 'Kembalikan bagiannya, lalu jumlahkan!'
  if (g.mode === 'story') hint = g.story.step === 2 ? 'Pilih aksi, lalu ketuk gambarnya!' :
    g.story.step === 3 ? 'Rakit kalimat dan tulis hasilnya!' : g.story.custom ? 'Tentukan jumlah awal ceritamu!' : intro
  const icon = module === 'scale' && balanced ? 'tepuk' : g.mode === 'forward' || g.mode === 'back' ? 'katak' : 'teman'
  return <section className="guide">
    <img className="friend" src={art(icon)} alt=""/>
    <div>
      <h1>{title}<svg viewBox="0 0 48 44" fill="none" aria-hidden>
        <path d="M5 21L13 5M18 28L37 14M24 39L42 36" stroke="#ffa92b" strokeWidth="7" strokeLinecap="round"/>
      </svg></h1>
      <button className="instruction" aria-label={'Dengarkan petunjuk. ' + hint} onClick={instruct}>
        {hint}<span><Volume2/></span>
      </button>
    </div>
  </section>
}

const labels = {
  join: ['Gabung', Grid2x2], tree: ['Pasangan', Trees], forward: ['Lompat', ArrowRight],
  standard: ['Biasa', Equal], reverse: ['Terbalik', ChevronsLeftRight], both: ['Dua operasi', Scale],
  take: ['Ambil', ShoppingBasket], back: ['Mundur', ArrowLeft], compare: ['Selisih', Rows2],
  story: ['Cerita', BookOpen],
} as const

function Choice({ name, close }: { name: Theme, close: () => void }) {
  const { g, patch, adjust, say } = useGame()
  const canDrag = g.mode === 'join' && !g.combined
  const events = useStickerDrag(canDrag ? '.basket-group' : undefined, target => {
    adjust(target.getAttribute('data-side') === 'b' ? 'b' : 'a', 1, name)
    close()
  }, () => { patch({ theme: name }); say(name); close() })
  return <button title={voice[name]} aria-label={voice[name]} aria-pressed={name === g.theme}
    style={{ touchAction: canDrag ? 'none' : 'manipulation' }} {...events}>
    <img src={art(name)} alt=""/>
  </button>
}

function Shelf() {
  const { g } = useGame()
  const [open, setOpen] = useState(false)
  return <div className="shelf">
    <button className="shelf-open" onClick={() => setOpen(!open)} aria-expanded={open} title="Pilih benda">
      <img src={art(g.theme)} alt=""/><ChevronUp/>
    </button>
    {open && <button className="veil" aria-label="Tutup pilihan benda" onClick={() => setOpen(false)}/>}
    <div className={'objects' + (open ? ' opened' : '')} role="group" aria-label="Pilih benda">
      {themes.map(name => <Choice key={name} name={name} close={() => setOpen(false)}/>)}
    </div>
  </div>
}

export function Dock() {
  const { g, module, patch, math, reset, say, write, checkBalance, setModal, replay } = useGame()
  if (module === 'story') return <footer className="paper dock story-dock">
    <SceneTabs/>
    <button className="custom" onClick={() => {
      const story = newStory(g.story.scene, !g.story.custom)
      patch({ story, answer: null })
      say(...tellStory(story,true).speech)
    }}><PencilLine/>{g.story.custom ? 'Cerita contoh' : 'Buat ceritaku'}</button>
    {g.story.step === 3 && <button onClick={() => setModal('save')} title="Simpan kartu"><Save/>Simpan</button>}
    <button className="primary" onClick={() => replay(...tellStory(g.story, g.story.step !== 3).speech)}>
      <AudioLines/>{g.story.step === 3 ? 'Bacakan ceritaku' : 'Dengarkan'}
    </button>
  </footer>

  return <footer className="paper dock">
    <Tape color="mint"/>
    <div className="options submodes" aria-label="Pilih cara bermain">
      {modes[module].map(mode => {
        const [label, Icon] = labels[mode]
        return <button key={mode} aria-pressed={mode === g.mode} onClick={() => {
          if (g.mode !== mode) reset(mode)
        }}><Icon/>{label}</button>
      })}
    </div>
    {g.mode !== 'forward' && g.mode !== 'back' && <><div className="divider"/><Shelf key={g.mode}/></>}
    {g.mode === 'join' && <button className="primary" onClick={() => {
      if (!g.combined) {
        patch({ combined: true })
        say('joined', math.a, 'plus', math.b, 'equals', math.total)
      } else {
        patch({ flipped: !g.flipped })
        say('swap', math.b, 'plus', math.a, 'equals', math.total)
      }
    }}>{g.combined ? <><ArrowLeftRight/>Tukar posisi</> : <><Plus/>Gabungkan!</>}</button>}
    {module === 'scale' && <button className="primary" onClick={checkBalance}><Scale/>Cek keseimbangan</button>}
    {module === 'sub' && <button className="primary" onClick={() => {
      patch({ inverse: !g.inverse, answer: null })
      if (g.inverse) say(g.mode === "story" ? "act" : g.mode)
      else say('return', math.total, 'plus', math.b, 'equals', math.a)
    }}><ArrowLeftRight/>{g.inverse ? 'Lihat pengurangan' : 'Kebalikannya'}</button>}
    {(g.mode === 'tree' || g.mode === 'forward') &&
      <button className="primary" onClick={write}><PencilLine/>Tulis hasil</button>}
  </footer>
}
