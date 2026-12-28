<script setup lang="ts">
/* Charge : kilomètres par semaine sur 8 semaines, avec alerte si la hausse est trop rapide. */
import { TriangleAlert } from 'lucide-vue-next'

const { weeks, ramp } = useFitness()
const max = computed(() => Math.max(...weeks.value.map((w) => w.km), 1))
const any = computed(() => weeks.value.some((w) => w.km > 0))
</script>

<template>
  <section v-if="any" class="load" aria-labelledby="load-title">
    <div class="section-head">
      <h2 id="load-title" class="eyebrow">Kilomètres par semaine</h2>
      <span v-if="ramp" class="label">{{ ramp.pct > 0 ? '+' : '' }}{{ ramp.pct }} % sur 7 jours</span>
    </div>
    <ol class="bars">
      <li v-for="(w, i) in weeks" :key="w.from" :style="{ '--i': i }" :aria-label="`Semaine du ${w.label} : ${formatKm(w.km)} km`">
        <span class="v">{{ w.km ? Math.round(w.km) : '' }}</span>
        <span class="b" :class="{ now: w.current, off: !w.km }" :style="{ '--h': w.km ? Math.max(w.km / max, 0.08) : 0.04 }" />
        <span class="l">{{ w.label }}</span>
      </li>
    </ol>
    <p v-if="ramp?.high" class="alert" role="status">
      <TriangleAlert :size="18" aria-hidden="true" />
      <span>
        <strong>Risque de blessure : ta charge monte trop vite.</strong>
        {{ formatKm(ramp.now) }} km sur 7 jours, contre {{ formatKm(ramp.before) }} km par semaine d’habitude (+{{ ramp.pct }} %). Au-delà de +30 %, le corps n’a pas le temps de s’adapter : garde des footings faciles quelques jours.
      </span>
    </p>
  </section>
</template>

<style scoped>
.load {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bars {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 8px;
  height: 140px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bars li {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
  height: 100%;
  min-width: 0;
  text-align: center;
}

.v {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
}

.b {
  flex-shrink: 0;
  height: calc((100% - 56px) * var(--h));
  background: var(--calm-2);
  transform-origin: bottom;
  animation: grow 0.5s var(--ease-out) backwards;
  animation-delay: calc(80ms + var(--i) * 35ms);
}

.b.now {
  background: var(--ink);
}

.b.off {
  background: var(--lane);
}

.l {
  font-size: 13px;
  color: var(--muted);
  white-space: nowrap;
}

.alert {
  display: flex;
  gap: 12px;
  margin: 0;
  padding: 14px 16px;
  border: 2px solid var(--ko);
  border-radius: var(--r-card);
}

.alert svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--ko);
}
</style>
