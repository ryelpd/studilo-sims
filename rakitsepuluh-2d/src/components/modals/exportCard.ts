import { art, scenes, sequence, tellStory, type Game } from '../../math/game'

async function load(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export async function renderCard({ story, answer }: Game) {
  const { lines, total, count, sign } = tellStory(story)
  const { scene } = story
  const canvas = document.createElement('canvas')
  canvas.width = 1440
  canvas.height = 900
  const paper = canvas.getContext('2d')!
  const frame = `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900">
    <rect width="1440" height="900" fill="#e4f6f9"/>
    <rect x="40" y="40" width="1360" height="820" rx="28" fill="#fffef8"/>
    <rect x="60" y="60" width="1320" height="780" rx="22" stroke="#74b9ac" stroke-width="4" stroke-dasharray="14 12" fill="none"/>
    <path d="M160 164H1280" stroke="#ffc856" stroke-width="7"/>
    <path d="M90 734H1350" stroke="#9ac2d6" stroke-width="2"/>
  </svg>`
  const [border, backdrop, mascot, stickers] = await Promise.all([
    load('data:image/svg+xml,' + encodeURIComponent(frame)), load(art(scenes[scene].image)), load(art('teman')),
    Promise.all((scene === 'park' ? ['anak0', 'anak1', 'anak2', 'anak3'] : [scenes[scene].item]).map(id => load(art(id)))),
  ])
  await document.fonts.ready
  paper.drawImage(border, 0, 0)
  paper.textAlign = 'center'
  paper.fillStyle = '#20443e'
  paper.font = '800 62px "Baloo 2 Variable", sans-serif'
  paper.fillText('Kartu Cerita Matematikaku', 720, 131)
  paper.drawImage(mascot, 100, 77, 90, 90)
  paper.drawImage(backdrop, 90, 245, 650, 370)
  const [left, top, width, height] = scenes[scene].area
  const x = 90 + left * 6.5, y = 245 + top * 3.7, w = width * 6.5, h = height * 3.7
  const cols = 5
  const size = Math.min(w / cols, h / 2)
  for (const i of sequence(total)) {
    const sx = x + (i % 5 + 0.5) * w / cols - size / 2
    const sy = y + (scene === 'bird' ? (i < 5 ? 1.5 : 0.5) : Math.floor(i / 5) + 0.5) * h / 2 - size / 2
    paper.drawImage(stickers[i % stickers.length], sx, sy, size, size)
  }
  paper.font = '800 36px "Nunito Variable", sans-serif'
  paper.textAlign = 'left'
  for (const [i, line] of lines.entries()) {
    paper.fillText(line, 775, 320 + 80 * i, 540)
  }
  paper.font = '800 78px "Baloo 2 Variable", sans-serif'
  paper.fillStyle = '#108462'
  paper.textAlign = 'right'
  paper.fillText(`${story.first} ${sign} ${count} =`, 1070, 640)
  paper.textAlign = 'left'
  if (answer?.ink && answer.card === total) paper.drawImage(await load(answer.ink), 1080, 551, 193, 113)
  else paper.fillText(String(total), 1100, 640)
  if (answer && answer.card !== total) {
    paper.fillStyle = '#456879'
    paper.font = '800 30px "Nunito Variable", sans-serif'
    paper.fillText('Angka pilihanku', 810, 698)
    if (answer.ink) paper.drawImage(await load(answer.ink), 1060, 651, 118, 69)
    else paper.fillText(String(answer.card), 1080, 698)
  }
  paper.font = '800 34px "Nunito Variable", sans-serif'
  paper.fillText('RakitSepuluh  •  ' + scenes[scene].title, 110, 800)
  paper.fillText('Nama  ______________________', 820, 800)
  return canvas.toDataURL('image/png')
}

export async function download(image: string, type: 'png' | 'pdf') {
  let url = image
  if (type === 'pdf') {
    const { PDFDocument } = await import('pdf-lib')
    const doc = await PDFDocument.create()
    const page = doc.addPage([842, 595])
    const png = await doc.embedPng(image)
    page.drawImage(png, { x: 21, y: 47.5, width: 800, height: 500 })
    url = URL.createObjectURL(new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' }))
  }
  const link = document.createElement('a')
  link.href = url
  link.download = 'Kartu-Cerita-Matematikaku.' + type
  link.click()
  if (type === 'pdf') setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
