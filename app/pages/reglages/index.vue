<script setup lang="ts">
/*
 * Accueil des réglages : les notifications reçues, une ligne par rubrique (titre, état en une phrase), chacune
 * sur sa page, puis « À propos ». On y entre par l'avatar ; aucune rubrique dans la barre du bas.
 * Les anciennes adresses /reglages?onglet=… mènent à la bonne sous-page (shared/utils/nav.ts).
 */
import { ChevronRight } from 'lucide-vue-next'
import { legacyRedirect } from '#shared/utils/nav'

definePageMeta({
  middleware: [(to) => {
    const t = legacyRedirect(to.path, to.query)
    if (t) return navigateTo(t, { replace: true, redirectCode: 301 })
  }],
})

useHead({ title: 'Réglages · stravaXgarmin' })

const settings = useSettings()
const { current: theme } = useTheme()
const { permission, syncPermission, unread } = useNotifications()
const { current: appVersion, showHistory } = useUpdates()
const { accounts } = useAccounts()
const { active: demo, exit } = useDemo()
const { summary: health } = useHealth()
const convention = useConvention()
const { goalInfo } = useFitness()

// L'état gardé (lectures, autorisation des notifications) n'est connu qu'après l'hydratation
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
  syncPermission()
})
const healthErrors = computed(() => (mounted.value ? health.value.errors.length : 0))

const accountsLine = computed(() => {
  if (demo.value) return 'Mode démo, aucun compte connecté'
  const bits = [
    accounts.value.strava.connected ? 'Strava' : null,
    accounts.value.garmin.connected ? 'Garmin' : null,
    accounts.value.ai.connected ? (accounts.value.ai.name?.split(' · ')[0] ?? 'IA') : null,
  ].filter(Boolean)
  return bits.length ? `${bits.join(', ')} ${bits.length > 1 ? 'connectés' : 'connecté'}` : 'Aucun compte connecté'
})
const publishLine = computed(() =>
  [settings.value.autoSync ? 'Synchro automatique' : 'Synchro à la main', convention.enabled.value ? `[${convention.sources.value[0] ?? 'SOURCE'}] - Titre` : 'titres sans étiquette'].join(', '),
)
const zones = useZones()
const runnerLine = computed(() => {
  const z = zones.pick()
  const hr = z.from === 'garmin' ? 'Zones de ta montre' : z.from === 'strava' ? 'Zones de Strava' : z.maxHr ? `FC max ${z.maxHr} bpm` : 'FC max à préciser'
  const goal = goalInfo.value && !goalInfo.value.past ? `objectif J-${goalInfo.value.days}` : `chaussures ${settings.value.shoeLimitKm} km`
  return `${hr}, ${goal}`
})
const notifLine = computed(() => {
  const kinds = Object.values(settings.value.notify.kinds ?? {})
  const on = kinds.filter(Boolean).length
  const phone = mounted.value && settings.value.notify.system && permission.value === 'granted' ? 'Sur le téléphone' : 'Dans l’appli'
  return `${phone}, ${on} sur ${kinds.length} activées`
})
const SECTIONS = computed(() => [
  { to: '/notifications', title: 'Notifications reçues', line: mounted.value && unread.value ? `${unread.value} non ${unread.value > 1 ? 'lues' : 'lue'}` : 'Rien de nouveau', alert: false },
  { to: '/reglages/comptes', title: 'Comptes', line: healthErrors.value ? `${healthErrors.value} ${healthErrors.value > 1 ? 'lectures' : 'lecture'} en échec, à vérifier` : accountsLine.value, alert: healthErrors.value > 0 },
  { to: '/reglages/synchro', title: 'Titres et publication', line: publishLine.value, alert: false },
  { to: '/reglages/coureur', title: 'Coureur', line: runnerLine.value, alert: false },
  { to: '/reglages/notifications', title: 'Réglages des notifications', line: notifLine.value, alert: false },
  { to: '/reglages/apparence', title: 'Apparence', line: theme.value.label, alert: false },
])
</script>

<template>
  <div class="stack">
    <h1 class="h1 h1--xl">Réglages</h1>

    <nav class="lines" aria-label="Rubriques des réglages">
      <NuxtLink v-for="s in SECTIONS" :key="s.to" :to="s.to" class="line-row">
        <span class="main">
          <span>{{ s.title }}</span>
          <span class="hint" :class="{ warn: s.alert }">{{ s.line }}</span>
        </span>
        <ChevronRight class="go" :size="20" aria-hidden="true" />
      </NuxtLink>
    </nav>

    <section class="about" aria-labelledby="about-title">
      <h2 id="about-title" class="eyebrow">À propos</h2>
      <div class="lines">
        <button type="button" class="line-row" @click="showHistory">
          <span class="main"><span>Quoi de neuf</span><span class="hint">Version {{ appVersion }}</span></span>
          <ChevronRight class="go" :size="20" aria-hidden="true" />
        </button>
        <button v-if="demo" type="button" class="line-row" @click="exit">
          <span class="main"><span>Quitter la démo</span><span class="hint">Les données fictives disparaissent</span></span>
          <ChevronRight class="go" :size="20" aria-hidden="true" />
        </button>
      </div>
      <p class="fine">Aucune donnée stockée sur nos serveurs : tes réglages restent dans ce navigateur.</p>
    </section>
  </div>
</template>

<style scoped>
.line-row {
  min-height: 68px;
  text-align: left;
}

.main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.hint {
  font-size: 15px;
  font-weight: 400;
  color: var(--muted);
}

.warn {
  font-weight: 600;
  color: var(--ko);
}

.go {
  color: var(--muted);
}

.about {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}
</style>
