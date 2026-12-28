<script setup lang="ts">
import { NuxtLink } from '#components'
/*
 * Aujourd'hui : « qu'est-ce que j'ai à faire maintenant ? ». La semaine en couloirs de piste avec, au centre, la
 * séance du jour (sinon la course du jour, « Repos », ou les kilomètres de la semaine : pickHero), puis la course
 * à débriefer, la prochaine séance et les alertes. Règles : shared/utils/lanes.ts et today.ts.
 */
import { ChevronRight, Footprints } from 'lucide-vue-next'
import { pickHero, usualPace, weekLanes } from '#shared/utils/lanes'
import { daysBetween, todayAlerts, type Alert } from '#shared/utils/today'

useHead({ title: 'Aujourd’hui · stravaXgarmin' })

const { sorted, byId } = useActivities()
const { walks } = useWalks()
const { toDebrief } = useDebriefs()
const { accounts } = useAccounts()
const { active: demo } = useDemo()
const { synced } = useSync()
const { list: plan, done, resultFor, byId: sessionById } = usePlan()
const { ramp, shoes, goalInfo } = useFitness()
const { summary: health } = useHealth()
const hasData = computed(() => sorted.value.length > 0 || (walks.value?.length ?? 0) > 0)

/*
 * Sans compte ni démo, la présentation s'affiche directement ici plutôt que par une
 * redirection : sur iPhone, une app installée dont la page de départ redirige
 * s'ouvre avec la barre du navigateur.
 */
const showLanding = computed(() => !accounts.value.strava.connected && !demo.value && !hasData.value)
// Le layout initial est choisi par le middleware ; ici on suit les changements (démo, connexion)
watch(showLanding, (v) => setPageLayout(v ? 'bare' : 'default'))

/* ───── La semaine et le grand chiffre ───── */

const sessions = computed(() => plan.value.filter((s) => !s.synthetic))
const lanes = computed(() =>
  weekLanes({
    today: TODAY,
    runs: sorted.value.map((a) => ({ id: a.id, localDate: a.localDate, startedAt: a.startedAt, distanceKm: a.distanceKm, type: a.type, title: displayTitle(a).title })),
    walks: (walks.value ?? []).map((w) => ({ id: w.id, localDate: w.localDate, startedAt: w.startedAt, distanceKm: w.distanceKm, title: w.stravaName })),
    sessions: sessions.value,
    done: done.value,
    pace: usualPace(sorted.value),
  }),
)
const hero = computed(() => pickHero({ today: TODAY, lanes: lanes.value, runs: sorted.value, sessions: sessions.value, done: done.value }))

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`
const km = (m: number) => `${formatKm(m / 1000)} km`
const longDay = new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const date = computed(() => {
  const s = longDay.format(new Date(`${TODAY}T12:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1)
})

const view = computed<{ value: string; unit?: string; title: string; text: string; to?: string }>(() => {
  const h = hero.value
  if (h.kind === 'session') {
    const s = sessionById(h.id)!
    const min = s.durationSec ? Math.round(s.durationSec / 60) : 0
    const target = s.steps.length === 1 && s.steps[0]!.target ? s.steps[0]!.target : ''
    const text = [min && s.distanceM ? km(s.distanceM) : '', target, s.provider ?? ''].filter(Boolean).join(' · ')
    const big = min ? { value: String(min), unit: 'min' } : s.distanceM ? { value: formatKm(s.distanceM / 1000), unit: 'km' } : { value: 'Go' }
    return { ...big, title: s.title, text, to: '/journal?onglet=a-venir' }
  }
  if (h.kind === 'ran') {
    const a = byId(h.id)!
    return { value: formatKm(a.distanceKm), unit: 'km', title: displayTitle(a).title, text: `Couru aujourd’hui, en ${formatDuration(a.durationSec)}`, to: `/activites/${a.id}` }
  }
  if (h.kind === 'rest') {
    return {
      value: 'Repos',
      title: h.planned ? `${plural(h.done, 'séance faite', 'séances faites')} sur ${h.planned} cette semaine` : 'Rien de prévu cette semaine',
      text: h.next ? '' : 'Pas d’autre séance dans ton calendrier.',
    }
  }
  if (h.kind === 'week') {
    return { value: formatKm(h.km), unit: 'km', title: h.runs ? `${plural(h.runs, 'course', 'courses')} cette semaine` : 'Aucune course cette semaine', text: accounts.value.garmin.connected || demo.value ? 'Pas de plan en cours dans ton calendrier Garmin.' : 'Connecte Garmin pour voir ton plan ici.' }
  }
  return { value: '', title: '', text: '' }
})
/** Prochaine séance après aujourd'hui */
const next = computed(() => {
  const ok = new Set(done.value)
  return sessions.value.filter((s) => s.date > TODAY && !ok.has(s.id)).sort((a, b) => a.date.localeCompare(b.date))[0]
})
const nextAmount = computed(() => (next.value?.distanceM ? km(next.value.distanceM) : next.value?.durationSec ? formatHours(next.value.durationSec) : ''))

/* ───── À débriefer ───── */

const todo = computed(() => toDebrief.value[0])
const todoResult = computed(() => (todo.value ? resultFor(todo.value) : null))
const badge = computed(() => {
  const r = todoResult.value
  if (r?.basis === 'reps' && r.plannedReps) return `${r.doneReps ?? 0}/${r.plannedReps}`
  return todo.value ? formatKm(todo.value.distanceKm) : ''
})
const todoWhen = computed(() => {
  const a = todo.value
  if (!a) return ''
  const d = daysBetween(a.localDate, TODAY)
  return d === 0 ? 'ta course' : d === 1 ? 'hier' : longDay.format(new Date(`${a.localDate}T12:00:00Z`)).replace(/ \S+$/, '')
})

/* Alertes : elles dépendent de l'état gardé (lectures, chaussures) : seulement une fois la page montée */
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const alerts = computed<Alert[]>(() => {
  if (!mounted.value) return []
  const g = goalInfo.value
  return todayAlerts({
    core: health.value.core,
    ramp: ramp.value,
    shoes: shoes.value,
    goal: g ? { name: g.name, days: g.days, past: g.past, label: GOAL_DISTANCES.find((x) => x.id === g.distance)?.label ?? '' } : null,
  })
})
</script>

<template>
  <LandingPage v-if="showLanding" />
  <div v-else class="stack stack--wide home">
    <AppHeader :title="date" small />

    <section v-if="hero.kind === 'empty' && accounts.strava.connected && !synced" class="loading" aria-busy="true">
      <span class="spinner" aria-hidden="true" />
      <p class="lead">Chargement de tes courses Strava…</p>
    </section>

    <section v-else-if="hero.kind === 'empty'" class="card card--pad empty">
      <span class="tile" aria-hidden="true"><Footprints :size="22" /></span>
      <h2 class="h2">Aucune course sur les 60 derniers jours</h2>
      <p class="lead">Dès qu’une course arrive sur Strava, elle apparaîtra ici.</p>
    </section>

    <div v-else class="grid">
      <WeekTrack class="week" :lanes="lanes" :value="view.value" :unit="view.unit" />

      <div class="say">
        <component :is="view.to ? NuxtLink : 'div'" :to="view.to" class="what">
          <h2 class="what-title">{{ view.title }}</h2>
          <p v-if="view.text" class="what-text">{{ view.text }}</p>
        </component>

        <NuxtLink v-if="todo" :to="`/activites/${todo.id}/debrief`" class="todo">
          <span class="num badge" :style="{ background: laneColor(todo.type) }">{{ badge }}</span>
          <span class="todo-main">
            <span class="todo-title">Débriefer {{ todoWhen }}</span>
            <span class="todo-sub">{{ displayTitle(todo).title }}</span>
          </span>
          <ChevronRight :size="22" aria-hidden="true" />
        </NuxtLink>

        <div class="lines">
          <NuxtLink v-if="toDebrief.length > 1" to="/journal" class="line-row">Autres courses à débriefer<span class="val">{{ toDebrief.length - 1 }} <ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
          <NuxtLink v-if="next" to="/journal?onglet=a-venir" class="line-row">
            <span class="next">{{ planDay(next.date) }} : {{ next.title }}</span>
            <span class="val nowrap">{{ nextAmount }} <ChevronRight :size="20" aria-hidden="true" /></span>
          </NuxtLink>
          <NuxtLink v-for="al in alerts" :key="al.kind + al.text" :to="al.to" class="line-row">{{ al.text }}<span class="val"><ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
          <NuxtLink v-if="mounted && !goalInfo" to="/objectif" class="line-row">Fixer un objectif course<span class="val"><ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home {
  gap: 14px;
}

.grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* La piste part du bord gauche de l'écran */
.week {
  margin-inline: -20px;
  width: calc(100% + 40px);
}

.say {
  display: flex;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.what {
  display: block;
}

.what-title {
  margin: 0;
  font-size: 23px;
  font-weight: 600;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.what-text {
  margin: 5px 0 0;
  color: var(--muted);
}

.todo {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px 12px 12px;
  border-radius: var(--r-card);
  background: var(--primary);
  color: var(--on-primary);
}

.badge {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  min-width: 74px;
  height: 62px;
  padding: 0 10px;
  border-radius: 3px;
  color: var(--on-type);
  font-size: 34px;
}

.todo-main {
  flex: 1;
  min-width: 0;
}

.todo-title {
  display: block;
  font-size: 18px;
  font-weight: 600;
}

.todo-sub {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  overflow: hidden;
  font-size: 15px;
}

.next {
  min-width: 0;
  overflow-wrap: anywhere;
}

.nowrap {
  flex-shrink: 0;
}

.lines:empty {
  display: none;
}

.loading,
.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.spinner {
  width: 26px;
  height: 26px;
  border: 3px solid var(--line-strong);
  border-top-color: var(--ink);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (min-width: 720px) {
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: end;
    gap: 40px;
  }

  .week {
    margin-inline: -32px 0;
    width: calc(100% + 32px);
  }
}

@media (min-width: 1080px) {
  .grid {
    grid-template-columns: 460px minmax(0, 480px);
    gap: 64px;
  }

  .week {
    margin: 0;
    width: 100%;
  }
}
</style>
