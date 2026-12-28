/* Images à partager (format story, 1080×1920), dessinées sur un canvas : le bilan, et une course. */
import type { ShareChart } from '#shared/utils/runchart'

/** Image du bilan. */
export interface RecapImageData {
  period: string
  km: string
  delta: string | null
  stats: { label: string; value: string }[]
  bars: { label: string; km: number }[]
  highlight?: string
}

/** Couleurs et polices du thème affiché, lisibles par un canvas. */
function themeReader() {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  const display = v('--font-display', 'system-ui').split(',')[0]!.trim()
  const body = v('--font-body', 'system-ui').split(',')[0]!.trim()
  return { v, display, body }
}

export async function renderRecapImage(d: RecapImageData): Promise<Blob> {
  const W = 1080
  const H = 1920
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const { v, display, body } = themeReader()
  const big = (s: number) => `700 ${s}px ${display}, system-ui, sans-serif`
  const text = (w: number, s: number) => `${w} ${s}px ${body}, system-ui, sans-serif`
  const ink = v('--ink', '#ffffff')
  const muted = v('--muted', '#aab2bb')

  try {
    await Promise.all([document.fonts.load(big(100)), document.fonts.load(text(500, 40)), document.fonts.load(text(600, 40))])
  } catch {
    /* polices système en secours */
  }

  g.fillStyle = v('--bg', '#0c0e11')
  g.fillRect(0, 0, W, H)

  const pad = 90
  g.fillStyle = ink
  g.font = text(600, 42)
  g.fillText('stravaXgarmin', pad, 150)
  g.fillStyle = muted
  g.font = text(500, 46)
  g.fillText(d.period, pad, 290)

  // Gros chiffre
  g.fillStyle = ink
  g.font = big(360)
  g.fillText(d.km, pad, 610)
  const kmWidth = g.measureText(d.km).width
  g.font = big(120)
  g.fillText('km', pad + kmWidth + 24, 610)
  if (d.delta) {
    g.font = text(600, 44)
    g.fillText(d.delta, pad, 700)
  }

  // Chiffres, deux par ligne
  const colW = (W - pad * 2) / 2
  d.stats.forEach((s, i) => {
    const x = pad + (i % 2) * colW
    const y = 870 + Math.floor(i / 2) * 200
    g.fillStyle = ink
    g.font = big(110)
    g.fillText(s.value, x, y)
    g.fillStyle = muted
    g.font = text(500, 38)
    g.fillText(s.label, x, y + 54)
  })

  // Une barre par jour ou par semaine
  const chartTop = 1250
  const chartH = 300
  const max = Math.max(...d.bars.map((b) => b.km), 1)
  const gap = 20
  const bw = (W - pad * 2 - gap * (d.bars.length - 1)) / d.bars.length
  d.bars.forEach((b, i) => {
    const x = pad + i * (bw + gap)
    const h = b.km ? Math.max((b.km / max) * chartH, 24) : 10
    g.fillStyle = b.km ? ink : v('--lane', '#1e2227')
    g.fillRect(x, chartTop + chartH - h, bw, h)
    g.fillStyle = muted
    g.font = text(500, 34)
    g.textAlign = 'center'
    g.fillText(b.label, x + bw / 2, chartTop + chartH + 54)
    g.textAlign = 'left'
  })

  if (d.highlight) {
    g.fillStyle = ink
    g.font = text(600, 46)
    wrap(g, d.highlight, pad, 1720, W - pad * 2, 60)
  }

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas vide'))), 'image/png'))
}

/**
 * Image 1080×1920 d'une course, aux couleurs du thème affiché : en haut le tracé (dehors) ou, sans tracé,
 * la séance en graphique (tapis, GPS absent), puis le titre et les chiffres. Le cadre du haut n'est jamais
 * vide : sans tracé ni graphique, il disparaît et le texte prend sa place.
 */
export interface RunImageData {
  title: string
  type: string
  /** Couleur du type de séance, sous forme « var(--type-long) » ou couleur CSS */
  typeColor: string
  date: string
  stats: { label: string; value: string; unit?: string }[]
  highlight?: string
  /** Points [lat, lng] du parcours (ou parcours de démo) ; vide sans tracé */
  points: [number, number][]
  /** Sans tracé : le graphique de la séance (règle : shareChart) ; null s'il n'y a rien à dessiner */
  chart?: ShareChart | null
}

export async function renderRunImage(d: RunImageData): Promise<Blob> {
  const W = 1080
  const H = 1920
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!

  const { v, display, body } = themeReader()
  const resolve = (color: string): string => {
    if (color.startsWith('var(--effort')) return resolve(d.typeColor)
    const m = color.match(/^var\((--[\w-]+)\)$/)
    return m ? v(m[1]!, '#4da3ff') : color
  }
  const bg = v('--bg', '#0b0d17')
  const ink = v('--ink', '#ffffff')
  const accent = v('--primary', '#ffffff')
  const muted = v('--muted', '#aab2bb')
  const typeColor = resolve(d.typeColor)
  const mono = body
  const radius = 12
  const font = (w: number, s: number, fam = display) => `${w} ${s}px ${fam}, system-ui, sans-serif`
  // Même couleur avec une transparence : le canvas la normalise, on en tire ses composantes
  const soft = (color: string, a: number) => {
    g.fillStyle = '#000'
    g.fillStyle = color
    const n = String(g.fillStyle)
    const hex = n.match(/^#([0-9a-f]{6})$/i)
    if (hex) {
      const i = Number.parseInt(hex[1]!, 16)
      return `rgba(${i >> 16}, ${(i >> 8) & 255}, ${i & 255}, ${a})`
    }
    const m = n.match(/rgba?\(([\d.]+), ?([\d.]+), ?([\d.]+)(?:, ?([\d.]+))?\)/)
    return m ? `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${Number(m[4] ?? 1) * a})` : color
  }

  try {
    await Promise.all([document.fonts.load(font(700, 100)), document.fonts.load(font(500, 40, body)), document.fonts.load(font(500, 26, mono))])
  } catch {
    /* polices système en secours */
  }

  g.fillStyle = bg
  g.fillRect(0, 0, W, H)

  const pad = 84
  g.fillStyle = ink
  g.font = font(700, 40)
  g.fillText('stravaXgarmin', pad, 130)

  // Cadre du haut : le tracé, sinon le graphique de la séance, sinon rien (pas de cadre vide)
  const box = { x: pad, y: 190, w: W - pad * 2, h: 760 }
  const inner = 90
  const pts = fitRoute(d.points, box.w - inner * 2, box.h - inner * 2).map(([x, y]) => [box.x + inner + x, box.y + inner + y] as [number, number])
  const chart = pts.length > 1 ? null : (d.chart ?? null)
  const framed = pts.length > 1 || Boolean(chart)

  if (framed) {
    g.save()
    roundRect(g, box.x, box.y, box.w, box.h, radius)
    g.fillStyle = soft(ink, 0.05)
    g.fill()
    if (pts.length > 1) {
      // Carte : quadrillage discret sous le tracé
      g.clip()
      g.strokeStyle = soft(ink, 0.07)
      g.lineWidth = 2
      for (let x = box.x; x < box.x + box.w; x += 76) {
        g.beginPath()
        g.moveTo(x, box.y)
        g.lineTo(x, box.y + box.h)
        g.stroke()
      }
      for (let y = box.y; y < box.y + box.h; y += 76) {
        g.beginPath()
        g.moveTo(box.x, y)
        g.lineTo(box.x + box.w, y)
        g.stroke()
      }
    }
    g.restore()
    roundRect(g, box.x, box.y, box.w, box.h, radius)
    g.strokeStyle = soft(ink, 0.16)
    g.lineWidth = 2
    g.stroke()
  }

  if (pts.length > 1) {
    const path = () => {
      g.beginPath()
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    }
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = typeColor
    g.lineWidth = 14
    path()
    g.stroke()
    const dot = ([x, y]: [number, number], r: number, fill: string, stroke: string) => {
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fillStyle = fill
      g.fill()
      g.strokeStyle = stroke
      g.lineWidth = 6
      g.stroke()
    }
    dot(pts[0]!, 14, bg, typeColor)
    dot(pts[pts.length - 1]!, 18, typeColor, bg)
  } else if (chart) {
    drawChart(chart)
  }

  /*
   * La séance en graphique, comme en haut de la page d'une course : une barre par tour (largeur = durée,
   * hauteur = vitesse), teintée par nature d'étape ou par intensité, le cardio par-dessus, l'axe du temps
   * et une légende (jamais la couleur seule).
   */
  function drawChart(c: ShareChart) {
    const px = box.x + 56
    const pw = box.w - 112
    const ghost = soft(ink, 0.3)

    // Légende mise en lignes d'abord : elle fixe la hauteur laissée au graphique
    type Item = { key: string; label: string; mark: number; w: number }
    g.font = font(500, 27, body)
    const items: Item[] = c.legend.map((l) => ({ key: l.key, label: l.label, mark: l.key === 'hr' ? 34 : 24, w: 0 }))
    if (c.hint) items.push({ key: 'hint', label: c.hint, mark: 0, w: 0 })
    for (const it of items) it.w = (it.mark ? it.mark + 12 : 0) + g.measureText(it.label).width
    const between = 34
    const rows: Item[][] = []
    let used = 0
    for (const it of items) {
      const row = rows[rows.length - 1]
      if (!row || used + between + it.w > pw) {
        rows.push([it])
        used = it.w
      } else {
        row.push(it)
        used += between + it.w
      }
    }
    const rowH = 46
    const axisH = c.ticks.length ? 62 : 26
    const top = box.y + 64
    const ph = box.h - 64 - axisH - rows.length * rowH - 34
    const base = top + ph

    // Repères de temps
    g.save()
    g.strokeStyle = soft(ink, 0.12)
    g.lineWidth = 2
    g.setLineDash([6, 10])
    for (const t of c.ticks) {
      if (t.x <= 0) continue
      g.beginPath()
      g.moveTo(px + t.x * pw, top)
      g.lineTo(px + t.x * pw, base)
      g.stroke()
    }
    g.restore()

    const colorOf = (b: ShareChart['bars'][number]) => (c.linked ? resolve(b.kind ? LAP_KIND_COLORS[b.kind] ?? LAP_NO_KIND_COLOR : LAP_NO_KIND_COLOR) : soft(typeColor, LAP_TIER_MIX[b.tier]! / 100))
    /** Hachures à 45° dans un rectangle (étape entamée, étape pas faite) */
    const hatch = (x: number, y: number, w: number, h: number, color: string, lw: number, step: number) => {
      g.save()
      g.beginPath()
      g.rect(x, y, w, h)
      g.clip()
      g.strokeStyle = color
      g.lineWidth = lw
      for (let k = -h; k < w + h; k += step) {
        g.beginPath()
        g.moveTo(x + k, y + h)
        g.lineTo(x + k + h, y)
        g.stroke()
      }
      g.restore()
    }

    for (const b of c.bars) {
      const w = Math.max(b.w * pw - 4, 6)
      const x = px + b.x * pw + 2
      const h = Math.max(b.level * ph, 10)
      const y = base - h
      const color = colorOf(b)
      if (b.state === 'missed') {
        hatch(x, y, w, h, ghost, 3, 13)
        g.strokeStyle = ghost
        g.lineWidth = 2
        g.strokeRect(x + 1, y + 1, w - 2, h - 1)
        continue
      }
      g.beginPath()
      g.rect(x, y, w, h)
      if (b.state === 'partial') {
        g.fillStyle = soft(color, 0.3)
        g.fill()
        hatch(x, y, w, h, color, 5, 13)
        continue
      }
      g.fillStyle = color
      g.fill()
    }

    // Ligne de base
    g.strokeStyle = soft(ink, 0.3)
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(px, base)
    g.lineTo(px + pw, base)
    g.stroke()

    // Cardio : trait d'encre cerclé du fond, lisible sur toutes les barres
    if (c.hr) {
      const line = () => {
        g.beginPath()
        c.hr!.forEach(([hx, hy], i) => {
          const x = px + hx * pw
          const y = base - hy * ph
          if (i) g.lineTo(x, y)
          else g.moveTo(x, y)
        })
      }
      g.save()
      g.lineJoin = 'round'
      g.lineCap = 'round'
      if (!c.bars.length) {
        // Courbe seule : une aire douce dessous, dans la teinte du type
        line()
        g.lineTo(px + c.hr[c.hr.length - 1]![0] * pw, base)
        g.lineTo(px + c.hr[0]![0] * pw, base)
        g.closePath()
        g.fillStyle = soft(typeColor, 0.35)
        g.fill()
      }
      g.strokeStyle = soft(bg, 0.6)
      g.lineWidth = 14
      line()
      g.stroke()
      g.strokeStyle = ink
      g.lineWidth = 5
      line()
      g.stroke()
      g.restore()
    }

    // Axe du temps
    g.fillStyle = muted
    g.font = font(500, 26, mono)
    for (const t of c.ticks) {
      g.textAlign = t.x <= 0 ? 'left' : 'center'
      g.fillText(t.label, px + t.x * pw, base + 44)
    }
    g.textAlign = 'left'

    // Légende
    g.font = font(500, 27, body)
    rows.forEach((row, k) => {
      const y = base + axisH + 34 + k * rowH
      let x = px
      row.forEach((it, j) => {
        // La consigne de lecture se cale à droite quand elle partage sa ligne
        if (it.key === 'hint' && j > 0) x = px + pw - it.w
        if (it.key === 'hr') {
          g.fillStyle = ink
          g.fillRect(x, y - 12, it.mark, 5)
        } else if (it.key === 'missed') {
          hatch(x, y - 22, it.mark, it.mark, ghost, 3, 9)
          g.strokeStyle = ghost
          g.lineWidth = 2
          g.strokeRect(x + 1, y - 21, it.mark - 2, it.mark - 2)
        } else if (it.mark) {
          const color = resolve(LAP_LEGEND_COLORS[it.key as keyof typeof LAP_LEGEND_COLORS] ?? LAP_NO_KIND_COLOR)
          if (it.key === 'partial') {
            g.fillStyle = soft(color, 0.3)
            g.fillRect(x, y - 22, it.mark, it.mark)
            hatch(x, y - 22, it.mark, it.mark, color, 4, 9)
          } else {
            g.beginPath()
            g.roundRect(x, y - 22, it.mark, it.mark, 5)
            g.fillStyle = color
            g.fill()
          }
        }
        g.fillStyle = muted
        g.fillText(it.label, x + (it.mark ? it.mark + 12 : 0), y)
        x += it.w + between
      })
    })
  }

  // Type, titre, date. Sans cadre au-dessus : le bloc se centre dans l'image et les chiffres grandissent
  const gap = 24
  const tileH = framed ? 170 : 220
  const valueSize = framed ? 120 : 160
  const rowsOfStats = Math.ceil(Math.min(d.stats.length, 4) / 2)
  g.font = font(700, 104)
  const titleLines = countLines(g, d.title, W - pad * 2, 2)
  const blockH = 120 + (titleLines - 1) * 104 + 64 + 66 + rowsOfStats * (tileH + gap) - gap + (d.highlight ? 124 : 0)
  const typeY = framed ? 1040 : Math.round(190 + (1650 - blockH) / 2)
  // Une pastille de la teinte du type, le mot à l'encre : lisible sur fond clair aussi
  g.fillStyle = typeColor
  g.fillRect(pad, typeY - 28, 30, 30)
  g.fillStyle = ink
  g.font = font(600, 40, body)
  g.fillText(d.type, pad + 48, typeY)
  g.font = font(700, 104)
  const afterTitle = wrap(g, d.title, pad, typeY + 120, W - pad * 2, 104, 2)
  g.fillStyle = muted
  g.font = font(500, 38, body)
  g.fillText(d.date, pad, afterTitle + 64)

  // Chiffres
  const top = afterTitle + 130
  const colW = (W - pad * 2 - gap) / 2
  d.stats.slice(0, 4).forEach((s, i) => {
    const x = pad + (i % 2) * (colW + gap)
    const y = top + Math.floor(i / 2) * (tileH + gap)
    g.fillStyle = ink
    g.font = font(700, valueSize)
    g.fillText(s.value, x, y + tileH - 62)
    const vw = g.measureText(s.value).width
    g.fillStyle = muted
    g.font = font(500, 36, body)
    if (s.unit) g.fillText(s.unit, x + vw + 14, y + tileH - 62)
    g.fillText(s.label, x, y + tileH - 10)
  })

  if (d.highlight) {
    const y = top + rowsOfStats * (tileH + gap) - gap + 44
    g.font = font(700, 40, body)
    const tw = Math.min(g.measureText(d.highlight).width, W - pad * 2 - 72)
    roundRect(g, pad, y, tw + 72, 84, radius)
    g.fillStyle = accent
    g.fill()
    g.fillStyle = v('--on-primary', '#ffffff')
    g.fillText(d.highlight, pad + 36, y + 56, tw)
  }

  return new Promise((resolve2, reject) => c.toBlob((b) => (b ? resolve2(b) : reject(new Error('canvas vide'))), 'image/png'))
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

/** Nombre de lignes que prendra un texte (même découpe que « wrap », sans rien écrire). */
function countLines(g: CanvasRenderingContext2D, text: string, max: number, maxLines = 6) {
  let line = ''
  let lines = 1
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word
    if (g.measureText(test).width > max && line) {
      if (lines === maxLines) break
      line = word
      lines++
    } else line = test
  }
  return lines
}

/** Écrit le texte sur plusieurs lignes ; renvoie la position de la dernière ligne. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number, maxLines = 6) {
  let line = ''
  let lines = 1
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word
    if (g.measureText(test).width > max && line) {
      if (lines === maxLines) {
        line = `${line}…`
        break
      }
      g.fillText(line, x, y)
      line = word
      y += lh
      lines++
    } else line = test
  }
  g.fillText(line, x, y, max)
  return y
}

/** Partage natif (mobile) ou téléchargement en secours. */
export async function shareOrDownload(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title })
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
