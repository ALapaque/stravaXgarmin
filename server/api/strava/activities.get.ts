import type { StravaActivity } from '../../utils/strava'

const RUNS = new Set(['Run', 'TrailRun', 'VirtualRun'])

const WALKS = new Set(['Walk', 'Hike'])

/**
 * Courses Strava des 60 derniers jours. Avec « ?marches=1 », les marches et randonnées aussi : une version de
 * l'appli restée ouverte, qui ne demande rien, continue ainsi à ne recevoir que des courses.
 */
export default defineEventHandler(async (event) => {
  const after = Math.floor(Date.now() / 1000) - 60 * 24 * 3600
  const list = await stravaFetch<StravaActivity[]>(event, '/athlete/activities', { query: { after, per_page: 100 } })
  const walks = getQuery(event).marches === '1'
  return list.filter((a) => RUNS.has(a.sport_type) || (walks && WALKS.has(a.sport_type)))
})
