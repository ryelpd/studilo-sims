import voice from './voice.json'

export const art = (name: string) => import.meta.env.BASE_URL + 'art/' + name + '.webp'
export const words = (n: number) => voice[String(n) as keyof typeof voice]
export const sequence = (n: number) => Array.from({ length: n }, (_, i) => i)
export const themes = ['stroberi', 'apel', 'donat', 'bintang', 'balok', 'balon'] as const
export type Theme = typeof themes[number]
export const modes = {
  add: ['join', 'tree', 'forward'],
  scale: ['standard', 'reverse', 'both'],
  sub: ['take', 'back', 'compare'],
  story: ['story'],
} as const
export type Module = keyof typeof modes
export type Mode = typeof modes[Module][number]
export type Operator = '+' | '−'
export type Answer = { card: number, ink?: string } | null
export type Clip = keyof typeof voice | number
export const moduleOf = (mode: Mode): Module => {
  switch (mode) {
    case 'standard': case 'reverse': case 'both': return 'scale'
    case 'take': case 'back': case 'compare': return 'sub'
    case 'story': return 'story'
    default: return 'add'
  }
}

export interface Pan { a: number, b: number, sign: Operator | null }
export const value = ({ a, b, sign }: Pan) => sign === '+' ? a + b : sign === '−' ? a - b : a
export const tilt = (left: number, right: number) => Math.sign(right - left) * Math.min(10, Math.abs(right - left) * 3)
export const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 10
export const expression = (pan: Pan) => pan.sign ? `${pan.a} ${pan.sign} ${pan.b}` : String(pan.a)
export const speakPan = (pan: Pan): Clip[] => pan.sign ? [pan.a, pan.sign === '+' ? 'plus' : 'minus', pan.b] : [pan.a]

export function changePan(pan: Pan, field: 'a' | 'b', step: number) {
  const next = { ...pan, [field]: pan[field] + step }
  return valid(next[field]) && valid(value(next)) && (pan.sign || field === 'a') ? next : pan
}

export function switchSign(pan: Pan): Pan {
  const sign = pan.sign === '+' ? '−' : '+'
  const b = Math.min(pan.b, sign === '+' ? 10 - pan.a : pan.a)
  return { a: pan.a, b, sign }
}

export const scenes = {
  bird: { title: 'Dahan', image: 'scene_dahan_burung', item: 'pipit', first: 5, plus: 3, minus: 2, area: [12, 19, 76, 46] },
  food: { title: 'Bekal', image: 'scene_meja_bekal', item: 'donat', first: 6, plus: 2, minus: 3, area: [23, 33, 53, 53] },
  park: { title: 'Taman', image: 'scene_taman_ayunan', item: 'anak0', first: 4, plus: 4, minus: 1, area: [19, 39, 62, 52] },
  toy: { title: 'Mainan', image: 'scene_rak_mainan', item: 'mobil', first: 7, plus: 3, minus: 4, area: [8, 25, 84, 64] },
} as const
export type Scene = keyof typeof scenes
export interface Story {
  scene: Scene
  first: number
  custom: boolean
  subtract: boolean
  step: 1 | 2 | 3
  action: Operator | null
  change: number
}
export const newStory = (scene: Scene = 'bird', custom = false, subtract = false): Story => ({
  scene, first: scenes[scene].first, custom, subtract, step: 1, action: null, change: 0,
})
export const storyItem = (scene: Scene, i: number) => scene === 'park' ? 'anak' + (i % 4) : scenes[scene].item

export function tellStory(story: Story, question = false) {
  const { scene, first, subtract, custom, step } = story
  const prompt = question && !custom
  const sign = prompt ? (subtract ? '−' : '+') : story.action ?? '+'
  const count = prompt ? scenes[scene][subtract ? 'minus' : 'plus'] : story.change
  const total = value({ a: first, sign, b: count })
  const start = `${scene}Start` as const
  const action = sign === '+' ? `${scene}Add` as const : `${scene}Sub` as const
  const lines = [`Mula-mula ada ${first} ${voice[start]}`]
  const speech: Clip[] = ['begin', first, start]
  if (prompt || story.action) {
    lines.push(`Lalu ${count} ${voice[action]}`)
    speech.push('then', count, action)
  }
  if (prompt) {
    lines.push(voice.ask)
    speech.push('ask')
  } else if (step === 3 || story.action) {
    lines.push(`Sekarang ada ${total} ${voice[scene]}.`)
    speech.push('now', total, scene)
  } else speech.push(step === 1 ? 'create' : 'act')
  return { lines, speech, count, total, sign }
}

export function moveStory(story: Story, step: 1 | -1): Story {
  const next = { ...story, change: story.change + step }
  if (!story.action || !valid(next.change) || !valid(tellStory(next).total)) return story
  return next
}

export interface Game {
  mode: Mode
  theme: Theme
  a: number
  b: number
  combined: boolean
  flipped: boolean
  taken: number[]
  inverse: boolean
  left: Pan
  right: Pan
  story: Story
  answer: Answer
}

export function initialGame(mode: Mode = 'join', theme: Theme = 'stroberi'): Game {
  const [a, b] = ({
    join: [4, 3], tree: [10, 6], forward: [5, 0], back: [8, 0],
    take: [9, 0], compare: [8, 5], standard: [0, 0], reverse: [0, 0], both: [0, 0], story: [0, 0],
  })[mode]
  return {
    mode, theme, a, b, combined: false, flipped: false, taken: [], inverse: false, answer: null,
    left: mode === 'reverse' ? { a: 8, b: 0, sign: null } :
      mode === 'both' ? { a: 4, b: 2, sign: '+' } : { a: 3, b: 4, sign: '+' },
    right: mode === 'standard' ? { a: 7, b: 0, sign: null } :
      mode === 'reverse' ? { a: 5, b: 2, sign: '+' } : { a: 5, b: 1, sign: '+' },
    story: newStory(),
  }
}

export function equation(g: Game) {
  let { a, b } = g
  let sign: Operator = '+'
  switch (g.mode) {
    case 'join':
      if (g.flipped) [a, b] = [b, a]
      break
    case 'tree':
      a = g.b
      b = g.a - a
      break
    case 'take':
      b = g.taken.length
      sign = '−'
      break
    case 'back': sign = '−'; break
    case 'compare':
      a = Math.max(g.a, g.b)
      b = Math.min(g.a, g.b)
      sign = '−'
      break
    case 'story':
      a = g.story.first
      b = g.story.change
      sign = g.story.action ?? '+'
      break
    case 'standard': case 'reverse': case 'both': {
      const pan = g.left.sign ? g.left : g.right
      return { ...pan, sign: pan.sign!, total: value(pan) }
    }
  }
  if (sign === '−' && g.inverse) {
    a -= b
    sign = '+'
  }
  return { a, b, sign, total: value({ a, b, sign }) }
}

export function changeGroup(g: Game, field: 'a' | 'b', step: number): Game {
  const next = { ...g, [field]: g[field] + step, answer: null }
  if (!valid(next[field])) return g
  if (g.mode === 'tree') {
    if (!next.a || (field === 'b' && next.b > next.a)) return g
    next.b = Math.min(next.a, next.b)
  }
  if (g.mode === 'take') {
    if (!next.a) return g
    next.taken = []
  }
  if ((g.mode === 'forward' || g.mode === 'back') && field === 'a') next.b = 0
  if (g.mode === 'back' && next.a < next.b) return g
  if ((g.mode === 'join' || g.mode === 'forward') && next.a + next.b > 10) return g
  return next
}
