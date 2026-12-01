import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ItineraryImage, TripInfo } from '@/data/types'
import { currentLocale, t } from '@/i18n'
import { formatPrice } from './useConsult'

export const POSTER_WIDTH = 1080
export const POSTER_HEIGHT = 1800

const COVER_HEIGHT = 960
const TITLE_LINE = 88
const PAD = 84
const QR_SIZE = 248

const COLOR = {
  paper: '#faf7f2',
  ink: '#1b1a17',
  ink2: '#4a463f',
  ink3: '#6f695f',
  line: '#ded3c3',
  accent: '#ad412c',
}
const FONT_SERIF = '"Songti SC","Source Han Serif SC","Noto Serif SC","STSong",Georgia,serif'
const FONT_SANS = '-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",Arial,sans-serif'

export interface PosterInput {
  trip: TripInfo
  url: string
}

export { currentPageUrl, isLocalHost, tripPath, tripShareUrl } from './shareUrl'

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(t('poster.coverFailed', { src })))
    img.src = src
  })
}

function parseFocus(position?: string): [number, number] {
  const keyword: Record<string, number> = { left: 0, top: 0, center: .5, right: 1, bottom: 1 }
  const parts = (position ?? '').trim().split(/\s+/).filter(Boolean)
  const read = (part: string | undefined) => {
    if (!part) return .5
    if (part in keyword) return keyword[part]!
    const pct = /^(-?\d+(?:\.\d+)?)%$/.exec(part)
    return pct ? Math.min(1, Math.max(0, Number(pct[1]) / 100)) : .5
  }
  return [read(parts[0]), read(parts[1] ?? parts[0])]
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, cover: ItineraryImage | undefined, height: number) {
  if (!img) {
    const g = ctx.createLinearGradient(0, 0, POSTER_WIDTH, height)
    g.addColorStop(0, '#3a2a22')
    g.addColorStop(1, COLOR.accent)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, POSTER_WIDTH, height)
    return
  }
  const [fx, fy] = parseFocus(cover?.position)
  const scale = Math.max(POSTER_WIDTH / img.naturalWidth, height / img.naturalHeight)
  const sw = POSTER_WIDTH / scale
  const sh = height / scale
  const sx = (img.naturalWidth - sw) * fx
  const sy = (img.naturalHeight - sh) * fy
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, POSTER_WIDTH, height)
  const fade = ctx.createLinearGradient(0, height - 260, 0, height)
  fade.addColorStop(0, 'rgba(27,26,23,0)')
  fade.addColorStop(1, 'rgba(27,26,23,.35)')
  ctx.fillStyle = fade
  ctx.fillRect(0, height - 260, POSTER_WIDTH, 260)
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const lines: string[] = []
  let line = ''
  for (const ch of Array.from(text)) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else {
      line += ch
    }
  }
  if (line) lines.push(line)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]!
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last}…`
  return kept
}

async function drawQr(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number) {
  const { encode } = await import('uqr')
  const qr = encode(url, { ecc: 'M', border: 0 })
  const quiet = 16
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - quiet, y - quiet, size + quiet * 2, size + quiet * 2)
  const cell = size / qr.size
  ctx.fillStyle = COLOR.ink
  qr.data.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) ctx.fillRect(x + c * cell, y + r * cell, cell + .5, cell + .5)
  }))
}

export async function drawTripPoster({ trip, url }: PosterInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = POSTER_WIDTH
  canvas.height = POSTER_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('poster.noCanvas'))

  const [img] = await Promise.all([
    trip.cover ? loadImage(trip.cover.src).catch(() => null) : Promise.resolve(null),
    document.fonts?.ready.catch(() => undefined),
  ])

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.font = `600 68px ${FONT_SERIF}`
  const titleLines = wrapText(ctx, trip.title, POSTER_WIDTH - PAD * 2, 2)
  const coverHeight = COVER_HEIGHT - (titleLines.length - 1) * TITLE_LINE

  ctx.fillStyle = COLOR.paper
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT)
  drawCover(ctx, img, trip.cover, coverHeight)

  let y = coverHeight + 104

  ctx.fillStyle = COLOR.accent
  ctx.font = `600 30px ${FONT_SANS}`
  ctx.letterSpacing = '12px'
  ctx.fillText('TRIP', PAD, y)
  ctx.letterSpacing = '0px'
  ctx.fillRect(PAD + ctx.measureText('TRIP').width + 70, y - 11, 72, 3)

  y += 96
  ctx.fillStyle = COLOR.ink
  ctx.font = `600 68px ${FONT_SERIF}`
  titleLines.forEach((line, i) => ctx.fillText(line, PAD, y + i * TITLE_LINE))
  y += (titleLines.length - 1) * TITLE_LINE

  y += 112
  ctx.fillStyle = COLOR.accent
  ctx.font = `600 64px ${FONT_SERIF}`
  const priceText = formatPrice(trip.price)
  ctx.fillText(priceText, PAD, y)
  const priceW = ctx.measureText(priceText).width
  ctx.fillStyle = COLOR.ink3
  ctx.font = `400 28px ${FONT_SANS}`
  ctx.fillText(trip.price > 0 ? t('common.perPerson') : t('price.hint'), PAD + priceW + 16, y)

  y += 64
  ctx.fillStyle = COLOR.ink2
  ctx.font = `400 32px ${FONT_SANS}`
  const meta = wrapText(ctx, `${t('common.daysNights', { days: trip.days, nights: trip.nights })} · ${trip.start} → ${trip.end}`, POSTER_WIDTH - PAD * 2, 1)[0] ?? ''
  ctx.fillText(meta, PAD, y)

  const qrY = POSTER_HEIGHT - PAD - QR_SIZE - 16
  ctx.fillStyle = COLOR.line
  ctx.fillRect(PAD, qrY - 64, POSTER_WIDTH - PAD * 2, 2)

  const qrX = POSTER_WIDTH - PAD - QR_SIZE - 16
  await drawQr(ctx, url, qrX, qrY, QR_SIZE)

  ctx.fillStyle = COLOR.ink
  ctx.font = `600 40px ${FONT_SERIF}`
  ctx.fillText(t('poster.scan'), PAD, qrY + 92)
  ctx.fillStyle = COLOR.ink3
  ctx.font = `400 26px ${FONT_SANS}`
  ctx.fillText(t('poster.sections'), PAD, qrY + 148)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error(t('poster.exportFailed')))), 'image/jpeg', .9)
  })
}

export const QR_IMAGE_WIDTH = 960
export const QR_IMAGE_HEIGHT = 960
const QR_IMAGE_SIZE = 768

export async function drawTripQr({ url }: PosterInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = QR_IMAGE_WIDTH
  canvas.height = QR_IMAGE_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('poster.noCanvas'))
  await document.fonts?.ready.catch(() => undefined)

  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, QR_IMAGE_WIDTH, QR_IMAGE_HEIGHT)
  const x = (QR_IMAGE_WIDTH - QR_IMAGE_SIZE) / 2
  await drawQr(ctx, url, x, (QR_IMAGE_HEIGHT - QR_IMAGE_SIZE) / 2, QR_IMAGE_SIZE)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error(t('qr.exportFailed')))), 'image/png')
  })
}

export type PosterStatus = 'idle' | 'loading' | 'ready' | 'error'

export function usePoster(draw: (input: PosterInput) => Promise<Blob> = drawTripPoster) {
  const [status, setStatus] = useState<PosterStatus>('idle')
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')

  const imageUrlRef = useRef('')
  const statusRef = useRef<PosterStatus>('idle')
  const cacheKeyRef = useRef('')
  const seqRef = useRef(0)
  const drawRef = useRef(draw)
  useLayoutEffect(() => {
    drawRef.current = draw
  })

  const revoke = useCallback(() => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current)
    imageUrlRef.current = ''
    setImageUrl('')
    cacheKeyRef.current = ''
  }, [])

  const generate = useCallback(async (input: PosterInput) => {
    const key = `${input.trip.slug}|${input.url}|${currentLocale.value}`
    if (key === cacheKeyRef.current && statusRef.current === 'ready') return
    const current = ++seqRef.current
    statusRef.current = 'loading'
    setStatus('loading')
    setError('')
    try {
      const blob = await drawRef.current(input)
      if (current !== seqRef.current) return
      revoke()
      const nextUrl = URL.createObjectURL(blob)
      imageUrlRef.current = nextUrl
      setImageUrl(nextUrl)
      cacheKeyRef.current = key
      statusRef.current = 'ready'
      setStatus('ready')
    } catch (err) {
      if (current !== seqRef.current) return
      setError(err instanceof Error ? err.message : String(err))
      statusRef.current = 'error'
      setStatus('error')
    }
  }, [revoke])

  useEffect(() => revoke, [revoke])

  return { status, imageUrl, error, generate, revoke }
}
