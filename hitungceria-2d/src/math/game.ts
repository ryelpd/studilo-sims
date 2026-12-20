import voice from './voice.json'

export const themes = ['apel', 'donat', 'ayam', 'kelereng', 'balok'] as const
export type Theme = typeof themes[number]
export type Module = 'count' | 'add' | 'sub' | 'story'
export type Scene = 'bus' | 'warung' | 'kolam'
export type Limit = 10 | 20
export type Answer = { card: number } | { ink: string } | null
export const scenes = {
  bus: { title: 'Bus Sekolah', image: 'scene_bus_sekolah', add: 'Naik', sub: 'Turun', noun: 'anak', place: 'diBus', plus: 'naik', minus: 'turun' },
  warung: { title: 'Warung', image: 'scene_warung_buah', add: 'Beli', sub: 'Bagikan', noun: 'apel', place: 'diKeranjang', plus: 'beli', minus: 'beri' },
  kolam: { title: 'Kolam Bebek', image: 'scene_kolam_bebek', add: 'Datang', sub: 'Pergi', noun: 'bebek', place: 'diKolam', plus: 'datang', minus: 'pergi' },
} as const

export const art = (name: string) => import.meta.env.BASE_URL + 'art/' + name + '.webp'
export const words = (n: number) => voice[String(n) as keyof typeof voice]
export const sequence = (n: number) => Array.from({ length: n }, (_, i) => i)

export type Story = {
  scene: Scene
  food: 'apel' | 'donat'
  first: number
  change: number
  started: boolean
}
export function newStory(scene: Scene = 'bus'): Story {
  return { scene, first: 4, change: 0, started: false, food: 'apel' }
}

export function moveStory(story: Story, step: 1 | -1, limit: Limit): Story {
  const total = story.first + story.change
  if (total + step < 0 || total + step > limit) return story
  if (!story.started) return { ...story, first: total + step }
  // A new action starts a new sentence from the previous result.
  if (step * story.change < 0) return { ...story, first: total, change: step }
  return { ...story, change: story.change + step }
}

export function tellStory(story: Story) {
  const { scene, first, change, food } = story
  const { plus, minus, place, noun } = scenes[scene]
  const action = change < 0 ? minus : plus
  const count = Math.abs(change)
  const item = scene === 'warung' ? food : noun
  const where = scene === 'warung' ? food + ' ' + voice[place] : voice[place]
  const what = scene === 'warung' ? food + ' ' + voice[action] : voice[action]
  const sound = scene === 'warung' ? [food] : []
  const total = first + change
  return {
    item, total, count, sign: change < 0 ? '−' : '+',
    lines: [`Mula-mula ada ${first} ${where}`, `Lalu ${count} ${what}`, `Sekarang ada ${total} ${item}.`],
    speech: ['begin', first, ...sound, place, 'then', count, ...sound, action, 'now', total, item] as const,
  }
}

export interface Game {
  module: Module
  theme: Theme
  limit: Limit
  amount: number
  framed: boolean
  counted: number[]
  blue: number
  yellow: number
  combined: boolean
  taken: number[]
  target: number | null
  story: Story
  answer: Answer
}

export function initialGame(module: Module = 'count', limit: Limit = 10, theme: Theme = 'apel'): Game {
  return {
    module, limit, theme, amount: module === 'sub' ? (limit === 20 ? 15 : 8) : 7,
    counted: [], framed: false, blue: 3, yellow: 2, combined: false,
    taken: [], target: null, story: newStory(), answer: null,
  }
}

export function equation(g: Game) {
  if (g.module === 'story') {
    const { total, count, sign } = tellStory(g.story)
    return { a: g.story.first, b: count, sign, total }
  }
  if (g.module === 'sub') return { a: g.amount, b: g.taken.length, sign: '−', total: g.amount - g.taken.length }
  if (g.module === 'add') return { a: g.blue, b: g.yellow, sign: '+', total: g.blue + g.yellow }
  return { a: g.amount, b: 0, sign: '', total: g.counted.length }
}

export function resizeGame(g: Game, limit: Limit): Game {
  if (g.limit === limit) return g
  if (g.amount > limit || g.blue + g.yellow > limit || g.story.first > limit || g.story.first + g.story.change > limit) {
    return initialGame(g.module, limit, g.theme)
  }
  return { ...g, limit }
}

export function countOne(g: Game, id: number): Game {
  const n = g.module === 'add' ? g.blue + g.yellow : g.amount
  if (id < 0 || id >= n || g.counted.includes(id)) return g
  return { ...g, counted: [...g.counted, id] }
}

export function fillTray(g: Game, tray: 'blue' | 'yellow', step: 1 | -1): Game {
  if (g[tray] + step < 0 || g.blue + g.yellow + step > g.limit) return g
  return { ...g, [tray]: g[tray] + step, counted: [], combined: false, answer: null }
}

export function takeOne(g: Game, id: number): Game {
  if (id < 0 || id >= g.amount) return g
  const taken = g.taken.includes(id) ? g.taken.filter(i => i !== id) : [...g.taken, id]
  return { ...g, taken, answer: null }
}
