<script setup lang="ts">
/* Barre du bas : les trois onglets, celui de l'écran ouvert en plein. Les rubriques d'un écran sont dans l'écran. */
const { active } = useNav()
</script>

<template>
  <nav class="tabbar" aria-label="Navigation principale">
    <NuxtLink v-for="(t, i) in NAV" :key="t.to" :to="t.to" class="tab" :aria-current="i === active ? 'page' : undefined">{{ t.label }}</NuxtLink>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  z-index: 20;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  width: 100%;
  max-width: 480px;
  padding-bottom: env(safe-area-inset-bottom);
  border-top: 2px solid var(--tab-border);
  background: var(--tab-bg);
}

@media (min-width: 720px) {
  .tabbar {
    max-width: 920px;
  }
}

/* Ordinateur : la barre latérale prend le relais */
@media (min-width: 1080px) {
  .tabbar {
    display: none;
  }
}

.tab {
  display: grid;
  place-items: center;
  min-height: 56px;
  font-size: clamp(14px, 4.1vw, 16px);
  font-weight: 600;
  transition: background 0.15s ease, color 0.15s ease;
}

.tab[aria-current='page'] {
  background: var(--tab-active);
  color: var(--on-tab-active);
}

.tab:focus-visible {
  outline-offset: -4px;
}
</style>
