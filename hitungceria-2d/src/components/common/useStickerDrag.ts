import { useRef, type PointerEvent } from 'react'

// Tap and drag share one action. Pointer capture keeps a touch drag alive
// even when it leaves the visible bounds of the source tray.
export function useStickerDrag(selector: string | undefined, onDrop: (target: Element) => void, onTap: () => void) {
  const origin = useRef<{ x: number, y: number } | null>(null)
  const moved = useRef(false)
  function end(e: PointerEvent<HTMLButtonElement>) {
    origin.current = null
    e.currentTarget.classList.remove('dragging')
    e.currentTarget.style.translate = ''
  }
  return {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      moved.current = false
      if (!selector || !e.isPrimary || e.button !== 0) return
      origin.current = { x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      if (!origin.current || !e.isPrimary) return
      const dx = e.clientX - origin.current.x
      const dy = e.clientY - origin.current.y
      if (Math.hypot(dx, dy) < 8 && !moved.current) return
      moved.current = true
      e.currentTarget.classList.add('dragging')
      e.currentTarget.style.translate = `${dx}px ${dy}px`
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      if (!origin.current || !e.isPrimary) return
      const hit = moved.current && selector && document.elementFromPoint(e.clientX, e.clientY)?.closest(selector)
      end(e)
      if (hit) onDrop(hit)
    },
    onPointerCancel: end,
    onClick(e: { detail: number }) {
      if (!moved.current || !e.detail) onTap()
    },
  }
}
