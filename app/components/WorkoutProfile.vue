<script setup lang="ts">
/* Profil d'une séance : une barre par étape, largeur = durée, hauteur = intensité. */
import type { PlanSession } from '~/composables/usePlan'

const props = withDefaults(defineProps<{ blocks: PlanSession['blocks']; height?: number }>(), { height: 56 })

const COLORS = LAP_KIND_COLORS
const total = computed(() => props.blocks.reduce((s, b) => s + Math.max(b.sec, 1), 0) || 1)
</script>

<template>
  <div class="profile" :class="{ dense: blocks.length > 12 }" :style="{ height: `${height}px` }" aria-hidden="true">
    <span
      v-for="(b, i) in blocks"
      :key="i"
      class="bar"
      :class="`k-${b.kind}`"
      :style="{
        flexGrow: Math.max(b.sec, 1) / total,
        height: `${Math.round(Math.max(b.level, 0.12) * 100)}%`,
        '--c': COLORS[b.kind],
        '--i': i,
      }"
    />
  </div>
</template>

<style scoped>
/* Toujours dans sa boîte : avec beaucoup d'étapes (2 × 5 × 200 m), barres et écarts se resserrent au lieu de déborder */
.profile {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  width: 100%;
  min-width: 0;
  overflow: hidden;
}

.profile.dense {
  gap: 1px;
}

.bar {
  flex-basis: 0;
  min-width: 3px;
  border-radius: 0;
  background: var(--c);
  transform-origin: bottom;
  animation: grow 0.7s var(--ease-spring) backwards;
  animation-delay: calc(250ms + var(--i) * 25ms);
}

.dense .bar {
  min-width: 1px;
}
</style>
