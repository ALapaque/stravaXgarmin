<script setup lang="ts">
/*
 * Page d'une marche ou d'une randonnée : la carte, les chiffres et le cardio par zones. Ni débrief, ni allure,
 * ni records : une marche ne compte pas dans les chiffres de course (shared/utils/walks.ts).
 * Ouverte par son adresse, elle attend l'état gardé puis la synchro, comme la page d'une course.
 */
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
  <div class="stack stack--wide outing">
    <RunPending v-if="!a" :state="missing ? 'missing' : 'loading'" noun="marche" />
    <template v-else>
      <div class="topbar">
        <BackLink :to="back.to" :label="back.label" />
        <a v-if="stravaUrl" :href="stravaUrl" target="_blank" rel="noopener" class="icon-btn" aria-label="Voir sur Strava (nouvel onglet)">
          <BrandMark brand="strava" :size="22" />
        </a>
      </div>

      <div class="side">
        <div v-if="hasMap" class="map">
          <ClientOnly>
            <RouteMap :activity="a" />
            <template #fallback><RouteTrace :activity="a" :width="1.6" :delay="200" /></template>
          </ClientOnly>
        </div>
        <header>
          <p class="kind"><span class="swatch" :style="{ '--c': WALK_COLOR }" aria-hidden="true" />{{ WALK_LABELS[a.walk] }}</p>
          <h1 class="name">{{ a.stravaName }}</h1>
          <p class="label">{{ dateLine }}</p>
        </header>
        <dl class="nums">
          <div><dt>km</dt><dd class="num">{{ formatKm(a.distanceKm) }}</dd></div>
          <div><dt>durée</dt><dd class="num">{{ formatDuration(a.durationSec) }}</dd></div>
          <div><dt>km/h</dt><dd class="num">{{ walkSpeed(a) }}</dd></div>
          <div v-if="a.avgHr"><dt>bpm</dt><dd class="num">{{ a.avgHr }}</dd></div>
          <div v-if="!a.indoor"><dt>m de dénivelé</dt><dd class="num">{{ a.elevationM }}</dd></div>
        </dl>
      </div>

      <div class="side">
        <CardioPanel :stream="stream" :state="cardioState" :zones="zones.pick(a)" noun="marche" settings-to="/reglages/coureur" :avg-hr="a.avgHr || null" :peak-hr="a.maxHr || null" @retry="loadStream" />
        <p class="fine">Tes marches ne comptent pas dans tes chiffres de course : ni kilomètres, ni allure, ni records.</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.outing {
  gap: 24px;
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
}

.side {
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

.kind {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-weight: 600;
}

.name {
  margin: 6px 0 4px;
  font-size: 25px;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.nums {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 28px;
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

@media (min-width: 720px) and (max-width: 859px) {
  .outing {
    max-width: 640px;
  }
}

@media (min-width: 860px) {
  .outing {
    display: grid;
    grid-template-columns: minmax(0, 460px) minmax(0, 1fr);
    align-items: start;
    gap: 20px 56px;
  }

  .topbar {
    grid-column: 1 / -1;
  }
}
</style>
