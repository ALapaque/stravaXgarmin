<script setup lang="ts">
/* Apparence : claire, sombre, ou celle du téléphone. */
useHead({ title: 'Apparence · stravaXgarmin' })

const { theme, themes } = useTheme()
</script>

<template>
  <div class="stack">
    <BackLink to="/reglages" label="Réglages" />
    <h1 class="h1">Apparence</h1>

    <div class="lines" role="radiogroup" aria-label="Apparence de l’appli">
      <label v-for="t in themes" :key="t.id" class="line-row">
        <span class="main"><span>{{ t.label }}</span><span class="hint">{{ t.description }}</span></span>
        <input v-model="theme" type="radio" name="theme" :value="t.id">
      </label>
    </div>

    <section class="legend" aria-labelledby="colors-title">
      <h2 id="colors-title" class="eyebrow">Les couleurs des séances</h2>
      <ul>
        <li v-for="(t, id) in RUN_TYPES" :key="id"><span class="swatch" :style="{ '--c': t.color }" aria-hidden="true" />{{ t.label }}</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.line-row {
  min-height: 68px;
  cursor: pointer;
}

.main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hint {
  font-size: 15px;
  font-weight: 400;
  color: var(--muted);
}

input {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  accent-color: var(--ink);
}

.legend ul {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 16px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>
