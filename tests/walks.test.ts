import { describe, expect, it } from 'vitest'
import type { StravaRun } from '../shared/utils/classify'
import { buildDemo } from '../shared/utils/demo'
import { journalWeeks } from '../shared/utils/journal'
import { upgradeWalks, walkKind, walksOf, walkSpeed } from '../shared/utils/walks'

// Activités inventées
const act = (id: number, sport_type: string, day: string, extra: Partial<StravaRun> = {}): StravaRun => ({
  id, sport_type, name: `Sortie ${id}`, start_date: `${day}T12:00:00Z`, start_date_local: `${day}T13:00:00Z`, distance: 4000, moving_time: 3000, elapsed_time: 3200, total_elevation_gain: 30.4, ...extra,
})

describe('marches', () => {
  it('seules la marche et la randonnée sont des marches', () => {
    expect(walkKind('Walk')).toBe('walk')
    expect(walkKind('Hike')).toBe('hike')
    for (const s of ['Run', 'TrailRun', 'VirtualRun', 'Ride', undefined]) expect(walkKind(s)).toBeNull()
  })

  it('walksOf : garde les marches, de la plus récente à la plus ancienne, reliées à la montre', () => {
    const list = [act(1, 'Hike', '2026-03-01'), act(2, 'Run', '2026-03-02'), act(3, 'Walk', '2026-03-03', { average_heartrate: 99.6 }), act(4, 'Ride', '2026-03-04')]
    const w = walksOf(list, [{ id: 77, name: 'Lieu Marche', startTimeGMT: '2026-03-03 12:01:00' }])
    expect(w.map((x) => [x.id, x.walk, x.garminId])).toEqual([['s3', 'walk', 77], ['s1', 'hike', undefined]])
    expect(w[0]).toMatchObject({ localDate: '2026-03-03', distanceKm: 4, durationSec: 3000, avgHr: 100, elevationM: 30, stravaName: 'Sortie 3' })
  })

  it('walkSpeed : km/h, et rien d’inventé sans durée', () => {
    expect(walkSpeed({ distanceKm: 4, durationSec: 3000 })).toBe('4,8')
    expect(walkSpeed({ distanceKm: 4, durationSec: 0 })).toBe('–')
  })

  it('upgradeWalks : ne garde que des marches complètes', () => {
    expect(upgradeWalks(null)).toEqual([])
    const w = upgradeWalks([{ id: 's1', walk: 'hike', startedAt: '2026-03-01T12:00:00Z' }, { id: 's2' }, 3])
    expect(w).toHaveLength(1)
    expect(w[0]).toMatchObject({ walk: 'hike', localDate: '2026-03-01', distanceKm: 0, stravaName: '' })
  })

  it('journal : une marche apparaît à sa date sans compter dans les kilomètres ni les courses', () => {
    const at = (id: string, d: string, h: string) => ({ id, localDate: d, startedAt: `${d}T${h}:00:00Z`, distanceKm: 5 })
    const w = journalWeeks({ today: '2026-11-19', runs: [at('r', '2026-11-18', '08')], walks: [at('m', '2026-11-18', '12'), at('vieille', '2026-11-10', '12')], sessions: [], done: [] })
    expect(w[0]).toMatchObject({ km: 5, runs: 1, walks: 1 })
    expect(w[0]!.items.map((x) => x.kind)).toEqual(['walk', 'run'])
    expect(w[1]).toMatchObject({ km: 0, runs: 0, walks: 1 })
  })

  it('démo : des marches, jamais mêlées aux courses', () => {
    const d = buildDemo('2026-11-22')
    expect(new Set(d.walks.map((w) => w.walk))).toEqual(new Set(['walk', 'hike']))
    expect(d.activities.some((a) => a.walk)).toBe(false)
  })
})
