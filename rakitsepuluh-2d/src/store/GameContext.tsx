import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import {
  changeGroup, equation, initialGame, moduleOf, speakPan, tellStory, value,
  type Clip, type Game, type Mode, type Theme,
} from '../math/game'
import { play, sound, stopSound } from './audio'

function direction(g: Game): Clip[] {
  if (g.mode === 'story') {
    if (g.story.step === 1) return tellStory(g.story, true).speech
    return [g.story.step === 2 ? 'act' : 'write']
  }
  if (g.inverse) return ['return']
  if (g.combined) return ['joined']
  return [g.mode]
}

function useGameState() {
  const [g, setGame] = useState(() => initialGame())
  const [muted, setMuted] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [modal, setModal] = useState<'write' | 'save' | null>(null)
  const [notice, setNotice] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const math = equation(g)
  const module = moduleOf(g.mode)
  const balanced = value(g.left) === value(g.right)
  const say = (...clips: Clip[]) => { if (!muted) play(...clips) }
  function replay(...clips: Clip[]) {
    setMuted(false)
    play(...clips)
  }
  const patch = (change: Partial<Game>) => setGame(prev => ({ ...prev, ...change }))
  const instruct = () => {
    if (g.combined) replay('swap', math.a, 'plus', math.b, 'equals', math.total)
    else replay(...direction(g))
  }
  function notify(text: string, ...clips: Clip[]) {
    clearTimeout(timer.current)
    setNotice(text)
    say(...clips)
    timer.current = window.setTimeout(() => setNotice(''), 1800)
  }
  function boundary(full: boolean) {
    if (full) notify('Sudah penuh, 10 benda!', 'full', 10)
    else notify('Habis! Sisanya nol.', 'empty')
  }
  function reset(mode: Mode = g.mode) {
    const defaultTheme = mode === 'compare' ? 'balon' : mode === 'standard' ? 'apel' : mode === 'reverse' ? 'balok' : g.theme
    const next = initialGame(mode, mode === g.mode ? g.theme : defaultTheme)
    if (mode === 'story' && mode === g.mode) {
      next.story = { ...g.story, change: 0, step: 1, action: null }
    }
    setGame(next)
    setNotice('')
    say(...direction(next))
  }
  function adjust(field: 'a' | 'b', step: number, theme?: Theme) {
    const next = changeGroup(g, field, step)
    if (g === next) {
      if (g.mode === 'tree' && field === 'b') return say(g.a)
      if (g.mode === 'back' && field === 'a') return say(g.a)
      return boundary(step > 0 && g.mode !== 'back')
    }
    if (theme) next.theme = theme
    setGame(next)
    const jump = (g.mode === 'forward' || g.mode === 'back') && field === 'b'
    if (!muted) sound(jump ? 'jump' : 'pop')
    if (jump) say(next.a + (g.mode === 'back' ? -next.b : next.b))
    else if (g.mode === 'tree') say(next.a, 'equals', next.b, 'plus', next.a - next.b)
    else say(next[field])
  }
  function toggleMute() {
    if (muted) play(...direction(g))
    else stopSound()
    setMuted(!muted)
  }
  function checkBalance() {
    replay('left', ...speakPan(g.left), ...(balanced ? ['equals' as const] : ['right' as const]),
      ...speakPan(g.right), balanced ? 'level' : 'uneven')
    if (balanced) sound('bell')
  }
  function write() {
    setModal('write')
    say('trace')
  }
  return { g, module, math, patch, adjust, say, replay, notify, boundary, reset, instruct, write, balanced, checkBalance,
    muted, toggleMute, hidden, setHidden, modal, setModal, notice }
}
const GameContext = createContext<ReturnType<typeof useGameState> | null>(null)
export function GameProvider({ children }: { children: ReactNode }) {
  return <GameContext.Provider value={useGameState()}>{children}</GameContext.Provider>
}
export function useGame() {
  const game = useContext(GameContext)
  if (!game) throw new Error('GameProvider belum tersedia')
  return game
}
