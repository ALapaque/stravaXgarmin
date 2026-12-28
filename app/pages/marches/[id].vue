<script setup lang="ts">
/*
 * Page d'une marche ou d'une randonnée : la carte, les chiffres et le cardio par zones. Ni débrief, ni allure,
 * ni records : une marche ne compte pas dans les chiffres de course (shared/utils/walks.ts).
 * Ouverte par son adresse, elle attend l'état gardé puis la synchro, comme la page d'une course.
 */
import { Heart, Mountain } from 'lucide-vue-next'
import { WALK_LABELS, walkSpeed } from '#shared/utils/walks'

const route = useRoute()
const { byId } = useWalks()
const { synced, syncing } = useSync()
const restored = useRestored()
const streams = useStreams()
const zones = useZones()

const a = computed(() => byId(String(route.params.id ?? '')))
const missing = computed(() => !a.value && restored.value && synced.value && !syncing.value)
useHead({ title: () => `${a.value?.stravaName ?? 'Marche'} · stravaXgarmin` })

const hasMap = computed(() => Boolean(a.value && !a.value.indoor && (a.value.route || !a.value.stravaId)))
const dateLine = computed(() => (a.value ? [formatDay(a.value.startedAt), placeLabel(a.value), formatTime(a.value.startedAt)].filter(Boolean).join(' · ') : ''))
const stravaUrl = computed(() => (a.value?.stravaId ? `https://www.strava.com/activities/${a.value.stravaId}` : null))

/* ───── Cardio : courbe et zones lues une fois à l'ouverture ───── */
const stream = computed(() => (a.value ? streams.get(a.value.id) : null))
const failed = ref(false)
const zonesDone = ref(false)
async function loadStream() {
  if (!a.value || stream.value) return
  failed.value = false
  failed.value = !(await streams.load(a.value))
}
let asked = ''
watch(
  () => [a.value?.id, restored.value] as const,
  ([id, ready]) => {
    if (!id || !ready || !a.value?.avgHr || asked === id) return
    asked = id
    zonesDone.value = false
    void loadStream()
    void zones.load(a.value).finally(() => (zonesDone.value = true))
  },
  { immediate: true },
)
const cardioState = computed<'loading' | 'error' | 'none' | 'ready'>(() => {
  if (!a.value?.avgHr) return 'none'
  if (!stream.value) return failed.value ? 'error' : 'loading'
  if (!stream.value.hr?.length) return 'none'
  return !zonesDone.value && zones.pending(a.value) ? 'loading' : 'ready'
})

const back = ref(backTarget(null))
onMounted(() => (back.value = backTarget(window.history.state?.back)))
</script>

<template>
  <div class="stack stack--wide outing" :style="{ '--c': WALK_COLOR }">
    <RunPending v-if="!a" :state="missing ? 'missing' : 'loading'" noun="marche" />
    <template v-else>
      <div class="topbar">
        <BackLink :to="back.to" :label="back.label" />
        <a v-if="stravaUrl" :href="stravaUrl" target="_blank" rel="noopener" class="card icon-btn" aria-label="Voir sur Strava (nouvel onglet)">
          <BrandMark brand="strava" :size="22" />
        </a>
      </div>

      <div class="cols-2">
        <div class="stack side">
          <section class="card hero">
            <div v-if="hasMap" class="map">
              <ClientOnly>
                <RouteMap :activity="a" />
                <template #fallback><RouteTrace :activity="a" :width="1.6" :delay="200" /></template>
              </ClientOnly>
            </div>
            <div class="hero-text">
              <p class="eyebrow kind">{{ WALK_LABELS[a.walk] }}</p>
              <h1 class="h1">{{ a.stravaName }}</h1>
              <p class="label">{{ dateLine }}</p>
            </div>
          </section>

          <dl class="kpis">
            <div class="card kpi">
              <dt class="eyebrow">Distance</dt>
              <dd class="num">{{ formatKm(a.distanceKm) }}<span class="unit">km</span></dd>
            </div>
            <div class="card kpi">
              <dt class="eyebrow">Durée</dt>
              <dd class="num">{{ formatDuration(a.durationSec) }}</dd>
            </div>
            <div class="card kpi">
              <dt class="eyebrow">Vitesse</dt>
              <dd class="num">{{ walkSpeed(a) }}<span class="unit">km/h</span></dd>
            </div>
            <div v-if="!a.indoor" class="card kpi">
              <dt class="eyebrow"><Mountain :size="12" aria-hidden="true" /> Dénivelé</dt>
              <dd class="num">{{ a.elevationM }}<span class="unit">m</span></dd>
            </div>
            <div v-if="a.avgHr" class="card kpi" :class="{ 'kpi--span': !a.indoor }">
              <dt class="eyebrow"><Heart :size="12" aria-hidden="true" /> Cardio</dt>
              <dd class="num">{{ a.avgHr }}<span class="unit">bpm moy.</span><span v-if="a.maxHr" class="unit">· max {{ a.maxHr }}</span></dd>
            </div>
          </dl>
        </div>

        <div class="stack side">
          <CardioPanel :stream="stream" :state="cardioState" :zones="zones.pick(a)" noun="marche" settings-to="/reglages/coureur" :avg-hr="a.avgHr || null" :peak-hr="a.maxHr || null" @retry="loadStream" />
          <p class="fine">Tes marches ne comptent pas dans tes chiffres de course : ni kilomètres, ni allure, ni records.</p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.outing,
.side {
  gap: 14px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--r-btn);
}

.icon-btn > * {
  position: relative;
  z-index: 1;
}

.cols-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 14px;
}

.side {
  min-width: 0;
}

.hero {
  overflow: hidden;
}

.map {
  position: relative;
  aspect-ratio: 1 / 0.8;
}

.hero-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px;
}

.hero-text .h1 {
  font-size: 28px;
  overflow-wrap: anywhere;
}

.kind {
  color: var(--c);
}

.kpis {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 0;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  min-width: 0;
  container-type: inline-size;
}

.kpi--span {
  grid-column: 1 / -1;
}

.kpi dt {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.kpi dd {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  font-size: min(28px, 21cqi);
}

.unit {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--muted);
}

@media (min-width: 720px) and (max-width: 859px) {
  .outing {
    max-width: 680px;
  }
}

@media (min-width: 860px) {
  .cols-2 {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    gap: 24px;
  }
}
</style>
