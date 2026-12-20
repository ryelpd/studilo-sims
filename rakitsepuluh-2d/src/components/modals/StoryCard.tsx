import { useEffect, useState } from 'react'
import { FileDown, ImageDown, Save } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { renderCard, download } from './exportCard'

const key = 'rakitsepuluh.story.v1'

export function StoryCard() {
  const { g, notify } = useGame()
  const [image, setImage] = useState('')
  const [saved, setSaved] = useState('')
  const [previous, setPrevious] = useState(false)
  const [error, setError] = useState('')
  const current = previous ? saved : image
  useEffect(() => {
    renderCard(g).then(setImage).catch(() => setError('Kartu belum dapat dibuat. Coba lagi.'))
    try { setSaved(localStorage.getItem(key) || '') } catch { /* Downloads still work in private mode. */ }
  }, [g])
  function save() {
    try {
      localStorage.setItem(key, image)
      setSaved(image)
      setError('')
      notify('Kartu tersimpan di perangkat ini.')
    } catch { setError('Penyimpanan penuh. Unduh PNG atau PDF, ya.') }
  }
  async function exportImage(type: 'png' | 'pdf') {
    try { await download(current, type) } catch { setError('Unduhan belum berhasil. Coba lagi.') }
  }
  return <>
    <h2 id="dialog-title">Kartu Cerita Matematikaku</h2>
    {saved && saved !== image && <button className="previous" onClick={() => setPrevious(!previous)}>
      {previous ? 'Kembali ke cerita baru' : 'Lihat kartu tersimpan'}
    </button>}
    {current && <img className="preview" src={current} alt="Kartu bergambar beserta cerita dan kalimat matematika"/>}
    {error && <p role="alert">{error}</p>}
    <div className="options">
      <button disabled={!image || previous || saved === image} onClick={save}>
        <Save/>{saved === image || previous ? 'Tersimpan' : saved ? 'Ganti simpanan' : 'Simpan'}
      </button>
      <button className="primary" disabled={!current} onClick={() => exportImage('png')}><ImageDown/>PNG</button>
      <button className="primary" disabled={!current} onClick={() => exportImage('pdf')}><FileDown/>PDF</button>
    </div>
  </>
}
