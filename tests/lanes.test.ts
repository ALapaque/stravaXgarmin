import { describe, expect, it } from 'vitest'
import { laneArc, laneShapes, lanesText, pickHero, runTracks, sessionType, usualPace, weekLanes, TRACK } from '../shared/utils/lanes'

// Mercredi 18 novembre 2026 (inventé) ; semaine du 16 au 22
const today = '2026-11-18'
const run = (id: string, localDate: string, distanceKm = 6, h = '08') => ({ id, localDate, startedAt: `${localDate}T${h}:00:00Z`, distanceKm, durationSec: distanceKm * 400, type: 'easy' as const, title: `Course ${id}` })
const session = (id: string, date: string, title = 'Footing 45’', distanceM: number | null = 6000, durationSec: number | null = 2700) => ({ id, date, title, distanceM, durationSec, steps: [] })

describe('type d’une séance prévue', () => {
  it('d’après le titre, puis les étapes', () => {
    expect(sessionType({ title: '8x400m (R=1’)' })).toBe('interval')
    expect(sessionType({ title: 'Sortie longue avec 3 × 1 km' })).toBe('long')
    expect(sessionType({ title: 'Footing de récupération 30’' })).toBe('recovery')
    expect(sessionType({ title: 'Tempo 20’' })).toBe('tempo')
    expect(sessionType({ title: 'EF45 Z2' })).toBe('easy')
    expect(sessionType({ title: 'Séance 12' })).toBe('easy')
    expect(sessionType({ title: 'Séance 12', steps: [{ kind: 'repeat', sec: null, m: null, reps: 4, children: [] }] })).toBe('interval')
  })
})

describe('couloirs de la semaine', () => {
  it('fait, sauté, aujourd’hui, à venir, dans l’ordre des jours ; une séance faite est sa course', () => {
    const l = weekLanes({ today, runs: [run('a', '2026-11-16'), run('vieux', '2026-11-12')], sessions: [session('s1', '2026-11-16'), session('s2', '2026-11-17'), session('s3', today), session('s4', '2026-11-21')], done: ['s1'], pace: 400 })
    expect(l.map((x) => [x.day, x.id, x.state])).toEqual([['LUN', 'a', 'done'], ['MAR', 's2', 'skipped'], ['MER', 's3', 'today'], ['SAM', 's4', 'planned']])
  })
  it('séance prévue en temps : ses minutes au bout, une longueur estimée', () => {
    const [l] = weekLanes({ today, runs: [], sessions: [session('s', today, 'Footing', null, 2400)], done: [], pace: 400 })
    expect(l).toMatchObject({ km: 6, amount: '40’' })
    expect(weekLanes({ today, runs: [], sessions: [session('s', today, 'Footing', null, null)], done: [], pace: 400 })[0]).toMatchObject({ km: 0, amount: '' })
  })
  it('sept couloirs au plus : les marches cèdent la place', () => {
    const runs = Array.from({ length: 7 }, (_, k) => run(`r${k}`, today, 5, `0${k}`))
    const l = weekLanes({ today, runs, walks: [run('m', '2026-11-16')], sessions: [], done: [], pace: 400 })
    expect(l).toHaveLength(7)
    expect(l.some((x) => x.kind === 'walk')).toBe(false)
  })
  it('allure habituelle : médiane, 6:30 sans course', () => {
    expect(usualPace([])).toBe(390)
    expect(usualPace([{ distanceKm: 5, durationSec: 1500 }, { distanceKm: 5, durationSec: 2000 }, { distanceKm: 5, durationSec: 3000 }])).toBe(400)
  })
  it('phrase pour les lecteurs d’écran', () => {
    expect(lanesText(weekLanes({ today, runs: [run('a', '2026-11-16')], sessions: [], done: [], pace: 400 }))).toBe('lun. Course a, 6 km, fait')
  })
})

describe('géométrie', () => {
  it('un kilomètre a la même longueur dans tous les couloirs, et chaque séance tient', () => {
    const kms = [4.5, 10.6, 6.8, 14]
    const s = laneShapes(kms)
    const perKm = s.map((x, i) => (x.end * x.r * Math.PI) / 2 / kms[i]!)
    for (const p of perKm) expect(p).toBeCloseTo(perKm[0]!, 5)
    expect(Math.max(...s.map((x) => x.end))).toBeCloseTo(1, 5)
    expect(s[0]!.r - s[0]!.w / 2).toBeGreaterThanOrEqual(TRACK.hole - 0.01)
    expect(s.at(-1)!.r + s.at(-1)!.w / 2).toBeCloseTo(TRACK.size, 5)
  })
  it('un seul petit footing ne fait pas tout le tour ; rien pour une séance sans mesure', () => {
    expect(laneShapes([3])[0]!.end).toBeLessThan(0.5)
    expect(laneShapes([0, 5])[0]!.end).toBe(0)
    expect(laneShapes([])).toEqual([])
  })
  it('arc : du haut à gauche au bas à droite', () => expect(laneArc(300, 0, 1)).toBe('M0.00 90.00A300 300 0 0 1 300.00 390.00'))
})

describe('grand chiffre', () => {
  const base = { today, lanes: [], runs: [], sessions: [], done: [] }
  it('séance du jour, puis course du jour, puis repos, puis semaine', () => {
    expect(pickHero({ ...base, sessions: [session('s', today)], runs: [run('a', today)] })).toEqual({ kind: 'session', id: 's' })
    expect(pickHero({ ...base, sessions: [session('s', today)], runs: [run('a', today)], done: ['s'] })).toEqual({ kind: 'ran', id: 'a' })
    expect(pickHero({ ...base, sessions: [session('s', '2026-11-16'), session('n', '2026-11-20')], done: ['s'] })).toEqual({ kind: 'rest', done: 1, planned: 2, next: 'n' })
    const runs = [run('a', '2026-11-16', 5), run('b', '2026-11-17', 7)]
    expect(pickHero({ ...base, runs, lanes: weekLanes({ today, runs, sessions: [], done: [], pace: 400 }) })).toEqual({ kind: 'week', km: 12, runs: 2 })
    expect(pickHero(base)).toEqual({ kind: 'empty' })
  })
})

describe('une séance en couloirs', () => {
  const step = (kind: string, sec: number | null, m: number | null, done = true, actual: { sec: number; m: number } | null = null) => ({ kind, planned: { sec, m }, done, actual })
  const bar = (sec: number, kind: string | null, state = 'done') => ({ t0: 0, sec, kind, state, tier: 1 as const })

  it('prévu et fait à la même échelle : une séance arrêtée s’arrête avant le bout', () => {
    const steps = [step('warmup', 600, null, true, { sec: 600, m: 1500 }), step('interval', null, 400, true, { sec: 100, m: 400 }), step('interval', null, 400, false), step('cooldown', 200, null, false)]
    const { planned, done } = runTracks([bar(600, 'warmup'), bar(100, 'interval'), bar(100, 'interval', 'missed')], steps)
    expect(planned.map((p) => p.tone)).toEqual(['calm', 'effort', 'effort', 'calm'])
    expect(planned.at(-1)!.b).toBeCloseTo(1, 1)
    expect(done).toHaveLength(2)
    expect(done.at(-1)!.b).toBeCloseTo(0.7, 1)
  })
  it('sans séance reliée : seulement les tours, sur tout le couloir', () => {
    const { planned, done } = runTracks([bar(300, null), bar(300, null)], null)
    expect(planned).toEqual([])
    expect(done.at(-1)!.b).toBeCloseTo(1, 1)
    expect(done[0]).toMatchObject({ tone: 'effort', tier: 1 })
    expect(runTracks([], null)).toEqual({ planned: [], done: [] })
  })
})
