<script setup lang="ts">
/*
 * En-tête des onglets : le titre et, à droite, l'avatar du coureur, qui ouvre les réglages (et les
 * notifications). Un point sur l'avatar signale des notifications non lues.
 * « small » : le titre en petit (Aujourd'hui, où le grand chiffre est celui de la séance).
 */
defineProps<{ title: string; small?: boolean }>()
const { unread } = useNotifications()
const { initial, masked } = useRunner()
// Les non-lues dépendent de l'état gardé, chargé après l'hydratation : affichées une fois la page montée
const mounted = ref(false)
onMounted(() => (mounted.value = true))
const count = computed(() => (mounted.value ? unread.value : 0))
</script>

<template>
  <header class="app-head">
    <h1 :class="small ? 'small' : 'h1 h1--xl'">{{ title }}</h1>
    <NuxtLink to="/reglages" class="avatar" :aria-label="count ? `Réglages et compte, ${count} notifications non lues` : 'Réglages et compte'">
      <span :class="{ masked }">{{ initial }}</span>
      <span v-if="count" class="dot" aria-hidden="true" />
    </NuxtLink>
  </header>
</template>

<style scoped>
.app-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.small {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
}

.avatar {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--primary);
  color: var(--on-primary);
  font-size: 17px;
  font-weight: 600;
}

/* Sur ordinateur, la barre latérale a déjà les réglages et les notifications */
@media (min-width: 1080px) {
  .avatar {
    display: none;
  }
}

.dot {
  position: absolute;
  top: -1px;
  right: -1px;
  width: 14px;
  height: 14px;
  border: 3px solid var(--bg);
  border-radius: 50%;
  background: var(--type-interval);
}

.masked {
  filter: blur(6px);
  user-select: none;
}
</style>
