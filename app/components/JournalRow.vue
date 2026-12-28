<script setup lang="ts">
import { NuxtLink } from '#components'
/*
 * Une sortie dans le Journal : le jour, le titre, une mention à droite (à débriefer, issue, record, sinon
 * l'allure), et un couloir droit à la longueur de ses kilomètres, dans la teinte de son type. Un fractionné
 * montre ses tours rapides en blocs. « skipped » : une séance sautée, couloir vide.
 */
import type { WalkKind } from '#shared/utils/model'
import { WALK_LABELS, walkSpeed } from '#shared/utils/walks'
import type { Activity } from '~/composables/useActivities'

const props = defineProps<{ activity?: Activity & { walk?: WalkKind }; skipped?: { title: string; date: string }; max: number }>()
const { recordsOf } = useRecords()
const { toDebrief, get } = useDebriefs()
const convention = useConvention()

const weekday = new Intl.DateTimeFormat('fr-BE', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
const day = computed(() => weekday.format(new Date(`${props.activity?.localDate ?? props.skipped?.date}T12:00:00Z`)).replace('.', ''))
const title = computed(() => {
  const a = props.activity
  if (!a) return props.skipped?.title ?? ''
  return a.walk ? a.stravaName : displayTitle(a).title
})
const todo = computed(() => Boolean(props.activity && !props.activity.walk && toDebrief.value.some((x) => x.id === props.activity!.id)))
const note = computed(() => {
  const a = props.activity
  if (!a) return ''
  if (a.walk) return `${WALK_LABELS[a.walk]}, ${walkSpeed(a)} km/h`
  if (todo.value) return 'À débriefer'
  const d = get(a.id)
  const outcome = d?.status === 'done' ? d.outcome : null
  if (outcome === 'failed' || displayTitle(a).tags.includes(convention.failTag.value)) return 'Ratée'
  if (outcome === 'short') return 'Écourtée'
  const rec = recordsOf(a)[0]
  if (rec) return `Record ${rec.label}`
  return `${formatPace(a.durationSec, a.distanceKm)} /km`
})
/** Largeur peinte : la même échelle pour toute la liste, en laissant la place du nombre */
const width = computed(() => (props.activity ? `${Math.max(2, (props.activity.distanceKm / Math.max(props.max, 1)) * 78).toFixed(1)}%` : '0'))
/** Fractionné : ses tours, les rapides dans la teinte du type ; sinon un seul bloc */
const parts = computed(() => {
  const a = props.activity
  if (!a) return []
  const c = activityColor(a)
  if (a.type !== 'interval' || (a.laps?.length ?? 0) < 4) return [{ f: 1, c }]
  const out: { f: number; fast: boolean }[] = []
  for (const b of lapProfile(a.laps).bars) {
    const fast = b.tier >= 2
    const last = out[out.length - 1]
    if (last && !last.fast && !fast) last.f += b.sec
    else out.push({ f: b.sec, fast })
  }
  return out.map((p) => ({ f: p.f, c: p.fast ? c : 'var(--calm-3)' }))
})
</script>

<template>
  <component :is="activity ? NuxtLink : 'div'" v-bind="activity ? { to: activity.walk ? `/marches/${activity.id}` : `/activites/${activity.id}` } : {}" class="jr" :class="{ off: !activity }">
    <span class="top">
      <span class="day">{{ day }}</span>
      <span class="name">{{ title }}</span>
      <span class="note" :class="{ todo }">{{ note }}</span>
    </span>
    <span class="lane">
      <span v-if="activity" class="paint" :style="{ width }"><span v-for="(p, k) in parts" :key="k" :style="{ flexGrow: p.f, background: p.c }" /></span>
      <span class="num km">{{ activity ? `${formatKm(activity.distanceKm)} km` : 'Sautée' }}</span>
    </span>
  </component>
</template>

<style scoped>
.jr {
  display: block;
  padding: 9px 0;
}

.top {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.day {
  flex-shrink: 0;
  width: 52px;
  white-space: nowrap;
  font-size: 15px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.name {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.off .name {
  color: var(--muted);
}

.note {
  flex-shrink: 0;
  max-width: 45%;
  font-size: 15px;
  text-align: right;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.note.todo {
  color: var(--ink);
  font-weight: 600;
}

.lane {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 30px;
  margin-top: 7px;
  background: var(--lane);
}

.paint {
  display: flex;
  gap: 2px;
  height: 100%;
  transform-origin: left;
  animation: run 0.6s var(--ease-out) backwards;
}

.paint > span {
  flex-basis: 0;
  min-width: 1px;
}

@keyframes run {
  from {
    transform: scaleX(0);
  }
}

.km {
  font-size: 21px;
  white-space: nowrap;
}

.off .km {
  padding-left: 10px;
  color: var(--muted);
}
</style>
