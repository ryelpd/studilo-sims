import voice from '../math/voice.json'
import { words, type Clip } from '../math/game'

let player: HTMLAudioElement | undefined
let context: AudioContext | undefined
let playback = 0

export function stopSound() {
  playback++
  player?.pause()
  window.speechSynthesis?.cancel()
}

export function sound(effect: "jump" | "bell" | "pop") {
  if (!window.AudioContext) return
  context ??= new AudioContext()
  const ctx = context
  void ctx.resume().catch(() => {})
  const notes = effect === 'bell' ? [523, 659, 784] : effect === 'jump' ? [280] : [530]
  notes.forEach((pitch, i) => {
    const tone = ctx.createOscillator()
    const volume = ctx.createGain()
    const start = ctx.currentTime + i * 0.11
    tone.frequency.setValueAtTime(pitch, start)
    tone.frequency.exponentialRampToValueAtTime(pitch * (effect === 'jump' ? 3 : 1.45), start + (effect === 'jump' ? 0.18 : 0.085))
    volume.gain.setValueAtTime(0.07, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + (effect === 'jump' ? 0.22 : 0.14))
    tone.connect(volume).connect(ctx.destination)
    tone.start(start)
    tone.stop(start + (effect === 'jump' ? 0.22 : 0.14))
  })
}

export function play(...clips: Clip[]) {
  stopSound()
  if (!clips.length) return
  const current = playback
  if (clips[0] === 'level') sound('bell')
  const audio = player ??= new Audio()
  function next(index: number) {
    if (current !== playback || index >= clips.length) return
    const fallback = () => {
      if (current !== playback || !window.speechSynthesis) return
      const text = clips.slice(index).map(id => typeof id === 'number' ? words(id) : voice[id]).join(' ')
      const speech = new SpeechSynthesisUtterance(text)
      speech.lang = 'id-ID'
      speech.rate = 0.85
      window.speechSynthesis.speak(speech)
    }
    audio.src = import.meta.env.BASE_URL + 'audio/' + clips[index] + '.mp3'
    audio.onended = () => next(index + 1)
    audio.playbackRate = 0.94
    void audio.play().catch(fallback)
  }
  next(0)
}
