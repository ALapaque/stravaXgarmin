<script setup lang="ts">
/*
 * Journal : « qu'est-ce que j'ai fait, qu'est-ce qui m'attend ? ». Deux rubriques :
 * - Fait : courses, marches et séances sautées, semaine par semaine, chacune dans son couloir ;
 * - À venir : le plan détaillé (PlanUpcoming).
 * Regroupement par semaine : journalWeeks() (shared/utils/journal.ts).
 */
import { journalWeeks } from '#shared/utils/journal'

useHead({ title: 'Journal · stravaXgarmin' })

const { sorted: activities, byId } = useActivities()
const { walks, byId: walkById } = useWalks()
const { accounts } = useAccounts()
const { active: demo } = useDemo()
const { list: plan, done } = usePlan()

const TABS = [{ id: 'tout', label: 'Fait' }, { id: 'a-venir', label: 'À venir' }] as const
const { tab, direction } = useTab(['tout', 'a-venir'] as const, 'tout')

const sessions = computed(() => plan.value.filter((s) => !s.synthetic))
const weeks = computed(() => journalWeeks({ today: TODAY, runs: activities.value, walks: walks.value, sessions: sessions.value, done: done.value }))
/** La plus longue sortie de la liste donne l'échelle de tous les couloirs */
const max = computed(() => Math.max(10, ...activities.value.map((a) => a.distanceKm), ...(walks.value ?? []).map((w) => w.distanceKm)))
</script>

<template>
  <div class="stack stack--wide journal">
    <AppHeader title="Journal" />

    <ConnectPrompt v-if="!activities.length && !walks.length && !accounts.strava.connected && !demo" />

    <template v-else>
      <div class="segmented" role="group" aria-label="Rubriques du journal">
        <button v-for="t in TABS" :key="t.id" type="button" :aria-pressed="tab === t.id" @click="tab = t.id">{{ t.label }}</button>
      </div>

      <Transition :name="`tab-${direction}`" mode="out-in">
        <div v-if="tab === 'tout'" key="tout" class="panel weeks">
          <section v-for="w in weeks" :key="w.from" class="wk" :aria-label="w.label">
            <header class="wk-head">
              <h2 class="h2">{{ w.label }}</h2>
              <p v-if="w.runs" class="num wk-km">{{ formatKm(w.km) }} km</p>
            </header>
            <p v-if="w.planned" class="label">{{ w.done }} {{ w.planned > 1 ? 'séances faites' : 'séance faite' }} sur {{ w.planned }}</p>
            <template v-for="it in w.items" :key="it.kind + it.id">
              <JournalRow v-if="it.kind === 'run' && byId(it.id)" :activity="byId(it.id)!" :max="max" />
              <JournalRow v-else-if="it.kind === 'walk' && walkById(it.id)" :activity="walkById(it.id)!" :max="max" />
              <JournalRow v-else-if="it.kind === 'skipped'" :skipped="it" :max="max" />
            </template>
            <p v-if="!w.items.length" class="label quiet">Aucune sortie.</p>
          </section>
          <p v-if="!weeks.length" class="lead">Aucune course sur les 60 derniers jours. Dès qu’une course arrive sur Strava, elle apparaîtra ici.</p>
        </div>

        <div v-else key="a-venir" class="panel">
          <PlanUpcoming />
        </div>
      </Transition>
    </template>
  </div>
</template>

<style scoped>
.weeks {
  gap: 30px;
  padding-top: 10px;
}

.wk {
  min-width: 0;
}

.wk-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.wk-km {
  margin: 0;
  font-size: 25px;
  white-space: nowrap;
}

.quiet {
  padding-top: 6px;
}

@media (min-width: 1080px) {
  .weeks {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: 40px 56px;
  }
}
</style>
