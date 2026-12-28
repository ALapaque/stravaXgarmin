<script setup lang="ts">
/*
 * Progression : « suis-je régulier ? est-ce que je progresse ? est-ce que je risque de me blesser ? ».
 * L'écran d'accueil répond en trois blocs (plan suivi, kilomètres, forme) ; le détail est à un toucher :
 * - Forme : forme Garmin et objectif ; sans Garmin, l'estimation du niveau par l'IA en repli ;
 * - Records : meilleurs temps, puis compétitions ;
 * - Chaussures : kilométrage et seuil d'usure.
 * Règles : shared/utils/progress.ts (plan suivi, série, courses par semaine, compétitions).
 */
import { ChevronRight } from 'lucide-vue-next'
import { NuxtLink } from '#components'
import { legacyRedirect, PROGRESSION_DEFAULT } from '#shared/utils/nav'
import { hasPlan, planFollowed, planWeekOk, raceList, runsPerWeek, runsWeekOk, streak, RUNS_PER_WEEK } from '#shared/utils/progress'
import { defaultBilanWeek } from '#shared/utils/bilan'
import { mondayOf } from '#shared/utils/today'

definePageMeta({
  // Ancienne rubrique « Niveau IA » (version 1.15) : rejointe par Forme
  middleware: [(to) => {
    const t = legacyRedirect(to.path, to.query)
    if (t) return navigateTo(t, { replace: true, redirectCode: 301 })
  }],
})

useHead({ title: 'Progression · stravaXgarmin' })

const { sorted } = useActivities()
const { accounts } = useAccounts()
const { active: demo } = useDemo()
const { bests, fromGarmin } = useRecords()
const { shoes, forme, goalInfo } = useFitness()
const { adherence } = usePlan()

const { tab } = useTab(['regularite', 'forme', 'records', 'materiel'] as const, PROGRESSION_DEFAULT as 'regularite')
// Rubriques, aussi reprises par la barre latérale sur ordinateur
useSubnav('progression', 'Rubriques de Progression', [
  { id: 'regularite', label: 'Vue d’ensemble', icon: 'regularity' },
  { id: 'forme', label: 'Forme', icon: 'forme' },
  { id: 'records', label: 'Records', icon: 'records' },
  { id: 'materiel', label: 'Chaussures', icon: 'shoes' },
], tab)

/* ───── Régularité ───── */
const withPlan = computed(() => hasPlan(adherence.value))
const followed = computed(() => planFollowed(adherence.value))
const runWeeks = computed(() => runsPerWeek(sorted.value, TODAY))
const series = computed(() => (withPlan.value ? streak(adherence.value, planWeekOk) : streak(runWeeks.value, runsWeekOk)))
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`
const seriesText = computed(() => {
  const what = withPlan.value ? 'sans séance sautée' : `avec au moins ${RUNS_PER_WEEK} courses`
  const n = series.value.weeks
  if (!n) return withPlan.value ? 'Pas de série en cours : la semaine dernière comptait une séance sautée, ou rien de prévu.' : `Pas de série en cours : vise ${RUNS_PER_WEEK} courses cette semaine pour en lancer une.`
  return `${n > 1 ? 'semaines de suite' : 'semaine'} ${what}${series.value.open ? ', et peut-être plus' : ''}`
})
const seriesHint = computed(() => {
  if (!series.value.weeks) return ''
  return series.value.current ? 'Cette semaine compte déjà.' : 'Cette semaine n’est pas encore gagnée : tiens le cap jusqu’à dimanche.'
})
const hasPlanSource = computed(() => accounts.value.garmin.connected || demo.value)

// Carte « Bilan de la semaine » : la semaine que le bilan montre par défaut
const bilanFrom = computed(() => defaultBilanWeek(TODAY, sorted.value.map((a) => a.localDate)))
const bilanRuns = computed(() => {
  const to = new Date(Date.parse(`${bilanFrom.value}T12:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10)
  return sorted.value.filter((a) => a.localDate >= bilanFrom.value && a.localDate <= to)
})
const dayMonth = new Intl.DateTimeFormat('fr-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const bilanTitle = computed(() => (bilanFrom.value === mondayOf(TODAY) ? 'Cette semaine' : `Semaine du ${dayMonth.format(new Date(`${bilanFrom.value}T12:00:00Z`))}`))

/* ───── Forme ───── */
const garminForme = computed(() => accounts.value.garmin.connected || demo.value)
/** Trois chiffres au plus sur l'écran d'accueil ; rien d'inventé quand la montre ne les donne pas */
const formeStats = computed(() => {
  const f = garminForme.value ? forme.value?.data : null
  if (!f) return []
  return [
    f.vo2max ? { label: 'VO2max', value: String(f.vo2max).replace('.', ','), unit: '' } : null,
    f.readiness ? { label: 'préparation', value: String(f.readiness.score), unit: '/100' } : null,
    f.recoveryHours !== null ? { label: 'récupération', value: String(f.recoveryHours), unit: 'h' } : null,
  ].filter((x) => x !== null)
})
const goalLine = computed(() => (goalInfo.value && !goalInfo.value.past ? `J-${goalInfo.value.days}` : ''))
const recordLine = computed(() => {
  const b = [...bests.value].reverse().find((x) => x.time)
  return b?.time ? `${b.label} en ${formatDuration(b.time)}` : ''
})

/* ───── Records ───── */
const shortDate = new Intl.DateTimeFormat('fr-BE', { day: 'numeric', month: 'short', timeZone: 'Europe/Brussels' })
const longDate = new Intl.DateTimeFormat('fr-BE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const races = computed(() => raceList(sorted.value))
</script>

<template>
  <div class="stack stack--wide">
    <template v-if="tab === 'regularite'">
      <AppHeader title="Progression" />
      <ConnectPrompt v-if="!sorted.length && !accounts.strava.connected && !demo" text="Ta régularité, tes records et ton bilan de la semaine apparaîtront ici une fois Strava connecté." />

      <div v-else class="cols regularity">
        <div class="col">
          <section v-if="withPlan" class="hero" aria-labelledby="followed-title">
            <p class="num big">{{ followed.pct ?? 0 }}<span>%</span></p>
            <div>
              <h2 id="followed-title" class="hero-t">Plan suivi</h2>
              <p class="label">{{ plural(followed.done, 'séance', 'séances') }} sur {{ followed.planned }}, en 8 semaines</p>
            </div>
          </section>
          <section v-else class="hero" aria-labelledby="noplan-title">
            <p class="num big">{{ runWeeks.reduce((s, w) => s + w.runs, 0) }}</p>
            <div>
              <h2 id="noplan-title" class="hero-t">{{ runWeeks.reduce((s, w) => s + w.runs, 0) > 1 ? 'courses' : 'course' }}</h2>
              <p class="label">en 8 semaines</p>
            </div>
          </section>

          <AdherenceChart v-if="withPlan" :weeks="adherence" />
          <template v-else>
            <RunsWeekChart :weeks="runWeeks" />
            <div class="lines">
              <NuxtLink :to="hasPlanSource ? '/journal?onglet=a-venir' : '/connexion/garmin'" class="line-row">
                {{ hasPlanSource ? 'Fais apparaître ton plan' : 'Connecte Garmin pour voir ton plan' }}<ChevronRight :size="20" aria-hidden="true" />
              </NuxtLink>
            </div>
          </template>

          <p class="streak"><strong v-if="series.weeks">{{ series.weeks }}</strong>{{ series.weeks ? ' ' : '' }}{{ seriesText }}<template v-if="seriesText.at(-1) !== '.'">.</template> <span class="muted">{{ seriesHint }}</span></p>
        </div>

        <div class="col">
          <LoadChart />
          <dl v-if="formeStats.length" class="stats">
            <div v-for="f in formeStats" :key="f.label">
              <dt>{{ f.label }}</dt>
              <dd class="num">{{ f.value }}<span>{{ f.unit }}</span></dd>
            </div>
          </dl>
          <nav class="lines" aria-label="Le détail">
            <NuxtLink :to="`/bilan?semaine=${bilanFrom}`" class="line-row">Bilan<span class="val">{{ bilanTitle }}<ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
            <NuxtLink to="/progression?onglet=forme" class="line-row">Forme et objectif<span class="val">{{ goalLine }}<ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
            <NuxtLink to="/progression?onglet=records" class="line-row">Records<span class="val">{{ recordLine }}<ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
            <NuxtLink to="/progression?onglet=materiel" class="line-row">Chaussures<span class="val">{{ shoes.length ? plural(shoes.length, 'paire', 'paires') : '' }}<ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
          </nav>
        </div>
      </div>
    </template>

    <template v-else>
      <BackLink to="/progression" label="Progression" />

      <template v-if="tab === 'forme'">
        <h1 class="h1 h1--xl">Forme</h1>
        <div class="cols">
          <GoalCard class="span-all" />
          <FormePanel v-if="garminForme" class="span-all" />
          <template v-else>
            <p class="lead span-all">Garmin n’est pas connecté : ton niveau est estimé par l’IA. <NuxtLink to="/connexion/garmin" class="link">Connecter Garmin</NuxtLink></p>
            <LevelEstimate class="span-all" />
          </template>
          <!-- En démo (Garmin fictif), le repli reste visible, replié -->
          <div v-if="demo" class="lines span-all">
            <AppFold title="Sans Garmin : estimation par l’IA"><LevelEstimate /></AppFold>
          </div>
        </div>
      </template>

      <template v-else-if="tab === 'records'">
        <h1 class="h1 h1--xl">Records</h1>
        <div class="cols">
          <section class="col" aria-labelledby="best-title">
            <h2 id="best-title" class="eyebrow">Meilleurs temps</h2>
            <div class="lines">
              <component :is="b.activity ? NuxtLink : 'div'" v-for="b in bests" :key="b.key" :to="b.activity ? `/activites/${b.activity.id}` : undefined" class="line-row pr-row">
                <span class="main">
                  <span>{{ b.label }}</span>
                  <span class="hint">{{ b.time ? [b.activity ? displayTitle(b.activity).title : b.name, b.date ? shortDate.format(new Date(b.date)) : ''].filter(Boolean).join(', ') : 'Pas encore couru' }}</span>
                </span>
                <span class="num pr">{{ b.time ? formatDuration(b.time) : '–' }}</span>
              </component>
            </div>
            <p v-if="fromGarmin" class="fine">Lus chez Garmin.</p>
          </section>
          <section class="col" aria-labelledby="race-title">
            <h2 id="race-title" class="eyebrow">Compétitions</h2>
            <ol v-if="races.length" class="lines">
              <li v-for="r in races" :key="r.id">
                <NuxtLink :to="`/activites/${r.id}`" class="line-row pr-row">
                  <span class="main">
                    <span>{{ r.title }}</span>
                    <span class="hint">{{ longDate.format(new Date(`${r.date}T12:00:00Z`)) }}, {{ formatKm(r.distanceKm) }} km à {{ r.pace }} /km</span>
                  </span>
                  <span class="num pr">{{ formatDuration(r.durationSec) }}</span>
                </NuxtLink>
              </li>
            </ol>
            <p v-else class="lead">Aucune compétition pour l’instant. Choisis le type « Course » sur Strava, ou commence son titre par « [RACE] » : elle apparaîtra ici.</p>
          </section>
        </div>
      </template>

      <template v-else>
        <h1 class="h1 h1--xl">Chaussures</h1>
        <div class="narrow">
          <ShoeList />
          <p v-if="!shoes.length" class="lead">Aucune paire trouvée dans tes courses. Associe tes chaussures à tes activités dans Strava : leur kilométrage et leur usure s’afficheront ici.</p>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.col {
  gap: 28px;
}

@media (min-width: 720px) {
  .cols {
    column-gap: 48px;
  }
}

.hero {
  display: flex;
  margin-top: 12px;
  align-items: flex-end;
  gap: 14px;
}

.big {
  margin: 0;
  font-size: 104px;
  line-height: 0.78;
}

.big span {
  font-size: 46px;
}

.hero-t {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
}

.streak {
  margin: 0;
}

.muted {
  color: var(--muted);
}

.stats {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 12px;
  margin: 0;
}

.stats > div {
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-end;
  gap: 6px;
}

.stats dt {
  font-size: 15px;
  color: var(--muted);
}

.stats dd {
  margin: 0;
  font-size: 42px;
}

.stats dd span {
  font-size: 22px;
  color: var(--muted);
}

.pr-row {
  min-height: 68px;
}

.main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.hint {
  font-size: 15px;
  font-weight: 400;
  color: var(--muted);
}

.pr {
  flex-shrink: 0;
  font-size: 28px;
}

.narrow {
  max-width: 640px;
}
</style>
