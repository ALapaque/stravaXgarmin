<script setup lang="ts">
/*
 * Plan suivi semaine par semaine : une colonne par semaine (lundi → dimanche), empilée de bas en haut
 * en séances faites, écourtées, ratées, sautées. Jamais la couleur seule : chaque issue a sa matière
 * (pleine, rayée, grise, creuse), la légende donne les totaux, chaque colonne a son libellé
 * « faites / prévues », son détail au survol et au focus, et une phrase complète pour les lecteurs d'écran.
 */
import type { AdherenceWeek } from '#shared/utils/planmatch'

const props = defineProps<{ weeks: AdherenceWeek[] }>()

const KINDS = [
  { key: 'done', label: 'Faites' },
  { key: 'short', label: 'Écourtées' },
  { key: 'failed', label: 'Ratées' },
  { key: 'skipped', label: 'Sautées' },
] as const

const max = computed(() => Math.max(...props.weeks.map((w) => w.planned), 1))
const totals = computed(() => Object.fromEntries(KINDS.map((k) => [k.key, props.weeks.reduce((s, w) => s + w[k.key], 0)])) as Record<(typeof KINDS)[number]['key'], number>)
const day = new Intl.DateTimeFormat('fr-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const label = (w: AdherenceWeek) => {
  const d = new Date(`${w.from}T12:00:00Z`)
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`
}
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`
function detail(w: AdherenceWeek) {
  if (!w.planned) return 'Aucune séance prévue'
  return KINDS.filter((k) => w[k.key]).map((k) => `${w[k.key]} ${k.label.toLowerCase().replace(/s$/, w[k.key] > 1 ? 's' : '')}`).join(' · ')
}
const aria = (w: AdherenceWeek, current: boolean) =>
  `Semaine du ${day.format(new Date(`${w.from}T12:00:00Z`))}${current ? ' (en cours)' : ''} : ${w.planned ? `${w.done} sur ${plural(w.planned, 'séance prévue', 'séances prévues')}, ${detail(w)}` : 'aucune séance prévue'}`
</script>

<template>
  <section class="chart" aria-labelledby="adh-title">
    <div class="section-head">
      <h2 id="adh-title" class="eyebrow">Semaine par semaine</h2>
      <span class="label">faites / prévues</span>
    </div>

    <ol class="cols-chart">
      <li
        v-for="(w, i) in weeks"
        :key="w.from"
        class="wk"
        :class="{ now: i === weeks.length - 1, empty: !w.planned }"
        :style="{ '--i': i }"
        tabindex="0"
        role="img"
        :aria-label="aria(w, i === weeks.length - 1)"
      >
        <span class="tot num" aria-hidden="true">{{ w.planned ? `${w.done}/${w.planned}` : '–' }}</span>
        <span class="zone" aria-hidden="true">
          <span v-if="w.planned" class="stack-bar" :style="{ height: `${(Math.max(w.planned, 0) / max) * 100}%` }">
            <template v-for="k in KINDS" :key="k.key">
              <span v-if="w[k.key]" class="seg" :class="`seg--${k.key}`" :style="{ flexGrow: w[k.key] }" />
            </template>
          </span>
          <span v-if="!w.planned" class="none" />
        </span>
        <span class="l" aria-hidden="true">{{ i === weeks.length - 1 ? 'auj.' : label(w) }}</span>
        <span class="tip card" aria-hidden="true">
          <strong>Semaine du {{ day.format(new Date(`${w.from}T12:00:00Z`)) }}</strong>
          <span>{{ detail(w) }}</span>
        </span>
      </li>
    </ol>

    <ul class="legend">
      <li v-for="k in KINDS" :key="k.key">
        <span class="sw seg" :class="`seg--${k.key}`" aria-hidden="true" />
        {{ k.label }}
        <strong class="num">{{ totals[k.key] }}</strong>
      </li>
    </ul>

  </section>
</template>

<style scoped>
.chart {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cols-chart {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 8px;
  height: 176px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.wk {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  min-width: 0;
}

.tot {
  font-size: 18px;
  text-align: center;
}

.empty .tot {
  color: var(--muted);
}

.zone {
  flex: 1;
  display: flex;
  align-items: flex-end;
  min-height: 0;
}

.stack-bar {
  display: flex;
  flex-direction: column-reverse;
  gap: 3px;
  width: 100%;
  transform-origin: bottom;
  animation: grow 0.5s var(--ease-out) backwards;
  animation-delay: calc(80ms + var(--i) * 35ms);
}

.seg {
  display: block;
  flex-basis: 0;
  min-height: 6px;
}

.seg--done {
  background: var(--ink);
}

/* Écourtée : rayée, lisible sans la teinte */
.seg--short {
  background: repeating-linear-gradient(135deg, var(--calm-4) 0 3px, var(--calm-2) 3px 6px);
}

.seg--failed {
  background: var(--calm-2);
}

.seg--skipped {
  border: 2px solid var(--calm-1);
}

.none {
  width: 100%;
  height: 3px;
  background: var(--lane);
}

.l {
  font-size: 13px;
  text-align: center;
  color: var(--muted);
  white-space: nowrap;
}

.now .l {
  font-weight: 700;
  color: var(--ink);
}

/* Détail au survol et au focus */
.tip {
  position: absolute;
  bottom: calc(100% - 4px);
  left: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  width: max-content;
  max-width: 190px;
  padding: 8px 10px;
  border: 1px solid var(--line-strong);
  font-size: 14px;
  opacity: 0;
  pointer-events: none;
}

.wk:nth-child(n + 5) .tip {
  left: auto;
  right: 0;
}

.wk:hover .tip,
.wk:focus-visible .tip {
  opacity: 1;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 15px;
  color: var(--muted);
}

.legend li {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.legend strong {
  font-size: 18px;
  color: var(--ink);
}

.sw {
  flex: none;
  width: 14px;
  height: 14px;
}
</style>
