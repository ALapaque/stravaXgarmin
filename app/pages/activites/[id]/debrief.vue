<script setup lang="ts">
/*
 * Débrief d'une course, pensé pour tenir en un écran : le résultat (déjà proposé), la note d'effort, quelques
 * mots, le titre, « Publier ». Le reste est replié : analyse par l'IA, type et séance reliée, source et idées de
 * titre, aperçu de ce qui part sur Strava. Chaque saisie est gardée tout de suite (brouillon).
 */
import { X, Check, Sparkles, RefreshCw, Gauge, HeartPulse, Lightbulb, ChevronRight } from 'lucide-vue-next'
import type { Outcome } from '#shared/utils/compliance'
import type { Debrief, DebriefParts } from '#shared/utils/debrief'
import type { RunType } from '#shared/utils/runs'
import { aiError as aiErrorMessage, useAiResults, type TitleStyle } from '~/composables/useAi'

definePageMeta({ focus: true })

const router = useRouter()
const { id, run: a, state } = useRunPage()
const { sorted, setType, published, isPublished, publishDebrief, refreshDescription, setGarminName } = useActivities()
const { get, save, skip } = useDebriefs()
const plan = usePlan()
const convention = useConvention()
const settings = useSettings()
const { ruleTitle } = useNaming()
const { connected: aiConnected, label: aiLabel } = useChatGpt()
const { analyse, suggestTitles } = useAi()
const { show } = useToast()
const { undo } = useHistory()
const { active: demo } = useDemo()
const { accounts } = useAccounts()

useHead({ title: () => `Débrief · ${a.value ? displayTitle(a.value).title : 'Course'} · stravaXgarmin` })

const courseLink = computed(() => `/activites/${id.value}`)
const d = computed(() => get(id.value))

/** Garde une saisie ; un débrief déjà fait le reste (seule la publication change ce qui est sur Strava). */
function patch(p: Partial<Debrief>) {
  save(id.value, { ...p, status: d.value?.status === 'done' ? 'done' : 'draft' })
}

/* ───── 1 · La séance ───── */

const session = computed(() => (a.value ? plan.sessionFor(a.value) : null))
const result = computed(() => (a.value ? plan.resultFor(a.value) : null))
const sessionSteps = computed(() => {
  const s = session.value
  if (!s) return []
  return s.steps?.length ? s.steps : (parseWorkoutTitle(s.title)?.steps ?? [])
})

const outcome = computed<Outcome>({
  get: () => d.value?.outcome ?? result.value?.outcome ?? 'done',
  set: (v) => patch({ outcome: v }),
})

// Séances prévues à trois jours autour de la course, pour corriger la séance reliée
const nearby = computed(() => {
  if (!a.value) return []
  const t = Date.parse(`${a.value.localDate}T12:00:00Z`)
  return plan.list.value.filter((s) => !s.synthetic && Math.abs(Date.parse(`${s.date}T12:00:00Z`) - t) <= 3 * 86_400_000)
})
const chosenPlan = computed(() => {
  if (session.value && !session.value.synthetic) return session.value.id
  return d.value?.planId === 'none' || !session.value ? 'none' : ''
})
function choosePlan(planId: string) {
  patch({ planId })
}

const TYPES: RunType[] = ['easy', 'long', 'interval', 'tempo', 'recovery', 'race']
function chooseType(t: RunType) {
  if (!a.value || a.value.type === t) return
  setType(a.value.id, t)
}

/* ───── 2 · Ton ressenti ───── */

const rpe = computed<number | null>({ get: () => d.value?.rpe ?? null, set: (v) => patch({ rpe: v }) })
const note = computed({ get: () => d.value?.note ?? '', set: (v: string) => patch({ note: v.slice(0, MAX_NOTE) }) })
const noteField = ref<HTMLTextAreaElement>()
/** La zone de texte grandit avec le texte */
function fit() {
  const el = noteField.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 2}px`
}

/* ───── 3 · L'analyse ───── */

const results = useAiResults()
const analysis = computed(() => results.value.analyses?.[id.value] ?? null)
const aiState = ref<'idle' | 'loading' | 'error'>('idle')
const aiErr = ref('')
const planContext = computed(() => {
  const s = session.value
  if (!s) return null
  return {
    title: s.title,
    summary: stepsSummary(sessionSteps.value),
    outcome: outcome.value,
    result: result.value?.summary ?? null,
    steps: stepLines(result.value?.steps),
  }
})

async function runAnalysis() {
  const r = a.value
  if (!r || !aiConnected.value) return
  aiState.value = 'loading'
  aiErr.value = ''
  try {
    const got = await analyse(r, { plan: planContext.value, rpe: rpe.value, note: note.value })
    results.value = { ...results.value, analyses: { ...results.value.analyses, [r.id]: { ...got, at: new Date().toISOString() } } }
    aiState.value = 'idle'
  } catch (e) {
    aiErr.value = aiErrorMessage(e)
    aiState.value = 'error'
  }
}
const FINDING = {
  ok: Gauge,
  ko: HeartPulse,
  tip: Lightbulb,
}
const aiReturn = computed(() => `/connexion/ia?retour=${encodeURIComponent(`/activites/${id.value}/debrief`)}`)

/* ───── 4 · Le titre ───── */

const failTag = computed(() => convention.failTag.value)
const ownTags = computed(() => parseTitle(a.value?.stravaName).tags)
const seed = computed(() => {
  const r = a.value
  if (!r) return ''
  // Sans convention, le champ porte le titre entier : un titre Strava déjà écrit est repris tel quel, crochets compris
  if (!convention.enabled.value && r.stravaName && !isGenericName(r.stravaName)) return r.stravaName
  return seedTitle({
    stravaName: r.stravaName,
    planTitle: session.value?.title,
    garminName: r.garminId || r.garminName !== r.stravaName ? r.garminName : null,
    ruleTitle: ruleTitle(r),
  })
})
/** Ce que le coureur écrit dans « Ton titre » (prérempli, entièrement libre). Un titre tient sur une ligne : un texte collé perd ses retours */
const titlePart = computed({ get: () => d.value?.title ?? seed.value, set: (v: string) => patch({ title: v.replace(/\s*[\r\n]+\s*/g, ' ') }) })
const titleField = ref<HTMLTextAreaElement | null>(null)
/** Le texte tel qu'il est à l'écran, suivi frappe par frappe (même pendant qu'un clavier compose un mot) : il donne sa hauteur au champ */
const titleShown = ref('')
watch(titlePart, (v) => (titleShown.value = v), { immediate: true })
function mirrorTitle(e: Event) {
  titleShown.value = (e.target as HTMLTextAreaElement).value.replace(/[\r\n]+/g, ' ')
}
/*
 * Filet de sécurité pour la hauteur du champ. La copie invisible suffit presque toujours, mais un iPhone garde
 * une petite marge à l'intérieur d'une zone de texte (elle ne se retire pas) : le texte peut y passer à la ligne
 * un mot plus tôt que dans la copie. Si le texte dépasse, sa hauteur réelle l'emporte : rien n'est jamais coupé.
 */
function fitTitle() {
  const el = titleField.value
  if (!el) return
  el.style.minHeight = ''
  if (el.scrollHeight > el.clientHeight + 1) el.style.minHeight = `${el.scrollHeight}px`
}
onUpdated(fitTitle)
onMounted(() => {
  fitTitle()
  window.addEventListener('resize', fitTitle)
  // Une police arrivée après coup change la largeur des mots
  document.fonts?.ready.then(fitTitle)
})
onBeforeUnmount(() => window.removeEventListener('resize', fitTitle))
/** Vide le champ et y place le curseur : repartir de zéro en un toucher */
function clearTitle() {
  titlePart.value = ''
  titleField.value?.focus()
}
/** Un toucher n'importe où dans le cadre (le crayon, la marge) place le curseur dans le champ */
function focusTitle(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('button')) titleField.value?.focus()
}
/** « Entrée » termine la saisie (pas de retour à la ligne dans un titre) */
function endTitle(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  titleField.value?.blur()
}
/** Depuis l'aperçu : revenir au champ quand il manque un titre */
function goTitle() {
  const el = titleField.value
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' })
  el.focus({ preventScroll: true })
}

// Titres déjà publiés avec une source, du plus récent au plus ancien (cette course exclue)
const titleHistory = computed(() =>
  sorted.value
    .filter((x) => x.id !== id.value)
    .map((x) => parseTitle(x.stravaName))
    .filter((p) => p.tagged)
    .map((p) => ({ title: p.title, source: p.tags.find((t) => t !== failTag.value) ?? '' }))
    .filter((h) => h.source),
)
const guessed = computed(() =>
  a.value
    ? guessSource({ provider: session.value?.provider, title: titlePart.value, isRace: a.value.type === 'race', known: convention.sources.value, history: titleHistory.value })
    : 'CUSTOM',
)
/** Source choisie ; '' = aucune. Par défaut : celle du titre Strava, sinon celle devinée */
const source = computed({
  get: () => d.value?.source ?? ownTags.value.find((t) => t !== failTag.value) ?? guessed.value,
  set: (v: string) => patch({ source: v }),
})
const fail = computed({ get: () => d.value?.fail ?? outcome.value === 'failed', set: (v: boolean) => patch({ fail: v }) })
/** Le titre publié : toujours ce qui est écrit dans le champ (règle : debriefTitle) */
const built = computed(() => debriefTitle({ typed: titlePart.value, convention: convention.enabled.value, source: source.value, failed: fail.value, failTag: failTag.value }))
const finalTitle = computed(() => built.value.final)
const TITLE_MAX = 100
/** Sources écrites à la main pendant cette visite : leur pastille reste, même si une autre est choisie ensuite */
const typedSources = ref<string[]>([])
/** Sources proposées : celles connues, plus celles que le coureur a écrites lui-même */
const sourceChoices = computed(() => {
  const list = [...convention.sources.value]
  for (const s of [...typedSources.value, source.value]) if (s && !list.includes(s)) list.push(s)
  return list
})
/** En quittant le champ : des étiquettes écrites à la main (« [PERSO] - … ») deviennent la source choisie */
function adoptTypedTags() {
  if (!convention.enabled.value || !parseTitle(titlePart.value).tagged) return
  const b = built.value
  if (b.source && !typedSources.value.includes(b.source)) typedSources.value.push(b.source)
  patch({ title: b.title, source: b.source, ...(b.failed ? { fail: true } : {}) })
}

const proposals = computed(() => {
  const r = a.value
  if (!r) return []
  const list: { label: string; text: string }[] = []
  if (session.value && !session.value.synthetic) list.push({ label: 'Séance prévue', text: session.value.title })
  const watch = cleanWatchName(r.garminName).title
  if (watch && !isGenericName(watch) && (r.garminId || r.garminName !== r.stravaName)) list.push({ label: 'Nom de la montre', text: watch })
  const rule = ruleTitle(r)
  if (rule) list.push({ label: 'Règle', text: rule })
  const seen = new Set<string>()
  return list.filter((p) => {
    const k = normalizeTitle(p.text)
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
})

const style = ref<TitleStyle>('sobre')
const ideas = ref<string[]>([])
const ideasSeen = ref<string[]>([])
const ideasState = ref<'idle' | 'loading' | 'error'>('idle')
const ideasErr = ref('')
const ideasLoaded = ref(false)
async function loadIdeas() {
  const r = a.value
  if (!r || !aiConnected.value) return
  ideasState.value = 'loading'
  ideasErr.value = ''
  try {
    ideas.value = await suggestTitles(r, style.value, ideasSeen.value, session.value?.title)
    ideasSeen.value.push(...ideas.value)
    ideasLoaded.value = true
    ideasState.value = 'idle'
  } catch (e) {
    ideasErr.value = aiErrorMessage(e)
    ideasState.value = 'error'
  }
}
function pickStyle(s: TitleStyle) {
  if (style.value === s) return
  style.value = s
  ideasSeen.value = []
  loadIdeas()
}

/* ───── 5 · Sur Strava ───── */

const PARTS: { key: keyof DebriefParts; label: string }[] = [
  { key: 'note', label: 'Ma note' },
  { key: 'feeling', label: 'Ressenti' },
  { key: 'analysis', label: 'Analyse' },
  { key: 'numbers', label: 'Chiffres' },
  { key: 'shoes', label: 'Chaussures' },
  { key: 'signature', label: 'Signature' },
]
const parts = computed(() => partsOf(settings.value.description))
function togglePart(k: keyof DebriefParts) {
  settings.value.description = { ...parts.value, [k]: !parts.value[k] }
}

const block = computed(() => {
  const r = a.value
  if (!r) return ''
  const an = analysis.value
  return composeBlock({
    note: note.value,
    rpe: rpe.value,
    // Séance libre : l'issue n'est écrite que si tu l'as choisie toi-même
    outcome: session.value || d.value?.outcome ? outcome.value : null,
    resultSummary: session.value ? (result.value?.summary ?? null) : null,
    analysis: an ? { verdict: an.verdict, findings: an.findings.map((f) => ({ title: f.title, text: f.text })) } : null,
    efforts: effortTimes(result.value),
    splits: r.splits,
    shoe: r.shoe ?? null,
    parts: parts.value,
  })
})

// Description relue chez Strava à l'ouverture (en démo, elle est déjà connue)
// Adresse ouverte directement : la course n'arrive qu'après le rechargement de l'état gardé, d'où l'attente
const descState = ref<'idle' | 'loading' | 'error'>('idle')
onMounted(() => {
  let read = false
  watch(
    () => a.value?.stravaId,
    async (stravaId) => {
      if (!stravaId || read || !a.value) return
      read = true
      descState.value = 'loading'
      descState.value = (await refreshDescription(a.value.id)) ? 'idle' : 'error'
    },
    { immediate: true },
  )
  watch(() => Boolean(a.value), (ok) => ok && nextTick(fit), { immediate: true })
})
const current = computed(() => normalizeNewlines(a.value?.stravaDescription))
const previous = computed(() => published.value[id.value]?.debrief)
/** Ton texte : la description sans le débrief publié avant (qui sera remplacé) */
const userText = computed(() => (previous.value ? mergeDescription(current.value, '', previous.value).text : current.value).trim())
const overflow = computed(() => mergeDescription(current.value, block.value, previous.value).change === 'full')

/* ───── Publication ───── */

const isPub = computed(() => isPublished(id.value, 'debrief'))
const everPublished = computed(() => Boolean(d.value?.publishedAt) || isPub.value)
const upToDate = computed(() => {
  const r = a.value
  if (!r || !everPublished.value || finalTitle.value !== r.stravaName) return false
  if (!block.value) return !isPub.value
  return isPub.value && normalizeNewlines(previous.value).trim() === block.value.trim()
})
const publishing = ref(false)
const success = ref(false)
const alsoGarmin = computed(() => Boolean(settings.value.garmin.rename && accounts.value.garmin.connected && a.value?.garminId))
const canPublish = computed(() => !publishing.value && !upToDate.value && built.value.ok && descState.value !== 'loading' && !overflow.value)
const publishLabel = computed(() => {
  if (publishing.value) return 'Publication…'
  if (!everPublished.value) return alsoGarmin.value ? 'Publier sur Strava et Garmin' : 'Publier sur Strava'
  return upToDate.value ? 'Publié' : 'Mettre à jour sur Strava'
})

/** Les valeurs proposées deviennent des choix au moment de conclure */
const snapshot = (): Partial<Debrief> => ({
  outcome: outcome.value,
  rpe: rpe.value,
  note: note.value,
  // Sans convention, la source n'est pas montrée : celle devinée est gardée pour le jour où la convention sert
  source: convention.enabled.value ? built.value.source : source.value,
  title: built.value.title,
  // Un « [FAIL] » écrit à la main vaut la bascule
  fail: built.value.failed && !fail.value ? true : (d.value?.fail ?? null),
})

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

async function publish() {
  const r = a.value
  if (!r || !canPublish.value) return
  publishing.value = true
  const name = finalTitle.value
  const res = await publishDebrief(r.id, { name, block: block.value })
  if (!res) {
    publishing.value = false
    return
  }
  if (res.change === 'full') {
    publishing.value = false
    show('Ta description Strava est trop longue pour y ajouter le débrief : rien n’a été publié. Raccourcis-la sur Strava, puis réessaie.')
    return
  }
  // Texte pas pris par Strava (message déjà affiché) : rien n'est marqué publié
  if (block.value && !isPublished(r.id, 'debrief')) {
    publishing.value = false
    return
  }
  if (res.renamed && alsoGarmin.value) await setGarminName(r.id, name, 'debrief')
  save(r.id, { ...snapshot(), status: 'done', block: published.value[r.id]?.debrief ?? null, publishedAt: new Date().toISOString() })
  publishing.value = false
  success.value = true
  await new Promise((ok) => setTimeout(ok, reduced() ? 300 : 1100))
  await router.push(courseLink.value)
  const entries = res.entries
  show(demo.value ? 'Débrief publié (démo)' : 'Débrief publié sur Strava', {
    label: 'Annuler',
    run: async () => {
      // La description d'abord, puis le nom
      let ok = true
      for (const e of entries) ok = (await undo(e)) && ok
      if (entries.length && ok) show('Débrief retiré de Strava')
    },
  })
}

async function keepPrivate() {
  if (!a.value) return
  save(a.value.id, { ...snapshot(), status: 'done' })
  await router.push(courseLink.value)
  show('Débrief enregistré, gardé pour toi')
}

async function noDebrief() {
  if (!a.value) return
  skip(a.value.id)
  await router.push(courseLink.value)
  show('Cette course ne réclame plus de débrief')
}

/* ───── Résumés des rubriques repliées ───── */

const aiLine = computed(() => {
  if (!aiConnected.value) return 'Désactivée'
  if (aiState.value === 'loading') return 'En cours…'
  if (aiState.value === 'error') return 'À relancer'
  return analysis.value ? 'Faite' : 'À lancer'
})
const reps = computed(() => (result.value?.basis === 'reps' && result.value.plannedReps && result.value.plannedReps <= 24 ? { done: result.value.doneReps ?? 0, of: result.value.plannedReps } : null))
const resultLine = computed(() => {
  if (reps.value) return `${reps.value.done} effort${reps.value.done > 1 ? 's' : ''} sur ${reps.value.of}`
  return result.value?.summary ?? 'Comment ça s’est passé ?'
})

const dateLine = computed(() => {
  const r = a.value
  if (!r) return ''
  const place = placeLabel(r)
  return `${formatDay(r.startedAt)} · ${formatTime(r.startedAt)}${place ? ` · ${place}` : ''}`
})
</script>

<template>
  <div class="stack debrief">
    <RunPending v-if="state !== 'ready' || !a" :state="state === 'missing' ? 'missing' : 'loading'" />
    <template v-else>
      <header class="dh">
        <div>
          <h1 class="h1 h1--xl">Débrief</h1>
          <p class="label">{{ displayTitle(a).title }}</p>
          <p class="label">{{ dateLine }}</p>
        </div>
        <NuxtLink :to="courseLink" class="close" aria-label="Fermer, débriefer plus tard"><X :size="26" aria-hidden="true" /></NuxtLink>
      </header>

      <section class="part" aria-labelledby="s1">
        <h2 id="s1" class="h2">{{ resultLine }}</h2>
        <div v-if="reps" class="reps" role="img" :aria-label="`${reps.done} efforts faits sur ${reps.of}`">
          <span v-for="k in reps.of" :key="k" :class="{ on: k <= reps.done }" :style="{ '--c': laneColor(a.type) }" />
        </div>
        <OutcomePicker v-model="outcome" />
      </section>

      <section class="part" aria-labelledby="s2">
        <h2 id="s2" class="h2">C’était dur ?</h2>
        <RpeScale v-model="rpe" />
        <div class="note-wrap">
          <label for="note" class="sub-title">Quelques mots sur ta séance (facultatif)</label>
                <textarea
                  id="note"
                  ref="noteField"
                  v-model="note"
                  class="note"
                  rows="2"
                  :maxlength="MAX_NOTE"
                  placeholder="Jambes, sensations, conditions…"
                  @input="fit"
                />
        </div>
      </section>

      <section class="part" aria-labelledby="s4">
        <h2 id="s4" class="h2"><label for="title-field">Titre sur Strava</label></h2>
        <div class="t-box" :class="{ empty: !built.ok }" @click="focusTitle">
                  <!-- Le champ grandit avec le texte : un long titre reste lisible en entier (la copie invisible lui donne sa hauteur) -->
                  <div class="t-grow" :data-copy="titleShown">
                    <textarea
                      id="title-field"
                      ref="titleField"
                      v-model="titlePart"
                      class="t-field"
                      rows="1"
                      :maxlength="TITLE_MAX"
                      autocomplete="off"
                      autocapitalize="sentences"
                      enterkeyhint="done"
                      placeholder="Écris ton titre"
                      aria-describedby="title-help"
                      @input="mirrorTitle"
                      @change="adoptTypedTags"
                      @keydown.enter="endTitle"
                    />
                  </div>
                  <button v-if="titlePart" type="button" class="t-clear" aria-label="Effacer le titre" @click="clearTitle">
                    <X :size="18" aria-hidden="true" />
                  </button>
                </div>
                <p id="title-help" class="fine t-help">
                  <template v-if="built.ok">Écris ce que tu veux : les propositions ne sont que des raccourcis.</template>
                  <span v-else class="t-need" role="status">Écris un titre pour pouvoir publier.</span>
                </p>
        <p v-if="convention.enabled.value && finalTitle" class="fine" aria-live="polite">Publié sous « {{ finalTitle }} »</p>
      </section>

      <div class="lines">
        <AppFold title="Analyse par l’IA" :value="aiLine" :open="Boolean(analysis)">
          <div class="fold-stack">
              <template v-if="aiState === 'loading'">
                <p class="thinking"><Sparkles :size="18" aria-hidden="true" /> Analyse en cours…</p>
              </template>
              <template v-else-if="analysis">
                <p class="verdict">{{ analysis.verdict }}</p>
                <ul class="findings">
                  <li v-for="f in analysis.findings" :key="f.title" class="finding">
                    <span class="tile" aria-hidden="true">
                      <component :is="FINDING[f.kind] ?? Lightbulb" :size="20" />
                    </span>
                    <span class="row__main">
                      <span class="title">{{ f.title }}</span>
                      <span class="f-text">{{ f.text }}</span>
                    </span>
                  </li>
                </ul>
              </template>
              <template v-else-if="aiConnected">
                <p class="fine">L’IA lit tes tours, ta séance prévue et ton ressenti, puis te dit ce qui a marché.</p>
              </template>

              <p v-if="aiState === 'error'" class="err" role="alert">{{ aiErr }}</p>

              <template v-if="aiConnected">
                <button v-if="!analysis && aiState !== 'loading'" type="button" class="btn btn--secondary ai-go" @click="runAnalysis">
                  <Sparkles :size="18" aria-hidden="true" /> {{ aiState === 'error' ? 'Réessayer' : 'Analyser ma séance' }}
                </button>
                <button v-else-if="analysis && aiState !== 'loading'" type="button" class="link relaunch" @click="runAnalysis">
                  <RefreshCw :size="16" aria-hidden="true" /> {{ aiState === 'error' ? 'Réessayer' : 'Relancer' }}
                </button>
                <div class="share">
                  <span class="row__main">
                    <span class="title">Tenir compte de ma note</span>
                    <span class="fine">Ta note est envoyée à {{ aiLabel }} avec les chiffres de la séance.</span>
                  </span>
                  <ToggleSwitch v-model="settings.ai.shareNote" label="Tenir compte de ma note" />
                </div>
              </template>
              <NuxtLink v-else :to="aiReturn" class="invite">
                <span class="row__main">
                  <span class="title">Active l’IA pour une lecture de ta séance.</span>
                  <span class="fine">C’est gratuit avec Gemini. Tu peux publier sans analyse.</span>
                </span>
                <ChevronRight :size="18" aria-hidden="true" />
              </NuxtLink>
          </div>
        </AppFold>
        <AppFold title="Type et séance reliée" :value="RUN_TYPES[a.type].label">
          <div class="fold-stack">
            <p class="sub-title">Type de séance</p>
            <div class="types" role="group" aria-label="Type de séance">
                  <button
                    v-for="t in TYPES"
                    :key="t"
                    type="button"
                    class="pill"
                    :style="{ '--c': RUN_TYPES[t].color }"
                    :aria-pressed="a.type === t"
                    @click="chooseType(t)"
                  >
                    <span class="dot" aria-hidden="true" />{{ RUN_TYPES[t].label }}
                  </button>
                </div>
            <p class="sub-title">Séance prévue</p>
            <p v-if="session && sessionSteps.length" class="fine">{{ session.title }} : {{ stepsSummary(sessionSteps) }}</p>
            <fieldset class="choices">
                  <legend class="sr-only">Séance prévue de cette course</legend>
                  <label v-for="s in nearby" :key="s.id" class="choice">
                    <input class="radio" type="radio" name="plan" :value="s.id" :checked="chosenPlan === s.id" @change="choosePlan(s.id)">
                    <span class="row__main">
                      <span class="title">{{ s.title }}</span>
                      <span class="label">{{ formatDay(`${s.date}T12:00:00Z`) }}</span>
                    </span>
                  </label>
                  <label class="choice">
                    <input class="radio" type="radio" name="plan" value="none" :checked="chosenPlan === 'none'" @change="choosePlan('none')">
                    <span class="row__main"><span class="title">Séance libre (hors plan)</span></span>
                  </label>
                </fieldset>
          </div>
        </AppFold>
        <AppFold :title="convention.enabled.value ? 'Source et idées de titre' : 'Idées de titre'" :value="convention.enabled.value ? source || 'Aucune' : ''">
          <div class="fold-stack">
            <template v-if="convention.enabled.value">
                  <p class="sub-title">Source</p>
                  <div class="sources" role="group" aria-label="Source de la séance">
                    <button
                      v-for="s in sourceChoices"
                      :key="s"
                      type="button"
                      class="pill pill--tag"
                      :aria-pressed="source === s"
                      @click="source = s"
                    >
                      {{ s }}
                    </button>
                    <button type="button" class="pill pill--tag" :aria-pressed="source === ''" @click="source = ''">Aucune</button>
                  </div>
                  <!-- L'échec n'est pas une source : une bascule à part -->
                  <div class="fail-row" :class="{ on: fail }">
                    <span class="row__main">
                      <span class="fail-label">Marquer la séance comme ratée</span>
                      <span class="fine">Ajoute <span class="fail-tag">[{{ failTag }}]</span> au début du titre.</span>
                    </span>
                    <ToggleSwitch v-model="fail" label="Marquer la séance comme ratée" />
                  </div>
            </template>
                <p class="sub-title">Reprendre une proposition</p>
                <div class="props">
                  <button v-for="p in proposals" :key="p.label" type="button" class="prop" :class="{ on: titlePart === p.text }" @click="titlePart = p.text">
                    <span class="prop-k">{{ p.label }}</span>
                    <span class="prop-v">{{ p.text }}</span>
                  </button>
                  <button v-for="t in ideas" :key="t" type="button" class="prop prop--ai" :class="{ on: titlePart === t }" @click="titlePart = t">
                    <span class="prop-k">Idée de l’IA</span>
                    <span class="prop-v">{{ t }}</span>
                  </button>
                </div>
                <template v-if="aiConnected">
                  <div v-if="ideasLoaded" class="segmented styles" role="group" aria-label="Style des idées">
                    <button v-for="s in TITLE_STYLES" :key="s.id" type="button" :aria-pressed="style === s.id" :disabled="ideasState === 'loading'" @click="pickStyle(s.id)">{{ s.label }}</button>
                  </div>
                  <p v-if="ideasState === 'error'" class="err" role="alert">{{ ideasErr }}</p>
                  <button type="button" class="link ideas-go" :disabled="ideasState === 'loading'" @click="loadIdeas">
                    <Sparkles :size="16" aria-hidden="true" />
                    {{ ideasState === 'loading' ? 'Recherche d’idées…' : ideasState === 'error' ? 'Réessayer' : ideasLoaded ? 'Trois autres idées' : 'Idées de l’IA' }}
                  </button>
                </template>
          </div>
        </AppFold>
        <AppFold title="Aperçu et texte ajouté" value="">
          <div class="fold-stack">
            <article class="post" aria-label="Aperçu de la publication sur Strava">
              <header class="post-head">
                <BrandMark brand="strava" :size="30" />
                <span class="row__main">
                  <span class="post-who">Ta course</span>
                  <span class="label">{{ dateLine }}</span>
                </span>
                <span v-if="upToDate" class="chip chip--ok">Publié</span>
              </header>
              <p class="post-title">{{ finalTitle || 'Sans titre' }}</p>
              <div class="post-body">
                <p v-if="descState === 'loading'" class="fine">Lecture de ta description…</p>
                <p v-else-if="descState === 'error'" class="fine">Impossible de relire ta description pour l’instant : ton texte sera quand même gardé tel quel.</p>
                <div v-else-if="userText" class="mine">
                  <p class="part-k">Ton texte, inchangé</p>
                  <p class="mine-text">{{ userText }}</p>
                </div>
                <div v-if="block" class="added">
                  <p class="part-k">Ajouté par l’appli</p>
                  <p class="added-text">{{ block }}</p>
                </div>
                <p v-else class="fine">Rien n’est ajouté à ta description : seul le titre change.</p>
              </div>
              <div class="post-stats" aria-hidden="true">
                <span><span class="label">Distance</span><span class="num">{{ formatKm(a.distanceKm) }} km</span></span>
                <span><span class="label">Allure</span><span class="num">{{ formatPace(a.durationSec, a.distanceKm) }} /km</span></span>
                <span><span class="label">Temps</span><span class="num">{{ formatDuration(a.durationSec) }}</span></span>
              </div>
            </article>
            <p class="sub-title parts-title">Dans le texte ajouté</p>
            <div class="parts" role="group" aria-label="Ce que l’appli ajoute">
              <button v-for="p in PARTS" :key="p.key" type="button" class="pill" :aria-pressed="parts[p.key]" @click="togglePart(p.key)">
                <Check v-if="parts[p.key]" :size="14" aria-hidden="true" />{{ p.label }}
              </button>
            </div>
          </div>
        </AppFold>
      </div>

            <p v-if="overflow" class="err" role="alert">Ta description Strava est trop longue pour y ajouter ce texte. Coupe des parties, ou raccourcis-la sur Strava.</p>
            <p v-if="!built.ok" class="fine need-title">
              Il manque un titre pour publier.
              <button type="button" class="link" @click="goTitle">Écrire mon titre</button>
            </p>
      <div class="others">

              <button type="button" class="link" @click="keepPrivate">Enregistrer sans publier</button>
              <button type="button" class="link quiet" @click="noDebrief">Ne pas débriefer cette course</button>
            </div>

      <div class="actionbar">
        <button type="button" class="btn btn--primary" :disabled="!canPublish" @click="publish">
          {{ publishLabel }}<Check v-if="upToDate" :size="20" aria-hidden="true" />
        </button>
      </div>

      <Teleport to="body">
        <Transition name="done">
          <div v-if="success" class="success" role="status" aria-live="assertive">
            <span class="tick" aria-hidden="true">
              <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg>
            </span>
            <p class="h2">{{ demo ? 'Débrief publié (démo)' : 'Débrief publié sur Strava' }}</p>
          </div>
        </Transition>
      </Teleport>
    </template>
  </div>
</template>

<style scoped>
.debrief {
  gap: 28px;
  max-width: 560px;
}

.dh {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.dh .label:first-of-type {
  margin-top: 6px;
  font-size: 17px;
  font-weight: 600;
  color: var(--ink);
}

.close {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin-right: -10px;
}

.part {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.reps {
  display: flex;
  gap: 3px;
  height: 30px;
}

.reps span {
  flex: 1;
  background: var(--calm-1);
}

.reps span.on {
  background: var(--c);
}

.note-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sub-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.note-wrap .sub-title {
  font-weight: 500;
}

.note,
.t-box {
  border: 2px solid var(--line-strong);
  border-radius: var(--r-ctrl);
  background: transparent;
  color: var(--ink);
}

.note {
  width: 100%;
  min-height: 52px;
  padding: 12px 14px;
  font: inherit;
  font-size: 17px;
  resize: none;
}

.t-box {
  display: flex;
  align-items: flex-start;
  padding: 0 2px 0 14px;
  cursor: text;
}

.note:focus,
.t-box:focus-within {
  outline: none;
  border-color: var(--ink);
}

.t-box.empty:not(:focus-within) {
  border-color: var(--ko);
}

.t-help {
  margin-top: -4px;
}

.fold-stack {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}

.choices {
  margin: 0;
  padding: 0;
  border: 0;
}

.choice {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 0;
  cursor: pointer;
}

.choice + .choice {
  border-top: 1px solid var(--line);
}

.types,
.sources,
.parts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 2px solid var(--line-strong);
  border-radius: var(--r-ctrl);
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.pill .dot {
  width: 12px;
  height: 12px;
  background: var(--c);
}

.pill[aria-pressed='true'] {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--on-primary);
}

.fail-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.fail-label,
.fail-tag {
  font-weight: 600;
}

.verdict {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}

.findings {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.finding {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.relaunch,
.ideas-go {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  align-self: flex-start;
}

.invite {
  display: flex;
  align-items: center;
  gap: 12px;
}

.props {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.prop {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  border: 2px solid var(--line-strong);
  border-radius: var(--r-ctrl);
  background: none;
  text-align: left;
  cursor: pointer;
}

.prop.on {
  border-color: var(--ink);
}

.prop-k {
  font-size: 14px;
  color: var(--muted);
}

.prop-v {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.post {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: var(--r-card);
  background: var(--surface);
}

.post-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.post-who,
.part-k {
  font-weight: 600;
}

.post-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.post-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.part-k {
  margin: 0 0 4px;
  font-size: 14px;
  color: var(--muted);
}

.mine-text,
.added-text {
  margin: 0;
  font-size: 15px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.post-stats {
  display: flex;
  gap: 20px;
}

.post-stats > span {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.post-stats .num {
  font-size: 20px;
}

.others {
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
}

.actionbar {
  position: sticky;
  z-index: 10;
  bottom: 0;
  margin: 0 -20px calc(-104px - env(safe-area-inset-bottom));
  padding: 12px 20px calc(env(safe-area-inset-bottom) + 14px);
  background: var(--bg);
  border-top: 1px solid var(--line);
}

@media (min-width: 720px) {
  .actionbar {
    margin-inline: 0;
    padding-inline: 0;
  }
}

@media (min-width: 1080px) {
  .actionbar {
    margin-bottom: -72px;
  }
}

.t-grow {
  flex: 1;
  min-width: 0;
  display: grid;
  color: var(--ink);
  font-weight: 500;
  font-size: 18px;
  line-height: 28px;
  /* Un champ montre exactement ce qui est tapé : pas de « x » changé en « × » par la police */
  font-variant-ligatures: no-contextual;
}

.t-grow::after,
.t-field {
  grid-area: 1 / 1;
  min-width: 0;
  margin: 0;
  padding: 14px 0;
  border: 0;
  font: inherit;
  letter-spacing: inherit;
  word-spacing: inherit;
  text-transform: none;
  text-indent: 0;
  text-align: start;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.t-grow::after {
  content: attr(data-copy) ' ';
  visibility: hidden;
}

.t-field {
  width: 100%;
  border-radius: 0;
  background: transparent;
  color: inherit;
  resize: none;
  overflow: hidden;
  outline: none;
  appearance: none;
}

.err {
  margin: 0;
  color: var(--ko);
  font-weight: 600;
  font-size: 15px;
}

.note::placeholder {
  color: var(--muted);
}

.thinking {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--accent-text);
  font-weight: 600;
  animation: breathe 1.1s ease-in-out infinite alternate;
}

.finding .title {
  white-space: normal;
}

.f-text {
  font-size: 15px;
  color: var(--ink-2);
}

.share {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.t-field::placeholder {
  color: var(--muted);
  font-weight: 500;
  opacity: 1;
}

.t-clear {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-top: 6px;
  border: 0;
  border-radius: var(--r-ctrl);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: color 0.2s ease, background 0.2s ease;
}

.t-need {
  color: var(--ink-2);
  font-weight: 600;
}

.others .link {
  min-height: 44px;
}

.others .quiet {
  color: var(--muted);
  font-weight: 500;
}

.success {
  position: fixed;
  z-index: 50;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  background: color-mix(in srgb, var(--bg) 86%, transparent);
  color: var(--ink);
}

.tick {
  width: 96px;
  height: 96px;
  animation: pop 0.5s var(--ease-spring);
}

.tick svg {
  width: 100%;
  height: 100%;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tick circle {
  stroke: var(--ok);
  stroke-width: 2.5;
  fill: color-mix(in srgb, var(--ok) 14%, transparent);
  stroke-dasharray: 151;
  stroke-dashoffset: 151;
  animation: draw 0.55s var(--ease-out) forwards;
}

.tick path {
  stroke: var(--ok);
  stroke-width: 4;
  stroke-dasharray: 36;
  stroke-dashoffset: 36;
  animation: draw 0.35s var(--ease-out) 0.4s forwards;
}

.done-enter-active {
  transition: opacity 0.25s ease;
}

.done-enter-from {
  opacity: 0;
}

@keyframes breathe {
  to {
    opacity: 0.45;
  }
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}
</style>
