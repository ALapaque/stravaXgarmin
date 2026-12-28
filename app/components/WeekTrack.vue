<script setup lang="ts">
/*
 * La semaine en couloirs : un par séance, le premier jour à l'intérieur, dans la teinte de son type et à la
 * longueur de ses kilomètres (écrits au bout). Coche : fait ; couloir vide : séance sautée ou longueur inconnue.
 * Géométrie : shared/utils/lanes.ts.
 */
import { laneArc, laneShapes, lanesText, type WeekLane } from '#shared/utils/lanes'

const props = defineProps<{ lanes: WeekLane[]; value: string; unit?: string }>()
const S = 390
const rows = computed(() => {
  const shapes = laneShapes(props.lanes.map((l) => (l.state === 'skipped' ? 0 : l.km)))
  return props.lanes.map((l, i) => {
    const { r, w, end } = shapes[i]!
    const size = Math.min(25, w * 0.68)
    const y = S - r + size * 0.35
    const painted = end > 0
    const len = (end * r * Math.PI) / 2
    // Le nombre au bout, si le couloir peint a la place pour le jour, la coche et lui
    const roomy = len > size * (2.6 + 0.5 * l.amount.length + (l.state === 'done' ? 1 : 0))
    const e = (end * Math.PI) / 2 - (roomy ? 10 : -8) / r
    const rt = r - size * 0.35
    return {
      ...l, w: w - 3, size, y, painted,
      bed: laneArc(r, 0, 1), d: laneArc(r, 0, end),
      tick: `M${14 + size * 1.62} ${y - size * 0.34}l${size * 0.2} ${size * 0.24}l${size * 0.36} ${-size * 0.48}`,
      roomy,
      at: `translate(${(rt * Math.sin(e)).toFixed(2)} ${(S - rt * Math.cos(e)).toFixed(2)}) rotate(${((e * 180) / Math.PI).toFixed(2)})`,
    }
  })
})
const label = computed(() => (props.lanes.length ? `Ta semaine : ${lanesText(props.lanes)}` : 'Ta semaine : rien pour l’instant'))
</script>

<template>
  <TrackHero :value="value" :unit="unit" :label="label">
    <g v-for="(l, i) in rows" :key="l.id" :style="{ '--i': i }">
      <path class="bed" :d="l.bed" :stroke-width="l.w" />
      <path v-if="l.painted" class="paint" :d="l.d" :stroke-width="l.w" pathLength="1" :style="{ stroke: laneColor(l.type) }" />
      <text class="t" :class="{ off: !l.painted }" x="12" :y="l.y" :font-size="l.size">{{ l.day }}</text>
      <path v-if="l.state === 'done' && l.painted" class="tick" :d="l.tick" />
      <text v-if="l.painted && l.amount" class="t" :class="{ off: !l.roomy }" :transform="l.at" :text-anchor="l.roomy ? 'end' : 'start'" :font-size="l.size">{{ l.amount }}</text>
    </g>
    <path v-if="!rows.length" class="bed" :d="laneArc(362, 0, 1)" stroke-width="53" />
  </TrackHero>
</template>

<style scoped>
path {
  fill: none;
}

.bed {
  stroke: var(--lane);
}

/* Les couloirs se peignent l'un après l'autre, de l'intérieur vers l'extérieur */
.paint {
  stroke-dasharray: 1 1;
  animation: paint 0.7s var(--ease-out) backwards;
  animation-delay: calc(var(--i) * 70ms);
}

@keyframes paint {
  from {
    stroke-dashoffset: 1;
  }
}

.t {
  fill: var(--on-type);
  font-family: var(--font-display);
  font-weight: 700;
}

.t.off {
  fill: var(--muted);
}

.tick {
  stroke: var(--on-type);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
