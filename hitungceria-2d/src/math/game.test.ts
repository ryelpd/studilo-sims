import { describe, expect, it } from 'vitest'
import {
  countOne, equation, fillTray, initialGame, moveStory, newStory, resizeGame,
  sequence, takeOne, tellStory, words, type Game, type Limit, type Scene,
} from './game'

describe('Benda konkret', () => {
  it('menghitung sekali per benda dalam urutan sentuhan', () => {
    let game = initialGame()
    for (const i of [3, 1, 3, 0, 7, -1]) game = countOne(game, i)
    expect(game.counted).toEqual([3, 1, 0])
    expect(equation(game).total).toBe(3)
  })

  it('mengenali semua angka, termasuk nol, belasan, dan dua puluh', () => {
    expect(new Set(sequence(21).map(words)).size).toBe(21)
    expect([0, 11, 19, 20].map(words)).toEqual(['nol', 'sebelas', 'sembilan belas', 'dua puluh'])
  })

  it.each([10, 20] as Limit[])('membatasi dua baki sampai %i, termasuk setelah digabung', limit => {
    for (let a = 0; a <= limit; a++) {
      const game = { ...initialGame('add', limit), blue: a, yellow: limit - a, combined: true }
      for (const tray of ['blue', 'yellow'] as const) {
        expect(fillTray(game, tray, 1)).toBe(game)
        const after = fillTray(game, tray, -1)
        expect(after[tray]).toBe(Math.max(0, game[tray] - 1))
      }
      const counted = sequence(limit).reduce(countOne, game as Game)
      expect(counted.counted.length).toBe(limit)
      expect(equation(counted).total).toBe(limit)
    }
  })

  it('boleh mengambil terlalu banyak, mengembalikan, dan mencapai nol', () => {
    const start = { ...initialGame('sub', 20), target: 9 }
    const taken = sequence(7).reduce(takeOne, start as Game)
    expect(equation(taken).total).toBe(8)
    expect(equation(takeOne(taken, 3))).toMatchObject({ a: 15, b: 6, total: 9 })
    const empty = sequence(15).reduce(takeOne, start as Game)
    expect(equation(empty).total).toBe(0)
    expect(takeOne(empty, 15)).toBe(empty)
    expect(equation(takeOne(empty, 5)).total).toBe(1)
  })

  it('mempertahankan hitungan yang masih muat saat rentang berganti', () => {
    const game = countOne(initialGame(), 0)
    expect(resizeGame(game, 20).counted).toEqual([0])
    const large = { ...initialGame('add', 20, 'balok'), blue: 8, yellow: 5 }
    const small = resizeGame(large, 10)
    expect(small.theme).toBe('balok')
    expect(equation(small).total).toBeLessThanOrEqual(10)
  })
})

describe('Main cerita', () => {
  it.each(['bus', 'kolam', 'warung'] as Scene[])('menyusun dua aksi berurutan di %s', scene => {
    let s = newStory(scene)
    for (let i = 0; i < 25; i++) s = moveStory(s, 1, 10)
    expect(s.first).toBe(10)
    s = { ...s, started: true }
    for (let i = 0; i < 4; i++) s = moveStory(s, -1, 10)
    expect(tellStory(s)).toMatchObject({ total: 6, sign: '−', count: 4 })
    s = moveStory(s, 1, 10)
    expect(s.first).toBe(6)
    expect(tellStory(s)).toMatchObject({ total: 7, sign: '+', count: 1 })
    for (let i = 0; i < 12; i++) s = moveStory(s, -1, 10)
    expect(tellStory(s).total).toBe(0)
  })
  it('memakai tema makanan yang sama pada teks dan audio', () => {
    const story = tellStory({ ...newStory('warung'), started: true, food: 'donat', change: -3 })
    expect(story.lines[1]).toBe('Lalu 3 donat diberikan kepada teman.')
    expect(story.speech).toContain('beri')
    expect(story.speech.at(-1)).toBe('donat')
  })
})
