import { useRef, useState, type PointerEvent } from 'react'
import { Check, Eraser, PenLine, RectangleEllipsis, ScanLine } from 'lucide-react'
import { sequence } from '../../math/game'
import { useGame } from '../../store/GameContext'

export function WritingPad() {
  const { math, patch, say, setModal } = useGame()
  const [written, setWritten] = useState<string>()
  const [cards, setCards] = useState(false)
  const [guide, setGuide] = useState(true)
  const [ink, setInk] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<number | null>(null)

  function draw(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const pad = canvas.current!
    const ctx = pad.getContext('2d')!
    const bounds = pad.getBoundingClientRect()
    const x = (e.clientX - bounds.left) * pad.width / bounds.width
    const y = (e.clientY - bounds.top) * pad.height / bounds.height
    if (start && e.isPrimary) {
      pad.setPointerCapture(e.pointerId)
      pointer.current = e.pointerId
      ctx.lineWidth = 15
      ctx.strokeStyle = '#176ca6'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(x, y)
      setInk(true)
    }
    if (pointer.current !== e.pointerId) return
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  return <>
    <h2 id="dialog-title">Tulis hasilnya</h2>
    <div className="options">
      <button aria-pressed={!cards} onClick={() => { setWritten(undefined); setCards(false); say('trace') }}><PenLine/>Tulis jari</button>
      <button aria-pressed={cards} onClick={() => { setWritten(undefined); setCards(true); say('cards') }}><RectangleEllipsis/>Kartu angka</button>
    </div>
    <button className="prompt" onClick={() => say(math.a, math.sign === '+' ? 'plus' : 'minus', math.b, 'equals', math.total)}>
      {math.a} {math.sign} {math.b} = ?
    </button>
    <div className="writing" hidden={cards}>
      <div className="pad">
        {guide && <svg viewBox="0 0 600 350" aria-hidden>
          <text x="300" y="175" dominantBaseline="central" textAnchor="middle" fontSize="380" fontWeight="800"
            fill="none" stroke="#789fbe" strokeWidth="4" strokeDasharray="10 10">{math.total}</text>
        </svg>}
        <canvas ref={canvas} width="600" height="350" aria-label="Tulis angka dengan jari atau pena"
          onPointerDown={e => draw(e, true)} onPointerMove={e => draw(e)}
          onLostPointerCapture={() => { pointer.current = null }}/>
      </div>
      <div className="options">
        <button aria-pressed={guide} onClick={() => setGuide(!guide)}><ScanLine/>Garis bantu</button>
        <button onClick={() => {
          canvas.current!.getContext('2d')!.clearRect(0, 0, 600, 350)
          setInk(false)
        }}><Eraser/>Hapus</button>
        <button className="primary" disabled={!ink} onClick={() => {
          setWritten(canvas.current!.toDataURL())
          setCards(true)
          say('whatNumber')
        }}><Check/>Lanjut</button>
      </div>
    </div>
    {written && <p className="written"><img src={written} alt="Tulisanmu"/>Pilih angka yang kamu tulis.</p>}
    {cards && <div className="cards">{sequence(11).map(n =>
      <button key={n} onClick={() => {
        patch({ answer: { card: n, ink: written } })
        setModal(null)
        say(n)
      }}>{n}</button>)}</div>}
  </>
}
