<script setup lang="ts">
/* Issue de la séance : faite, écourtée ou ratée, en un sélecteur (groupe radio). */
import type { Outcome } from '#shared/utils/compliance'

const model = defineModel<Outcome>({ required: true })
defineProps<{ label?: string }>()
const OPTIONS: Outcome[] = ['done', 'short', 'failed']
const uid = useId()
</script>

<template>
  <div class="segmented" role="radiogroup" :aria-label="label ?? 'Issue de la séance'">
    <label v-for="o in OPTIONS" :key="o" class="opt" :class="{ on: model === o }">
      <input v-model="model" class="sr-only" type="radio" :name="`outcome-${uid}`" :value="o">{{ OUTCOME_LABELS[o] }}
    </label>
  </div>
</template>

<style scoped>
.opt {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 46px;
  font-weight: 600;
  cursor: pointer;
}

.opt.on {
  background: var(--primary);
  color: var(--on-primary);
}

.opt:has(:focus-visible) {
  outline: 2px solid var(--focus);
  outline-offset: -6px;
}

.opt.on:has(:focus-visible) {
  outline-color: var(--on-primary);
}
</style>
