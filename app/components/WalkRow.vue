<script setup lang="ts">
/* Une marche ou une randonnée dans le Journal : comme une course, sans allure ni débrief, avec son étiquette. */
import { ChevronRight } from 'lucide-vue-next'
import { WALK_LABELS, walkSpeed, type Walk } from '#shared/utils/walks'

defineProps<{ walk: Walk }>()
const shortDate = new Intl.DateTimeFormat('fr-BE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Brussels' })
</script>

<template>
  <NuxtLink :to="`/marches/${walk.id}`" class="row walk" :style="{ '--c': WALK_COLOR }">
    <span class="thumb"><RunThumb :activity="walk" /></span>
    <span class="row__main">
      <span class="title">{{ walk.stravaName }}</span>
      <span class="meta">
        <span>{{ shortDate.format(new Date(walk.startedAt)) }}</span>
        <span class="num-s">{{ formatKm(walk.distanceKm) }} km</span>
        <span class="num-s">{{ walkSpeed(walk) }} km/h</span>
      </span>
      <span class="tags"><span class="tag">{{ WALK_LABELS[walk.walk] }}</span></span>
    </span>
    <ChevronRight class="go" :size="18" aria-hidden="true" />
  </NuxtLink>
</template>

<style scoped>
.walk {
  gap: 14px;
  padding: 12px 14px;
}

.thumb {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  padding: 9px 8px;
  border-radius: var(--r-ctrl);
  background:
    radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--c) 22%, transparent), transparent 70%),
    var(--surface-2);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 25%, transparent);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  white-space: nowrap;
  font-size: 13px;
  color: var(--muted);
}

.num-s {
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
  font-weight: 600;
}

.tags {
  display: flex;
  margin-top: 5px;
}

.tag {
  padding: 2px 8px;
  border-radius: var(--r-pill);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 15%, transparent);
}

.go {
  flex-shrink: 0;
  color: var(--muted);
  transition: transform 0.2s var(--ease-out);
}

.walk:hover .go {
  transform: translateX(3px);
}
</style>
