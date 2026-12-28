<script setup lang="ts">
/*
 * Une course en couloirs de piste. Séance reliée : le prévu à l'extérieur, le fait à l'intérieur, à la même
 * échelle de temps (on voit où elle s'est arrêtée). Sinon : ses tours, plus francs quand ils sont plus rapides.
 */
import { laneArc, runTracks } from '#shared/utils/lanes'
import type { Lap, StepResult } from '#shared/utils/compliance'

const props = defineProps<{ laps: Lap[]; steps?: StepResult[] | null; color: string; value: string; unit?: string; faded?: string }>()
const R = { out: 363, in: 309, w: 51 }
const t = computed(() => runTracks(lapProfile(props.laps, props.steps).bars, props.steps))
const linked = computed(() => t.value.planned.length > 0)
const r = computed(() => (linked.value ? R.in : R.out))
const label = computed(() =>
  linked.value
    ? `Séance prévue et séance faite, côte à côte${props.faded ? ` : ${props.value} efforts sur ${props.faded.slice(1)}` : ''}`
    : `La course tour par tour : ${props.laps.length} tours`,
)
</script>

<template>
  <TrackHero :value="value" :unit="unit" :faded="faded" :label="label">
    <path v-for="(p, i) in t.planned" :key="`p${i}`" :d="laneArc(R.out, p.a, p.b)" :stroke-width="R.w" :style="{ stroke: p.tone === 'effort' ? 'var(--calm-3)' : 'var(--calm-1)' }" />
    <path :d="laneArc(r, 0, 1)" :stroke-width="R.w" :style="{ stroke: 'var(--lane)' }" />
    <path
      v-for="(p, i) in t.done"
      :key="`d${i}`"
      class="done"
      :d="laneArc(r, p.a, p.b)"
      :stroke-width="R.w"
      :style="{ '--i': i, stroke: p.tone === 'calm' ? 'var(--calm-4)' : p.tier === undefined ? color : `color-mix(in oklab, ${color} ${LAP_TIER_MIX[p.tier]}%, var(--lane))` }"
    />
    <template v-if="linked">
      <text x="12" :y="390 - R.out + 8" class="plan">PRÉVU</text>
      <text x="12" :y="390 - R.in + 8" class="fait">FAIT</text>
    </template>
  </TrackHero>
</template>

<style scoped>
path {
  fill: none;
}

.done {
  animation: show 0.25s ease backwards;
  animation-delay: calc(120ms + var(--i) * 28ms);
}

@keyframes show {
  from {
    opacity: 0;
  }
}

text {
  font-family: var(--font-display);
  font-size: 23px;
  font-weight: 700;
}

.plan {
  fill: var(--ink);
}

.fait {
  fill: var(--on-primary);
}
</style>
