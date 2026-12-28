<script setup lang="ts">
/* Une ligne qui se déplie : le détail reste à portée sans charger l'écran. */
import { ChevronDown } from 'lucide-vue-next'

defineProps<{ title: string; value?: string; open?: boolean }>()
</script>

<template>
  <details class="fold" :open="open">
    <summary class="line-row">{{ title }}<span class="val">{{ value }} <ChevronDown class="chev" :size="20" aria-hidden="true" /></span></summary>
    <div class="fold-in"><slot /></div>
  </details>
</template>

<style scoped>
summary {
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

.chev {
  transition: transform 0.2s ease;
}

.fold[open] > summary .chev {
  transform: rotate(180deg);
}

.fold-in {
  padding: 6px 0 22px;
}
</style>
