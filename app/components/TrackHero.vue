<script setup lang="ts">
/*
 * Le quart de piste et son grand chiffre, posé sur le terrain. Le dessin vient de l'emplacement par défaut (des
 * couloirs en SVG, repère de 390 × 390) ; le chiffre s'ajuste à sa longueur pour ne jamais toucher les couloirs.
 */
const props = defineProps<{ value: string; unit?: string; label: string; faded?: string }>()
// Largeur libre au ras du sol : un peu plus de la moitié du dessin, moins l'unité
const fit = computed(() => {
  const n = [...props.value + (props.faded ?? '')].reduce((t, c) => t + (/[,.:’ 1]/.test(c) ? 0.26 : 0.47), 0)
  const room = 51 - (props.unit ? props.unit.length * 3.4 + 2 : 0)
  return Math.min(35, room / Math.max(n, 0.4)).toFixed(2)
})
</script>

<template>
  <div class="track">
    <svg viewBox="0 0 390 390" role="img" :aria-label="label"><slot /></svg>
    <p class="big" :style="{ '--fit': fit }">
      <span class="num">{{ value }}<span v-if="faded" class="faded">{{ faded }}</span></span><span v-if="unit" class="unit">{{ unit }}</span>
    </p>
  </div>
</template>

<style scoped>
.track {
  container-type: inline-size;
  position: relative;
  width: 100%;
  max-width: 460px;
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.big {
  position: absolute;
  left: 20px;
  bottom: 0;
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 0;
  white-space: nowrap;
}

.big .num {
  font-size: calc(var(--fit) * 1cqi);
  line-height: 0.8;
}

.faded {
  color: var(--line-strong);
}

.unit {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  font-size: 8.2cqi;
  line-height: 0.8;
}
</style>
