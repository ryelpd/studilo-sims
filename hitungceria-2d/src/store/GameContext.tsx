import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { countOne, equation, initialGame, resizeGame, type Game, type Limit, type Module } from '../math/game'
import { play, stopSound, type Clip } from './audio'

function guidance(g: Game): Clip[] {
  switch (g.module) {
    case 'count': return [g.framed ? 'sort' : 'count']
    case 'add': return [g.combined ? 'combined' : 'add']
    case 'sub': return g.target === null ? ['sub'] : ['order', g.target, g.theme]
    case 'story': return [g.story.started ? 'next' : g.story.scene]
  }
}

function useGameState() {
  const [g, setGame] = useState(() => initialGame())
  const [muted, setMuted] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [modal, setModal] = useState<'write' | 'save' | null>(null)
  const [notice, setNotice] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const math = equation(g)
  const success = g.module === 'sub' && g.target === math.total
  const ready = (g.module === 'add' && g.combined) || g.module === 'sub' || (g.module === 'story' && g.story.started)
  const say = (...clips: Clip[]) => { if (!muted) play(...clips) }
  const patch = (change: Partial<Game>) => setGame(prev => ({ ...prev, ...change }))
  const instruct = () => success ? say('success') : say(...guidance(g))

  function notify(text: string, ...clips: Clip[]) {
    clearTimeout(timer.current)
    setNotice(text)
    say(...clips)
    timer.current = window.setTimeout(() => setNotice(''), 2100)
  }

  function boundary(full: boolean) {
    if (full) notify(`Sudah penuh, ${g.limit} benda!`, 'full', g.limit)
    else notify('Habis! Sisanya nol.', 'empty')
  }

  function reset(module: Module = g.module) {
    const game = initialGame(module, g.limit, g.theme)
    if (module === 'story' && module === g.module) {
      game.story.scene = g.story.scene
      game.story.food = g.story.food
    }
    setGame(game)
    setNotice('')
    say(...guidance(game))
  }

  function changeLimit(limit: Limit) {
    setGame(resizeGame(g, limit))
    say(limit === 10 ? 'range10' : 'range20')
  }

  function count(id: number) {
    const next = countOne(g, id)
    if (g === next) return say(g.counted.indexOf(id) + 1)
    setGame(next)
    say(next.counted.length)
  }

  function write() {
    setModal('write')
    say('trace')
  }

  function toggleMute(number?: number) {
    if (muted) play(...(number == null ? guidance(g) : [number]))
    else stopSound()
    setMuted(!muted)
  }

  return { g, math, success, ready, patch, count, say, notify, boundary, reset, changeLimit, instruct, write,
    muted, toggleMute, hidden, setHidden, modal, setModal, notice }
}

const GameContext = createContext<ReturnType<typeof useGameState> | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  return <GameContext.Provider value={useGameState()}>{children}</GameContext.Provider>
}

export function useGame() {
  const value = useContext(GameContext)
  if (!value) throw new Error('GameProvider belum tersedia')
  return value
}
