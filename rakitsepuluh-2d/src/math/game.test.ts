import { describe, expect, it } from 'vitest'
import {
  changeGroup, changePan, equation, initialGame, moveStory, newStory, scenes, sequence, switchSign,
  tellStory, tilt, valid, value, type Pan, type Scene, type Story,
} from './game'

describe('Taman tambah', () => {
  it('mempertahankan hasil saat dua keranjang ditukar dan membatasi total', () => {
    for (const a of sequence(11)) for (const b of sequence(11-a)) {
      const g = { ...initialGame(), a, b }
      expect(equation({ ...g, flipped: true })).toEqual({ a: b, b: a, total: a+b, sign: '+' })
      for (const key of ['a','b'] as const) {
        expect(equation(changeGroup(g,key,1)).total).toBe(Math.min(10,a+b+1))
        expect(changeGroup(g,key,-1)[key]).toBe(Math.max(0,g[key]-1))
      }
    }
  })
  it('mencapai semua pasangan dari 0 + n sampai n + 0 tanpa mengubah jumlah', () => {
    for (let a = 1; a <= 10; a++) {
      let g = { ...initialGame('tree'), a, b: 0 }
      for (let left = 0; left <= a; left++) {
        expect(equation(g)).toEqual({ a: left, b: a-left, total: a, sign: '+' })
        g = changeGroup(g,'b',1)
      }
      expect(g.b).toBe(a)
      expect(changeGroup(g,'a',-1).b).toBe(Math.max(1,a-1))
    }
  })
  it.each(['forward','back'] as const)('katak tidak melewati ujung lintasan dalam mode %s', mode => {
    let g = initialGame(mode)
    for (let i=0; i<12; i++) {
      g = changeGroup(g,'b',1)
      expect(equation(g).total).toBe(mode === 'forward' ? Math.min(10,6+i) : Math.max(0,7-i))
    }
    expect(changeGroup(g,'a',-1).b).toBe(0)
  })
})

describe('Timbang', () => {
  it('miring ke sisi yang lebih banyak dan mendatar hanya saat sama', () => {
    for (const l of sequence(11)) for (const r of sequence(11)) {
      expect(tilt(l,r) === 0).toBe(l === r)
      expect(Math.sign(tilt(l,r))).toBe(Math.sign(r-l))
      expect(Math.abs(tilt(l,r))).toBeLessThanOrEqual(10)
    }
  })
  it('mendukung 3 + 4 = 7, 8 = 5 + 3, 4 + 2 = 5 + 1, dan 9 − 3 = 6', () => {
    const first = initialGame('standard')
    expect(value(first.left)).toBe(value(first.right))
    const reverse = initialGame('reverse')
    expect(value(reverse.left)).toBe(value(changePan(reverse.right,'b',1)))
    const both = initialGame('both')
    expect(value(both.left)).toBe(value(both.right))
    expect(value({ a: 9,b: 3,sign: '−' })).toBe(value(both.right))
  })
  it('tetap di rentang 0–10 setelah mengubah bilangan atau operasi', () => {
    for (const a of sequence(11)) for (const b of sequence(11)) for (const sign of ['+','−'] as const) {
      const pan: Pan = { a,b,sign }
      if (!valid(value(pan))) continue
      expect(valid(value(switchSign(pan)))).toBe(true)
      for (const field of ['a','b'] as const) for (const step of [-1,1]) {
        const next = changePan(pan,field,step)
        expect(valid(value(next)) && valid(next.a) && valid(next.b)).toBe(true)
      }
    }
  })
})

describe('Ambil dan selisih', () => {
  it('menunjukkan 6 − 0, 6 − 6 dan penjumlahan kebalikannya', () => {
    const g = { ...initialGame('take'), a: 6 }
    for (let i=0;i<=6;i++) {
      g.taken = sequence(i)
      expect(equation(g).total).toBe(6-i)
      expect(equation({ ...g, inverse: true })).toEqual({ a: 6-i,b: i,sign: '+',total: 6 })
    }
  })
  it('selisih tidak bergantung pada urutan baris', () => {
    for (const a of sequence(11)) for (const b of sequence(11)) {
      const g = { ...initialGame('compare'), a,b }
      expect(equation(g).total).toBe(Math.abs(a-b))
      expect(equation({ ...g, inverse: true }).total).toBe(Math.max(a,b))
    }
  })
})

describe('Cerita', () => {
  it.each(Object.keys(scenes) as Scene[])('cerita %s memisahkan soal, peragaan, dan hasil yang diceritakan', scene => {
    for (const subtract of [true,false]) {
      let story: Story = { ...newStory(scene, false, subtract), action: subtract ? '−' : '+', step: 2 }
      const problem = tellStory(story,true)
      expect(problem.speech.at(-1)).toBe('ask')
      for (let i=0;i<problem.count;i++) story = moveStory(story,1)
      const result = tellStory({ ...story,step:3 })
      expect(result.total).toBe(problem.total)
      expect(result.lines.slice(0,2)).toEqual(problem.lines.slice(0,2))
      expect(result.speech.slice(-2)).toEqual([problem.total,scene])
      expect(moveStory(story,-1).change).toBe(problem.count-1)
    }
  })
  it('cerita bebas tidak bisa bernilai negatif atau melebihi 10', () => {
    for (const action of ['+','−'] as const) {
      let story:Story = { ...newStory('park',true), action, step: 2 }
      for (let i=0;i<20;i++) story = moveStory(story,1)
      expect(tellStory(story).total).toBe(action === '+' ? 10 : 0)
    }
  })
})
