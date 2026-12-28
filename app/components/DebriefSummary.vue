<script setup lang="ts">
/* Débrief terminé, en résumé : issue, ressenti, note, publié ou gardé pour soi, et « Modifier ». */
import type { Activity } from '~/composables/useActivities'

const props = defineProps<{ activity: Activity }>()
const { get } = useDebriefs()
const { isPublished } = useActivities()

const d = computed(() => get(props.activity.id))
const published = computed(() => Boolean(d.value?.publishedAt) || isPublished(props.activity.id, 'debrief'))
</script>

<template>
  <section v-if="d?.status === 'done'" class="dsum" aria-labelledby="dsum-title">
    <span v-if="d.rpe" class="num rpe" :aria-label="`Effort ${d.rpe} sur 10`">{{ d.rpe }}</span>
    <div class="main">
      <h2 id="dsum-title" class="t">{{ [d.outcome ? OUTCOME_LABELS[d.outcome] : 'Débrief fait', d.rpe ? RPE_LABELS[d.rpe]?.toLowerCase() : ''].filter(Boolean).join(', ') }}</h2>
      <p v-if="d.note" class="note">{{ d.note }}</p>
      <p class="label">{{ published ? 'Débrief publié sur Strava' : 'Débrief gardé pour toi' }}</p>
    </div>
    <NuxtLink :to="`/activites/${activity.id}/debrief`" class="link">Modifier</NuxtLink>
  </section>
</template>

<style scoped>
.dsum {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 0;
  border-block: 1px solid var(--line);
}

.rpe {
  font-size: 56px;
  line-height: 0.85;
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.t {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.note {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.link {
  flex-shrink: 0;
  padding: 0;
  line-height: 1.6;
}
</style>
