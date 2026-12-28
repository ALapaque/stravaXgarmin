<script setup lang="ts">
/*
 * Échelle d'effort de 1 à 10 : dix cases à toucher, remplies jusqu'à la note, et la note en grand avec son mot.
 * Groupe de boutons radio : Tab entre dans le groupe, les flèches changent la valeur (Début, Fin aussi).
 */
const model = defineModel<number | null>({ required: true })
const props = withDefaults(defineProps<{ label?: string }>(), { label: 'Ton ressenti, de 1 à 10' })

const values = Array.from({ length: 10 }, (_, i) => i + 1)
const cells = ref<HTMLButtonElement[]>([])
// La case qui reçoit le focus au clavier : la valeur choisie, sinon la première
const focusable = computed(() => model.value ?? 1)

function pick(v: number, focus = false) {
  if (model.value !== v) {
    model.value = v
    // Petite vibration quand le téléphone le permet
    try {
      navigator.vibrate?.(8)
    } catch {
      /* ignore */
    }
  }
  if (focus) nextTick(() => cells.value[v - 1]?.focus())
}

function onKey(e: KeyboardEvent) {
  const cur = model.value ?? 0
  let next: number | null = null
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(10, cur + 1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, cur - 1 || 1)
  else if (e.key === 'Home') next = 1
  else if (e.key === 'End') next = 10
  if (next === null) return
  e.preventDefault()
  pick(next, true)
}

</script>

<template>
  <div class="rpe">
    <div v-if="model" class="readout" aria-hidden="true">
      <span class="num">{{ model }}</span>
      <span class="word">{{ RPE_LABELS[model] }}</span>
    </div>
    <div class="cells" role="radiogroup" :aria-label="props.label" @keydown="onKey">
      <button
        v-for="v in values"
        :key="v"
        ref="cells"
        type="button"
        role="radio"
        class="cell num"
        :class="{ on: model !== null && v <= model }"
        :aria-checked="v === model"
        :aria-label="`${v} sur 10, ${RPE_LABELS[v]}`"
        :tabindex="v === focusable ? 0 : -1"
        @click="pick(v)"
      >{{ v }}</button>
    </div>
    <div v-if="!model" class="ends" aria-hidden="true"><span>Très facile</span><span>Maximal</span></div>
  </div>
</template>

<style scoped>
.rpe {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.readout {
  display: flex;
  align-items: flex-end;
  gap: 14px;
}

.readout .num {
  font-size: 96px;
  line-height: 0.8;
}

.word {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.1;
}

.cells {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 3px;
}

.cell {
  height: 52px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: var(--lane);
  font-size: 22px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.cell.on {
  background: var(--primary);
  color: var(--on-primary);
}

.ends {
  display: flex;
  justify-content: space-between;
  margin-top: -6px;
  font-size: 14px;
  color: var(--muted);
}
</style>
