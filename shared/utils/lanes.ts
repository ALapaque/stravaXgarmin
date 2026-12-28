/*
 * La semaine en couloirs de piste (Aujourd'hui) et la séance en couloirs (page d'une course).
 * Deux règles : un kilomètre a la même longueur dans tous les couloirs, et rien n'est inventé (une séance
 * prévue seulement en temps affiche ses minutes ; sa longueur est estimée d'après l'allure habituelle).
 * Logique pure, testée (tests/lanes.test.ts).
 */
import { shiftDay } from './planstate'
import type { RunType } from './runs'
import { mondayOf } from './today'
import type { PlanStep } from './workout'

export type LaneType = RunType | 'walk'
export type LaneState = 'done' | 'today' | 'planned' | 'skipped'

export interface WeekLane {
  id: string
  kind: 'run' | 'session' | 'walk'
  date: string
  /** « LUN » */
  day: string
  title: string
  type: LaneType
  /** Longueur du couloir ; estimée quand la séance n'est prévue qu'en temps, 0 si l'on ne sait rien */
  km: number
  /** Ce qui s'écrit au bout : « 6,8 » (km) ou « 45’ » ; vide si l'on ne sait rien */
  amount: string
  state: LaneState
}

const DAYS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM']
export const dayName = (date: string) => DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]!

const kmText = (km: number) => (Math.round(km * 10) / 10).toLocaleString('fr-BE', { maximumFractionDigits: 1 })
const steps = (list: PlanStep[] | undefined): PlanStep[] => (list ?? []).flatMap((s) => [s, ...steps(s.children)])

/** Type d'une séance prévue, d'après son titre puis ses étapes ; sans indice, un footing. */
export function sessionType(s: { title: string; steps?: PlanStep[] }): RunType {
  const t = s.title
  if (/comp[ée]tition|\brace\b|course officielle/i.test(t)) return 'race'
  if (/sortie longue|long run|\bSL\b/i.test(t)) return 'long'
  if (/fraction|interval|\bvma\b|c[ôo]tes|piste|\d+\s*[x×]\s*\d+/i.test(t)) return 'interval'
  if (/tempo|seuil|threshold/i.test(t)) return 'tempo'
  if (/r[ée]cup|recovery/i.test(t)) return 'recovery'
  if (/footing|endurance|\bEF\d*\b|easy/i.test(t)) return 'easy'
  return steps(s.steps).filter((x) => x.kind === 'interval').length > 1 || steps(s.steps).some((x) => x.kind === 'repeat') ? 'interval' : 'easy'
}

/** Allure habituelle (s/km) : médiane des dernières courses ; 6:30 sans course. */
export function usualPace(runs: { distanceKm: number; durationSec: number }[]): number {
  const p = runs.filter((r) => r.distanceKm > 1 && r.durationSec > 0).slice(0, 20).map((r) => r.durationSec / r.distanceKm).sort((a, b) => a - b)
  return p.length ? p[Math.floor(p.length / 2)]! : 390
}

export const MAX_LANES = 7

interface LaneRun { id: string; localDate: string; startedAt: string; distanceKm: number; type: RunType; title: string }
interface LaneSession { id: string; date: string; title: string; distanceM: number | null; durationSec: number | null; steps?: PlanStep[] }

/**
 * Couloirs de la semaine d'aujourd'hui, du premier jour (à l'intérieur) au dernier : les courses et marches
 * faites, les séances prévues pas encore faites, et celles sautées. Une séance faite est montrée par sa course.
 * Au-delà de sept, les marches laissent leur place, puis les plus anciens.
 */
export function weekLanes(i: { today: string; runs: LaneRun[]; walks?: Omit<LaneRun, 'type'>[]; sessions: LaneSession[]; done: string[]; pace: number }): WeekLane[] {
  const from = mondayOf(i.today)
  const to = shiftDay(from, 6)
  const inWeek = (d: string) => d >= from && d <= to
  const done = new Set(i.done)
  const out: (WeekLane & { order: string })[] = []
  const add = (r: Omit<LaneRun, 'type'>, kind: 'run' | 'walk', type: LaneType) =>
    out.push({ id: r.id, kind, date: r.localDate, day: dayName(r.localDate), title: r.title, type, km: r.distanceKm, amount: r.distanceKm > 0 ? kmText(r.distanceKm) : '', state: 'done', order: `${r.localDate}|${r.startedAt}` })
  for (const r of i.runs) if (inWeek(r.localDate)) add(r, 'run', r.type)
  for (const w of i.walks ?? []) if (inWeek(w.localDate)) add(w, 'walk', 'walk')
  for (const s of i.sessions) {
    if (!inWeek(s.date) || done.has(s.id)) continue
    const state: LaneState = s.date < i.today ? 'skipped' : s.date === i.today ? 'today' : 'planned'
    const km = s.distanceM ? s.distanceM / 1000 : s.durationSec ? s.durationSec / i.pace : 0
    const amount = s.distanceM ? kmText(km) : s.durationSec ? `${Math.round(s.durationSec / 60)}’` : ''
    out.push({ id: s.id, kind: 'session', date: s.date, day: dayName(s.date), title: s.title, type: sessionType(s), km, amount, state, order: `${s.date}|~` })
  }
  out.sort((a, b) => a.order.localeCompare(b.order))
  let list = out
  while (list.length > MAX_LANES && list.some((l) => l.kind === 'walk')) {
    const k = list.findIndex((l) => l.kind === 'walk')
    list = list.filter((_, j) => j !== k)
  }
  return list.slice(-MAX_LANES).map(({ order: _, ...l }) => l)
}

/* ───── Géométrie : un quart de piste ───── */

/** Côté du dessin, et rayon du terrain laissé au grand chiffre */
export const TRACK = { size: 390, hole: 222, maxWidth: 56 } as const

export interface LaneShape {
  /** Rayon de la ligne centrale et largeur du couloir */
  r: number
  w: number
  /** Part peinte du quart de tour (0 à 1) */
  end: number
}

/** Rayon, largeur et longueur peinte de chaque couloir (le premier à l'intérieur), à la même échelle. */
export function laneShapes(kms: number[]): LaneShape[] {
  const n = kms.length
  if (!n) return []
  const w = Math.min(TRACK.maxWidth, (TRACK.size - TRACK.hole) / n)
  const rs = kms.map((_, i) => TRACK.size - w * (n - i - 0.5))
  // La plus grande échelle où chaque séance tient dans son couloir, sans qu'une petite sortie seule paraisse un marathon
  const px = Math.min(58, ...kms.map((km, i) => (rs[i]! * Math.PI) / 2 / Math.max(km, 1)))
  return kms.map((km, i) => ({ r: rs[i]!, w, end: Math.min(1, (Math.max(km, 0) * px) / ((rs[i]! * Math.PI) / 2)) }))
}

/** Arc d'un couloir, du début « a » à la fin « b » (parts du quart de tour, 0 = en haut à gauche). */
export function laneArc(r: number, a: number, b: number, size: number = TRACK.size): string {
  const p = (f: number) => {
    const t = (f * Math.PI) / 2
    return `${(r * Math.sin(t)).toFixed(2)} ${(size - r * Math.cos(t)).toFixed(2)}`
  }
  return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`
}

/** Phrase lue à la place du dessin. */
export function lanesText(lanes: WeekLane[]): string {
  const word = { done: 'fait', today: 'aujourd’hui', planned: 'à venir', skipped: 'sautée' }
  return lanes.map((l) => `${l.day.toLowerCase()}. ${l.title}${l.amount ? `, ${l.amount}${l.amount.endsWith('’') ? '' : ' km'}` : ''}, ${word[l.state]}`).join(' ; ')
}

/* ───── Le grand chiffre d'Aujourd'hui ───── */

export type Hero =
  | { kind: 'session'; id: string }
  | { kind: 'ran'; id: string }
  | { kind: 'rest'; done: number; planned: number; next: string | null }
  | { kind: 'week'; km: number; runs: number }
  | { kind: 'empty' }

/**
 * Ce que dit l'écran : la séance du jour ; sinon la course d'aujourd'hui ; sinon, avec un plan, « Repos » ;
 * sinon les kilomètres de la semaine ; sans rien à montrer, « empty ».
 */
export function pickHero(i: { today: string; lanes: WeekLane[]; runs: { id: string; localDate: string }[]; sessions: { id: string; date: string }[]; done: string[] }): Hero {
  const done = new Set(i.done)
  const todays = i.sessions.find((s) => s.date === i.today && !done.has(s.id))
  if (todays) return { kind: 'session', id: todays.id }
  const ran = i.runs.find((r) => r.localDate === i.today)
  if (ran) return { kind: 'ran', id: ran.id }
  const from = mondayOf(i.today)
  const week = i.sessions.filter((s) => s.date >= from && s.date <= shiftDay(from, 6))
  const next = i.sessions.filter((s) => s.date > i.today && !done.has(s.id)).sort((a, b) => a.date.localeCompare(b.date))[0]
  if (week.length || next) return { kind: 'rest', done: week.filter((s) => done.has(s.id)).length, planned: week.length, next: next?.id ?? null }
  if (!i.runs.length && !i.lanes.length) return { kind: 'empty' }
  const runs = i.lanes.filter((l) => l.kind === 'run')
  return { kind: 'week', km: runs.reduce((t, l) => t + l.km, 0), runs: runs.length }
}

/* ───── Une séance en deux couloirs : prévu et fait ───── */

export interface TrackPart { a: number; b: number; tone: 'effort' | 'calm' | 'off'; tier?: 0 | 1 | 2 | 3 }

type DoneStep = { kind: string; planned: { sec: number | null; m: number | null }; actual: { sec: number; m: number } | null; done: boolean }
type DoneBar = { t0: number; sec: number; kind: string | null; state: string; tier: 0 | 1 | 2 | 3 }

/**
 * Couloirs d'une course : « done » (ses tours) et, quand une séance est reliée, « planned » (ses étapes), à la
 * même échelle de temps. Une étape prévue en distance prend le temps mis pour les étapes du même genre, sinon
 * l'allure moyenne de la course. « planned » est vide sans séance reliée (rien à comparer).
 */
export function runTracks(bars: DoneBar[], steps: DoneStep[] | null | undefined): { planned: TrackPart[]; done: TrackPart[] } {
  const ran = bars.filter((b) => b.state !== 'missed')
  const ranSec = ran.reduce((t, b) => t + b.sec, 0)
  const linked = Boolean(steps?.length) && ran.some((b) => b.kind)
  const list = linked ? steps! : []
  const speed = (xs: DoneStep[]) => {
    const ok = xs.filter((s) => s.done && s.actual && s.actual.sec > 0 && s.actual.m > 0)
    const m = ok.reduce((t, s) => t + s.actual!.m, 0)
    return m > 0 ? m / ok.reduce((t, s) => t + s.actual!.sec, 0) : 0
  }
  const all = speed(list)
  const secOf = (s: DoneStep) => s.planned.sec ?? (s.planned.m ? s.planned.m / (speed(list.filter((x) => x.kind === s.kind)) || all || 2.6) : (s.actual?.sec ?? 0))
  const planSec = list.reduce((t, s) => t + secOf(s), 0)
  const total = Math.max(planSec, ranSec, 1)
  const gap = 0.0035
  const part = (from: number, sec: number, tone: TrackPart['tone'], tier?: TrackPart['tier']): TrackPart => {
    const a = from / total
    const b = (from + sec) / total
    return { a: b - a > gap * 3 ? a + gap : a, b: b - a > gap * 3 ? b - gap : b, tone, ...(tier === undefined ? {} : { tier }) }
  }
  let t = 0
  const planned = list.map((s) => {
    const p = part(t, secOf(s), s.kind === 'interval' ? 'effort' : 'calm')
    t += secOf(s)
    return p
  })
  t = 0
  const done = ran.map((b) => {
    const p = part(t, b.sec, linked ? (b.kind === 'interval' ? 'effort' : 'calm') : 'effort', linked ? undefined : b.tier)
    t += b.sec
    return p
  })
  return { planned, done }
}
