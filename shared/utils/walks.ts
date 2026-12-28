/*
 * Marches et randonnées : montrées dans le Journal, mais rangées À PART des courses. Elles ne comptent donc
 * dans aucun chiffre de course (allure, records, kilomètres, régularité, FC max estimée), ne réclament pas
 * de débrief et ne sont jamais renommées. Logique pure, testée (tests/walks.test.ts).
 */
import { matchGarmin, type GarminRun, type StravaRun } from './classify'
import { brusselsDay } from './format'
import type { Activity, WalkKind } from './model'
import { upgradeActivity } from './upgrade'

/** Une marche a la forme d'une course (courbes, carte et zones se lisent pareil), marquée par « walk ». */
export type Walk = Activity & { walk: WalkKind }

const KINDS: Record<string, WalkKind> = { Walk: 'walk', Hike: 'hike' }

export const WALK_LABELS: Record<WalkKind, string> = { walk: 'Marche', hike: 'Rando' }

/** Sorte de marche d'un sport Strava ; null pour tout autre sport. */
export const walkKind = (sport: string | undefined): WalkKind | null => KINDS[sport ?? ''] ?? null

/** Marches et randonnées d'une liste d'activités Strava, de la plus récente à la plus ancienne. */
export function walksOf(list: StravaRun[], garmin: GarminRun[]): Walk[] {
  const out: Walk[] = []
  for (const s of list) {
    const walk = walkKind(s.sport_type)
    if (!walk) continue
    const g = matchGarmin(s, garmin)
    const indoor = s.trainer === true
    out.push({
      id: `s${s.id}`,
      walk,
      stravaId: s.id,
      garminId: g?.id,
      // Type et sport de course : exigés par la forme commune, jamais affichés pour une marche
      type: 'easy',
      sport: 'Run',
      startedAt: s.start_date,
      localDate: /^\d{4}-\d{2}-\d{2}/.test(s.start_date_local ?? '') ? s.start_date_local!.slice(0, 10) : brusselsDay(s.start_date),
      indoor,
      place: indoor ? 'tapis' : (s.location_city ?? ''),
      distanceKm: Math.round(s.distance / 100) / 10,
      durationSec: s.moving_time,
      elapsedSec: s.elapsed_time ?? s.moving_time,
      avgHr: Math.round(s.average_heartrate ?? 0),
      maxHr: s.max_heartrate ? Math.round(s.max_heartrate) : undefined,
      elevationM: Math.round(s.total_elevation_gain ?? 0),
      splits: [],
      bestEfforts: {},
      garminName: g?.name ?? s.name,
      stravaName: s.name,
      route: indoor ? undefined : s.map?.summary_polyline || undefined,
    })
  }
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

/** Vitesse moyenne en km/h, à la française (« 4,7 ») ; « – » si elle ne peut pas se calculer. */
export function walkSpeed(a: Pick<Activity, 'distanceKm' | 'durationSec'>): string {
  if (!(a.distanceKm > 0) || !(a.durationSec > 0)) return '–'
  return (a.distanceKm / (a.durationSec / 3600)).toLocaleString('fr-BE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** Marches gardées dans le navigateur : toujours un tableau de marches complètes. */
export function upgradeWalks(raw: unknown): Walk[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((v) => v && typeof v === 'object' && (v.walk === 'walk' || v.walk === 'hike'))
    .map((v) => ({ ...upgradeActivity(v), walk: v.walk as WalkKind }))
}
