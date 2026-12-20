import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useGame } from '../../store/GameContext'
import { Tape } from '../common/PlayPieces'
import { WritingPad } from './WritingPad'
import { StoryCard } from './StoryCard'

export function Dialog() {
  const { modal, setModal } = useGame()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={() => setModal(null)}
    onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
    <section className="paper popup">
      <Tape color="yellow"/>
      <button className="dismiss" title="Tutup" onClick={() => setModal(null)}><X/></button>
      {modal === 'write' ? <WritingPad/> : <StoryCard/>}
    </section>
  </dialog>
}
