<script setup lang="ts">
/*
 * Page d'une course, pensée pour le tapis : d'abord l'essentiel (la carte dehors, sinon la séance en couloirs,
 * prévu et fait ; le titre ; quatre chiffres ; le débrief ; le cardio en une barre), puis le détail replié
 * (étape par étape, kilomètres, tours). Ordinateur (à partir de 860 px) : deux colonnes.
 */
import { ChevronRight, Share2 } from 'lucide-vue-next'
import type { ZoneView } from '#shared/utils/zones'

const { recordsOf } = useRecords()
const { show } = useToast()
const plan = usePlan()
const convention = useConvention()
const { get: getDebrief, toDebrief } = useDebriefs()
const streams = useStreams()
const zones = useZones()

// Course ouverte par son adresse : jamais de 404 avant d'avoir rechargé l'état gardé et synchronisé
const { run: a, state } = useRunPage()

useHead({ title: () => `${a.value ? displayTitle(a.value).title : 'Course'} · stravaXgarmin` })

const records = computed(() => (a.value ? recordsOf(a.value) : []))
const typeColor = computed(() => (a.value ? RUN_TYPES[a.value.type].color : 'var(--accent-text)'))

/* ───── En-tête ───── */

// Vraie carte quand il y a un tracé GPS (ou en démo) ; jamais sur tapis
const hasMap = computed(() => Boolean(a.value && !a.value.indoor && (a.value.route || !a.value.stravaId)))
const laps = computed(() => a.value?.laps ?? [])
const title = computed(() => (a.value ? displayTitle(a.value) : { title: '', tags: [] }))
const failed = computed(() => title.value.tags.includes(convention.failTag.value))
const sources = computed(() => title.value.tags.filter((t) => t !== convention.failTag.value))
const dateLine = computed(() => (a.value ? [formatDay(a.value.startedAt), placeLabel(a.value), formatTime(a.value.startedAt)].filter(Boolean).join(' · ') : ''))
const stravaUrl = computed(() => (a.value?.stravaId ? `https://www.strava.com/activities/${a.value.stravaId}` : null))

/* ───── Séance reliée ───── */

const session = computed(() => (a.value ? plan.sessionFor(a.value) : null))
const result = computed(() => (a.value ? plan.resultFor(a.value) : null))
const sessionSteps = computed(() => {
  const s = session.value
  if (!s) return []
  return s.steps?.length ? s.steps : (parseWorkoutTitle(s.title)?.steps ?? [])
})
const debrief = computed(() => (a.value ? getDebrief(a.value.id) : null))
/** L'issue choisie dans le débrief passe avant celle proposée d'après les tours */
const outcome = computed(() => (debrief.value?.status === 'done' && debrief.value.outcome) || result.value?.outcome || null)
const debriefDone = computed(() => debrief.value?.status === 'done')
const debriefTodo = computed(() => Boolean(a.value) && toDebrief.value.some((x) => x.id === a.value!.id))
/** Séance à répétitions : « 5/8 » en grand ; sinon les kilomètres */
const reps = computed(() => (result.value?.basis === 'reps' && result.value.plannedReps ? { done: result.value.doneReps ?? 0, of: result.value.plannedReps } : null))
const subtitle = computed(() => {
  const r = a.value
  if (!r) return ''
  return [RUN_TYPES[r.type].label, session.value && outcome.value ? `séance ${OUTCOME_LABELS[outcome.value].toLowerCase()}` : ''].filter(Boolean).join(', ')
})

/* ───── Cardio : courbes chargées à l'ouverture ───── */

const stream = computed(() => (a.value ? streams.get(a.value.id) : null))
const hasHr = computed(() => Boolean(a.value && (a.value.avgHr > 0 || laps.value.some((l) => l.hr))))
const loadFailed = ref(false)
const restored = useRestored()
async function loadStream() {
  const r = a.value
  if (!r || !hasHr.value || stream.value || streams.isLoading(r.id)) return
  loadFailed.value = false
  const got = await streams.load(r)
  if (!got) loadFailed.value = true
}
/*
 * Chargement une fois l'état gardé rechargé (il remplace les courbes en mémoire) ; à nouveau si la
 * course change ou si ses courbes disparaissent, jamais en boucle après un échec (« Réessayer »).
 */
watch(
  () => [a.value?.id, restored.value, Boolean(stream.value)] as const,
  ([id, ready, have], old) => {
    if (id !== old?.[0]) loadFailed.value = false
    if (id && ready && !have && !loadFailed.value) loadStream()
  },
  { immediate: true },
)

/*
 * Zones : celles de la montre, sinon celles du compte Strava, lues avec la course (une fois l'état gardé
 * rechargé, comme les courbes). Tant que ces lectures ne sont pas finies, le bloc cardio attend : pas de
 * zones qui changent sous les yeux. Un seul essai par course et par visite : après un échec, les zones
 * de secours s'affichent, sans redemander à chaque fois que la liste des courses bouge (synchro, détails).
 */
let zonesAsked = ''
const zonesDone = ref(false)
/** Course courue avant un changement de zones : celles d'aujourd'hui par défaut, celles du jour à la demande */
const zoneView = ref<ZoneView>('current')
watch(
  () => a.value?.id,
  () => (zoneView.value = 'current'),
)
watch(
  () => [a.value?.id, restored.value, hasHr.value] as const,
  ([id, ready, hr]) => {
    if (!id || !ready || !hr || !a.value || zonesAsked === id) return
    zonesAsked = id
    zonesDone.value = false
    zones.load(a.value).finally(() => {
      if (zonesAsked === id) zonesDone.value = true
    })
  },
  { immediate: true },
)
const zonePick = computed(() => zones.pick(a.value, zoneView.value))

const cardioState = computed<'loading' | 'error' | 'none' | 'ready'>(() => {
  if (!hasHr.value) return 'none'
  if (stream.value) {
    if (!stream.value.hr?.length) return 'none'
    // Une fois l'essai de cette visite terminé, on affiche ce qu'on a : jamais d'attente sans fin
    return a.value && !zonesDone.value && zones.pending(a.value) ? 'loading' : 'ready'
  }
  if (loadFailed.value) return 'error'
  return 'loading'
})
/* Retour : vers l'écran d'où l'on vient (connu seulement dans le navigateur, après le montage) */
const back = ref(backTarget(null))
onMounted(() => (back.value = backTarget(window.history.state?.back)))
const hrSettings = '/reglages/coureur'

/* ───── Kilomètres ou tours ───── */

const splits = computed(() => a.value?.splits ?? [])
const showSplits = computed(() => splits.value.length > 1 && result.value?.basis !== 'reps')
// Tours : sans séance reliée, et seulement s'ils disent autre chose que les kilomètres
const showLaps = computed(() => laps.value.length > 1 && !session.value && !(showSplits.value && autoKmLaps(laps.value)))
const splitRange = computed(() => ({ min: Math.min(...splits.value), max: Math.max(...splits.value) }))
const splitH = (s: number) => {
  const { min, max } = splitRange.value
  return max === min ? 70 : Math.round(35 + ((max - s) / (max - min)) * 65)
}
const lapDist = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${formatKm(m / 1000)} km`)

/* ───── Partage ───── */

const sharing = ref(false)

/** Image au format story : tracé ou graphique de la séance, titre et chiffres, dans le style du thème. */
async function shareImage() {
  const r = a.value
  if (!r) return
  sharing.value = true
  try {
    const rec = records.value[0]
    // Sur tapis : jamais de tracé inventé
    const points = r.indoor ? [] : r.route ? decodePolyline(r.route) : r.stravaId ? [] : demoRoute(r.id, r.type)
    const blob = await renderRunImage({
      title: displayTitle(r).title,
      type: RUN_TYPES[r.type].label,
      typeColor: RUN_TYPES[r.type].color,
      date: `${formatDay(r.startedAt)}${placeLabel(r) ? ` · ${placeLabel(r)}` : ''}`,
      stats: [
        { label: 'Distance', value: formatKm(r.distanceKm), unit: 'km' },
        { label: 'Durée', value: formatDuration(r.durationSec) },
        { label: 'Allure', value: formatPace(r.durationSec, r.distanceKm), unit: '/km' },
        r.avgHr ? { label: 'Cardio', value: String(r.avgHr), unit: 'bpm' } : { label: 'Dénivelé', value: String(r.elevationM), unit: 'm' },
      ],
      highlight: rec ? `Record sur ${rec.label} : ${formatDuration(rec.time)}` : undefined,
      points,
      // Sans tracé (tapis, GPS absent) : la séance tour par tour, comme en haut de cette page. Jamais un cadre vide
      chart:
        points.length > 1
          ? null
          : shareChart({ laps: r.laps, steps: session.value ? result.value?.steps : null, stream: stream.value, splits: r.splits, distanceKm: r.distanceKm, durationSec: r.durationSec }),
    })
    const how = await shareOrDownload(blob, `course-${r.localDate}.png`, displayTitle(r).title)
    if (how === 'downloaded') show('Image de la course téléchargée')
  } catch (e) {
    if ((e as Error).name !== 'AbortError') show('Impossible de créer l’image')
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <div class="stack stack--wide detail">
    <RunPending v-if="state !== 'ready' || !a" :state="state === 'missing' ? 'missing' : 'loading'" />
    <template v-else>
      <div class="topbar">
        <BackLink :to="back.to" :label="back.label" />
        <div class="top-actions">
          <button type="button" class="icon-btn" :disabled="sharing" :aria-label="sharing ? 'Création de l’image…' : 'Partager en image'" @click="shareImage">
            <Share2 :size="21" aria-hidden="true" />
          </button>
          <a v-if="stravaUrl" :href="stravaUrl" target="_blank" rel="noopener" class="icon-btn" aria-label="Voir sur Strava (nouvel onglet)">
            <BrandMark brand="strava" :size="22" />
          </a>
        </div>
      </div>

      <div class="col-a">
        <div v-if="hasMap" class="map" :style="{ '--c': typeColor }">
          <ClientOnly>
            <RouteMap :activity="a" />
            <template #fallback><RouteTrace :activity="a" :width="1.6" :delay="200" /></template>
          </ClientOnly>
        </div>
        <RunTrack v-else-if="laps.length > 1" class="full" :laps="laps" :steps="session ? result?.steps : null" :color="typeColor" :value="reps ? String(reps.done) : formatKm(a.distanceKm)" :faded="reps ? `/${reps.of}` : undefined" :unit="reps ? undefined : 'km'" />

        <header class="head">
          <p class="kind"><span class="swatch" :style="{ '--c': typeColor }" aria-hidden="true" />{{ subtitle }}</p>
          <h1 class="name">{{ title.title }}</h1>
          <p class="label">{{ dateLine }}</p>
          <p v-if="sources.length || failed" class="tags">
            <span v-if="failed" class="tag">Ratée</span>
            <span v-for="s in sources" :key="s" class="tag">{{ s }}</span>
          </p>
        </header>

        <dl class="nums">
          <div><dt>km</dt><dd class="num">{{ formatKm(a.distanceKm) }}</dd></div>
          <div><dt>durée</dt><dd class="num">{{ formatDuration(a.durationSec) }}</dd></div>
          <div><dt>par km</dt><dd class="num">{{ formatPace(a.durationSec, a.distanceKm) }}</dd></div>
          <div v-if="a.avgHr"><dt>bpm</dt><dd class="num">{{ a.avgHr }}</dd></div>
          <div v-if="a.elevationM && !a.indoor"><dt>m de dénivelé</dt><dd class="num">{{ a.elevationM }}</dd></div>
        </dl>

        <p v-for="r in records" :key="r.key" class="record">
          <strong>Record sur {{ r.label }} : {{ formatDuration(r.time) }}</strong>
          <span v-if="r.previous"> {{ formatGain(r.previous - r.time) }} de mieux qu’avant ({{ formatDuration(r.previous) }})</span>
        </p>

        <DebriefSummary v-if="debriefDone" :activity="a" />
        <NuxtLink v-else :to="`/activites/${a.id}/debrief`" class="btn" :class="debriefTodo ? 'btn--primary' : 'btn--secondary'">
          {{ debrief?.status === 'draft' ? 'Reprendre le débrief' : 'Débriefer' }}
        </NuxtLink>
      </div>

      <div class="col-b">
        <CardioPanel
          :stream="stream"
          :state="cardioState"
          :zones="zonePick"
          :settings-to="hrSettings"
          :avg-hr="a.avgHr || null"
          :peak-hr="a.maxHr || null"
          @retry="loadStream"
          @view="zoneView = $event"
        />

        <div class="lines" :style="{ '--effort': typeColor }">
          <AppFold v-if="session" title="Étape par étape" :value="session.provider ?? ''">
            <PlanDone :session="session" :steps="sessionSteps" :result="result" :outcome="outcome" />
          </AppFold>
          <AppFold v-if="laps.length > 1" title="Tour par tour" :value="`${laps.length} tours`">
            <LapProfile :laps="laps" :steps="session ? result?.steps : null" :stream="stream" :color="typeColor" />
            <table v-if="showLaps" class="lap-table">
              <thead>
                <tr><th scope="col">Tour</th><th scope="col">Distance</th><th scope="col">Temps</th><th scope="col">Allure</th><th scope="col">FC</th></tr>
              </thead>
              <tbody>
                <tr v-for="(l, k) in laps" :key="k">
                  <td>{{ k + 1 }}</td>
                  <td>{{ lapDist(l.m) }}</td>
                  <td>{{ clock(l.sec) }}</td>
                  <td>{{ l.m > 0 && l.sec >= 10 ? paceText(l.sec, l.m).replace(' /km', '') : '—' }}</td>
                  <td>{{ l.hr ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </AppFold>
          <AppFold v-if="showSplits" title="Kilomètre par kilomètre" :value="`meilleur ${formatPace(splitRange.min, 1)}`">
            <ol class="split-bars" :style="{ '--n': splits.length }">
              <li v-for="(sp, k) in splits" :key="k" :style="{ '--k': k }" :aria-label="`Km ${k + 1} : ${formatPace(sp, 1)} par km`">
                <span class="sb" :class="{ best: sp === splitRange.min }" :style="{ height: `${splitH(sp)}%` }" />
                <span v-if="splits.length <= 14 || (k + 1) % 5 === 0" class="sk">{{ k + 1 }}</span>
              </li>
            </ol>
          </AppFold>
          <NuxtLink v-if="a.shoe" to="/progression?onglet=materiel" class="line-row">Chaussures<span class="val">{{ a.shoe.name }}, {{ Math.round(a.shoe.km) }} km <ChevronRight :size="20" aria-hidden="true" /></span></NuxtLink>
          <p v-if="a.garminName" class="line-row plain">Nom sur la montre<span class="val">{{ a.garminName }}</span></p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.detail {
  gap: 18px;
}

/* Le trait du bas de la courbe et celui du haut de la liste se confondent */
.col-b :deep(.cardio:has(.lines)) + .lines {
  margin-top: -25px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.top-actions {
  display: flex;
  gap: 4px;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  background: none;
  cursor: pointer;
}

.col-a,
.col-b {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.map {
  position: relative;
  aspect-ratio: 1 / 0.75;
  overflow: hidden;
  border-radius: var(--r-card);
  background: var(--surface);
}

.full {
  margin-inline: -20px;
  width: calc(100% + 40px);
}

.kind {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.name {
  margin: 6px 0 4px;
  font-size: 25px;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0 0;
}

.tag {
  padding: 3px 9px;
  border-radius: var(--r-pill);
  background: var(--surface-2);
  font-size: 14px;
  font-weight: 600;
}

.nums {
  display: flex;
  flex-wrap: wrap;
  gap: 16px min(4.6vw, 26px);
  margin: 0;
}

.nums > div {
  display: flex;
  flex-direction: column-reverse;
  gap: 5px;
}

.nums dt {
  font-size: 15px;
  color: var(--muted);
}

.nums dd {
  margin: 0;
  font-size: clamp(34px, 10.2vw, 40px);
}

.record {
  margin: 0;
  padding: 14px 16px;
  border: 2px solid var(--ink);
  border-radius: var(--r-card);
}

.record span {
  color: var(--muted);
}

.plain {
  margin: 0;
  cursor: default;
}

.plain .val {
  overflow-wrap: anywhere;
}

.split-bars {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 120px;
  margin: 0;
  padding: 0 0 22px;
  list-style: none;
}

.split-bars li {
  position: relative;
  flex: 1;
  display: flex;
  align-items: flex-end;
  height: 100%;
}

.sb {
  width: 100%;
  background: var(--calm-2);
}

.sb.best {
  background: var(--ink);
}

.sk {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -22px;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
}

.lap-table {
  width: 100%;
  margin-top: 16px;
  border-collapse: collapse;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.lap-table th {
  padding: 6px 4px;
  text-align: left;
  font-weight: 500;
  color: var(--muted);
}

.lap-table td {
  padding: 9px 4px;
  border-top: 1px solid var(--line);
}

@media (min-width: 720px) and (max-width: 859px) {
  .detail {
    max-width: 640px;
  }
}

@media (min-width: 860px) {
  .detail {
    display: grid;
    grid-template-columns: minmax(0, 460px) minmax(0, 1fr);
    align-content: start;
    align-items: start;
    gap: 20px 56px;
  }

  .topbar {
    grid-column: 1 / -1;
  }

  .full {
    margin: 0;
    width: 100%;
  }
}
</style>
