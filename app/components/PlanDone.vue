<script setup lang="ts">
/*
 * Prévu ↔ réalisé d'une course reliée à une séance : en tête la séance et son résultat ;
 * puis chaque étape, prévu → fait. Les répétitions sont regroupées (« 8 × 400 m, récup 1 min ») avec une
 * pastille par effort (son temps, « fait », entamé ou pas fait en hachures) et le détail à déplier.
 * Une étape dont les chiffres ne viennent pas des tours de la montre (exact faux) n'affiche que « fait ».
 * Regroupement : shared/utils/runchart.ts (groupSteps, stepDone).
 */
import { Check, ChevronDown } from 'lucide-vue-next'
import type { Outcome, PlanComparison, StepResult } from '#shared/utils/compliance'
import type { PlanSession } from '#shared/utils/model'
import type { PlanStep } from '#shared/utils/workout'

const props = defineProps<{ session: PlanSession; steps: PlanStep[]; result: PlanComparison | null; outcome: Outcome | null }>()

const KIND_COLORS = LAP_KIND_COLORS

const results = computed(() => props.result?.steps ?? [])
const rows = computed(() => groupSteps(props.steps, results.value))
/** Sans regroupement possible : les étapes à plat */
const flat = computed(() => {
  let effort = 0
  let rec = 0
  return results.value.map((r) => ({
    label: r.kind === 'interval' ? `Effort ${++effort}` : r.kind === 'recovery' ? `Récup ${++rec}` : stepLabel(r.kind),
    planned: plannedAmount(r.planned),
    result: r,
  }))
})
const open = ref<Record<number, boolean>>({})
const state = (r: StepResult) => (r.done ? 'done' : r.fraction > 0 ? 'partial' : 'missed')
const effortText = (r: StepResult) => (r.done && r.exact && r.actual ? clock(r.actual.sec) : '')
const effortLabel = (label: string, r: StepResult) => `${label} : ${stepDone(r)}`
</script>

<template>
  <section class="pd" aria-label="Prévu et réalisé, étape par étape">
    <p class="sum">{{ steps.length ? stepsSummary(steps) : session.title }}</p>
    <p v-if="result" class="label">{{ result.summary }}<template v-if="outcome">. Séance {{ OUTCOME_LABELS[outcome].toLowerCase() }}.</template></p>

    <p v-if="!results.length" class="fine">Pas de tours sur cette course : impossible de comparer étape par étape.</p>

    <ol v-else-if="rows" class="steps">
      <li v-for="(row, i) in rows" :key="i" class="st" :class="row.type === 'step' ? state(row.result) : 'repeat'">
        <template v-if="row.type === 'step'">
          <span class="mk" :style="{ '--c': KIND_COLORS[row.result.kind] }" aria-hidden="true" />
          <span class="st-main">
            <span class="st-name">{{ row.label }} <span class="st-plan">· {{ row.planned }}</span></span>
            <span class="st-done"><span class="arrow" aria-hidden="true">→</span> {{ stepDone(row.result) }}</span>
          </span>
        </template>
        <template v-else>
          <span class="mk mk--rep" :style="{ '--c': KIND_COLORS.interval }" aria-hidden="true" />
          <span class="st-main">
            <span class="st-name">{{ row.label }}</span>
            <span class="pills" role="list" :aria-label="`${row.efforts.filter((e) => e.result.done).length} efforts faits sur ${row.efforts.length}`">
              <span
                v-for="(e, k) in row.efforts"
                :key="k"
                class="pill"
                :class="state(e.result)"
                role="listitem"
                :aria-label="effortLabel(e.label, e.result)"
                :style="{ '--k': k }"
              >
                <span class="pill-n" aria-hidden="true">{{ k + 1 }}</span>
                <span class="pill-v" aria-hidden="true">
                  <template v-if="effortText(e.result)">{{ effortText(e.result) }}</template>
                  <Check v-else-if="e.result.done" :size="14" />
                  <template v-else-if="e.result.fraction > 0">entamé</template>
                  <template v-else>—</template>
                </span>
              </span>
            </span>
            <button type="button" class="link more" :aria-expanded="Boolean(open[i])" @click="open = { ...open, [i]: !open[i] }">
              {{ open[i] ? 'Masquer le détail' : `Voir le détail (${row.items.length} étapes)` }}
              <ChevronDown :size="16" class="chev" aria-hidden="true" />
            </button>
            <ol v-if="open[i]" class="sub">
              <li v-for="(it, k) in row.items" :key="k" class="st st--sub" :class="state(it.result)">
                <span class="mk" :style="{ '--c': KIND_COLORS[it.result.kind] }" aria-hidden="true" />
                <span class="st-main st-main--row">
                  <span class="st-name">{{ it.label }} <span class="st-plan">· {{ it.planned }}</span></span>
                  <span class="st-done">{{ stepDone(it.result) }}</span>
                </span>
              </li>
            </ol>
          </span>
        </template>
      </li>
    </ol>

    <ol v-else class="steps">
      <li v-for="(it, k) in flat" :key="k" class="st" :class="state(it.result)">
        <span class="mk" :style="{ '--c': KIND_COLORS[it.result.kind] }" aria-hidden="true" />
        <span class="st-main">
          <span class="st-name">{{ it.label }} <span class="st-plan">· {{ it.planned }}</span></span>
          <span class="st-done"><span class="arrow" aria-hidden="true">→</span> {{ stepDone(it.result) }}</span>
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.pd {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sum {
  margin: 0 0 -12px;
  font-weight: 600;
}

.steps,
.sub {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.st {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.st:first-child {
  border-top: 0;
  padding-top: 0;
}

.st:last-child {
  padding-bottom: 0;
}

.mk {
  flex-shrink: 0;
  width: 4px;
  align-self: stretch;
  min-height: 34px;
  background: var(--c);
}

.st-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.st-name {
  font-weight: 600;
}

.st-plan {
  font-weight: 500;
  color: var(--muted);
}

.st-done {
  font-family: var(--font-mono);
  font-size: 15px;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.arrow {
  color: var(--muted);
}

/* Pas faite : grisée, repère hachuré */
.st.missed .st-name,
.st.missed .st-done {
  color: var(--muted);
}

.st.missed > .mk {
  background: repeating-linear-gradient(180deg, var(--line-strong) 0 3px, transparent 3px 6px);
}

.st.partial > .mk {
  background: repeating-linear-gradient(180deg, var(--c) 0 3px, transparent 3px 6px);
}

/* ── Pastilles d'efforts ── */
.pills {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
  gap: 6px;
  margin-top: 6px;
}

.pill {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 52px;
  padding: 0 8px;
  border-radius: var(--r-ctrl);
  border: 1px solid transparent;
  background: var(--surface-2);
  animation: pop 0.45s var(--ease-spring) backwards;
  animation-delay: calc(250ms + var(--k) * 40ms);
}

.pill-n {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
}

.pill-v {
  display: inline-flex;
  align-items: center;
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.pill-v svg {
  color: var(--accent-text);
}

.pill.partial {
  border-style: dashed;
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--accent-text) 18%, transparent) 0 3px, transparent 3px 7px);
}

.pill.partial .pill-v {
  font-size: 13px;
  color: var(--ink-2);
}

.pill.missed {
  border: 1px dashed var(--line-strong);
  background: repeating-linear-gradient(135deg, var(--line) 0 1.5px, transparent 1.5px 6px);
}

.pill.missed .pill-v {
  color: var(--muted);
}

.more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  min-height: 44px;
  font-size: 14px;
}

.more[aria-expanded='true'] .chev {
  transform: rotate(180deg);
}

.sub {
  margin-top: 2px;
  animation: rise 0.35s var(--ease-out);
}

.st--sub {
  padding: 8px 0;
}

.st--sub:first-child {
  border-top: 1px solid var(--line);
  padding-top: 8px;
}

.st--sub .mk {
  min-height: 20px;
  width: 3px;
}

.st-main--row {
  gap: 2px;
}

.st--sub .st-name {
  font-weight: 600;
  font-size: 14px;
}
</style>
