/*
 * Marches et randonnées des 60 derniers jours, gardées à part des courses (useActivities) pour ne fausser
 * aucun chiffre de course. Remplies par la synchro (useSync), montrées dans le Journal et /marches/[id].
 */
import type { Walk } from '#shared/utils/walks'
import type { Activity } from './useActivities'

/** Couleur du thème pour une marche (celles des courses viennent de leur type : RUN_TYPES). */
export const WALK_COLOR = 'var(--type-walk)'

/** Couleur d'une activité, course ou marche. */
export const activityColor = (a: Pick<Activity, 'type' | 'walk'>) => (a.walk ? WALK_COLOR : RUN_TYPES[a.type].color)

export function useWalks() {
  const walks = useState<Walk[]>('walks', () => (isDemoCookie() ? demoData().walks : []))
  const byId = (id: string) => walks.value.find((w) => w.id === id)
  return { walks, byId }
}
